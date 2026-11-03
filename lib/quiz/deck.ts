import {
  quizLengths, quizLives, quizModes,
  type ChoiceQuestion, type FillQuestion, type FlashQuestion, type QuizBankChapter, type QuizChapterSummary,
  type QuizConfig, type QuizDeck, type QuizQuestion, type QuizWord,
} from "./types";

export type QuizVocabulary = {
  id: string;
  hanzi: string;
  pinyin: string;
  part_of_speech: string[];
  definitions: { en?: string | null };
  group: string;
  lesson_number: number;
};
export type QuizSentence = {
  id: string;
  hanzi: string;
  pinyin: string | null;
  translation: string | null;
  lesson_number: number;
};
export type QuizSource = {
  banks: QuizBankChapter[];
  vocabulary: QuizVocabulary[];
  sentences: QuizSentence[];
};

const reserveSize = 3;

/** Deterministic PRNG so a quiz URL rebuilds the same deck after reload. */
export function seededRandom(seed: string) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index++) hash = Math.imul(hash ^ seed.charCodeAt(index), 16777619);
  let state = hash >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(values: readonly T[], random: () => number) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}
/** Shuffles options while tracking where the correct one lands. */
function shuffleChoices(options: readonly string[], answer: number, random: () => number) {
  const order = shuffle(options.map((_, index) => index), random);
  return { choices: order.map((index) => options[index]), answer: order.indexOf(answer) };
}

const meaningOf = (entry: QuizVocabulary) => entry.definitions.en?.trim() ?? "";
const pinyinKey = (value: string) => value.toLowerCase().replace(/[^\p{L}]/gu, "");
/** "you (polite singular)" and "you (singular)" share the core "you"; such
 * pairs are too close to be fair distractors for each other. */
const coreMeaning = (value: string) => value.toLowerCase().split(/[,(;]/u)[0].trim();
function similarMeaning(a: string, b: string) {
  const [left, right] = [coreMeaning(a), coreMeaning(b)];
  const words = (value: string) => new Set(value.split(/\s+/u).filter((word) =>
    (word.length > 2 && !/^(?:the|and|for|with|one's)$/u.test(word)) || /^(?:i|me|he|we)$/u.test(word)));
  const shared = [...words(left)].some((word) => words(right).has(word));
  return left === right || shared;
}
export function toWord(entry: QuizVocabulary): QuizWord {
  return { id: entry.id, hanzi: entry.hanzi, pinyin: entry.pinyin, meaning: meaningOf(entry), lessonNumber: entry.lesson_number };
}

/** Taught words worth drilling alone: no proper names, surnames, or affix patterns. */
export function drillWords(vocabulary: readonly QuizVocabulary[], chapters: readonly number[]) {
  const selected = new Set(chapters);
  const seen = new Set<string>();
  return vocabulary
    .filter((entry) => selected.has(entry.lesson_number) && entry.group !== "proper_name"
      && entry.part_of_speech.some((part) => part.trim() && part !== "prop.")
      && meaningOf(entry) && entry.pinyin.trim() && !entry.hanzi.includes("…"))
    .sort((a, b) => a.lesson_number - b.lesson_number || a.id.localeCompare(b.id))
    .filter((entry) => !seen.has(entry.hanzi) && Boolean(seen.add(entry.hanzi)));
}

function derivedChoice(entry: QuizVocabulary, pool: readonly QuizVocabulary[], random: () => number): ChoiceQuestion | null {
  const variant = Math.floor(random() * 3);
  const candidates = shuffle(pool.filter((other) => other.hanzi !== entry.hanzi
    && !similarMeaning(meaningOf(other), meaningOf(entry))
    && (variant !== 2 || pinyinKey(other.pinyin) !== pinyinKey(entry.pinyin))), random)
    .sort((a, b) => Number(!a.part_of_speech.some((part) => entry.part_of_speech.includes(part)))
      - Number(!b.part_of_speech.some((part) => entry.part_of_speech.includes(part))));
  const seenOptions = new Set<string>();
  const distractors = candidates.filter((candidate) => {
    const option = variant === 0 ? meaningOf(candidate).toLowerCase() : candidate.hanzi;
    if (seenOptions.has(option)) return false;
    seenOptions.add(option);
    return true;
  }).slice(0, 3);
  if (distractors.length < 3) return null;
  const options = variant === 0 ? [entry, ...distractors].map(meaningOf) : [entry, ...distractors].map((item) => item.hanzi);
  const { choices, answer } = shuffleChoices(options, 0, random);
  const base = { kind: "choice" as const, id: `derived:${entry.id}:${variant}`, lessonNumber: entry.lesson_number,
    choices, answer, explanation: null, audio: null, words: [toWord(entry)] };
  if (variant === 0) return { ...base, prompt: "What does this word mean?", promptZh: entry.hanzi, promptPinyin: null, choiceLang: "en" };
  if (variant === 1) return { ...base, prompt: `Which word means “${meaningOf(entry)}”?`, promptZh: null, promptPinyin: null, choiceLang: "zh" };
  return { ...base, prompt: "Which word has this printed pinyin?", promptZh: null, promptPinyin: entry.pinyin, choiceLang: "zh" };
}

/** Heard, not read: distractors never share the word's toned pinyin, so each
 * option sounds different, and words of the same length come first so length
 * alone does not give the answer away. */
function listenChoice(entry: QuizVocabulary, pool: readonly QuizVocabulary[], random: () => number): ChoiceQuestion | null {
  const length = [...entry.hanzi].length;
  const distractors = shuffle(pool.filter((other) => other.hanzi !== entry.hanzi
    && pinyinKey(other.pinyin) !== pinyinKey(entry.pinyin)), random)
    .sort((a, b) => Number([...a.hanzi].length !== length) - Number([...b.hanzi].length !== length))
    .slice(0, 3);
  if (distractors.length < 3) return null;
  const { choices, answer } = shuffleChoices([entry, ...distractors].map((item) => item.hanzi), 0, random);
  return { kind: "choice", id: `listen:${entry.id}`, lessonNumber: entry.lesson_number, prompt: "Which word do you hear?",
    promptZh: null, promptPinyin: null, audio: entry.hanzi, choiceLang: "zh", choices, answer, explanation: null, words: [toWord(entry)] };
}

function chapterBanks(source: QuizSource, chapters: readonly number[]) {
  const selected = new Set(chapters);
  return source.banks.filter((bank) => selected.has(bank.lesson_number));
}

export function chapterSummary(source: QuizSource, lesson: { lessonNumber: number; titleZh: string; titleEn: string | null }): QuizChapterSummary {
  const [bank] = chapterBanks(source, [lesson.lessonNumber]);
  return {
    ...lesson,
    drillWords: drillWords(source.vocabulary, [lesson.lessonNumber]).map((entry) => entry.hanzi),
    authoredChoice: bank?.multiple_choice.length ?? 0,
    fill: bank?.fill_blank.length ?? 0,
  };
}

export function buildDeck(config: QuizConfig, source: QuizSource): QuizDeck {
  const random = seededRandom(`${config.seed}:${config.mode}:${config.chapters.join(",")}`);
  const vocabulary = new Map(source.vocabulary.map((entry) => [entry.id, entry]));
  const sentences = new Map(source.sentences.map((entry) => [entry.id, entry]));
  const words = drillWords(source.vocabulary, config.chapters);
  const banks = chapterBanks(source, config.chapters);
  let pool: QuizQuestion[];
  if (config.mode === "flashcards") {
    pool = shuffle(words, random).map((entry): FlashQuestion => ({ kind: "flash", id: `flash:${entry.id}`, lessonNumber: entry.lesson_number, word: toWord(entry) }));
  } else if (config.mode === "fill") {
    pool = shuffle(banks.flatMap((bank) => bank.fill_blank.map((item) => ({ item, lesson: bank.lesson_number }))), random)
      .flatMap(({ item, lesson }): FillQuestion[] => {
        const entry = vocabulary.get(item.vocab_id);
        const [before, after] = item.sentence.split("___");
        if (!entry || after === undefined) return [];
        const sourceSentence = item.source_sentence_id ? sentences.get(item.source_sentence_id) : undefined;
        const { choices, answer } = shuffleChoices([item.answer, ...item.distractors], 0, random);
        return [{ kind: "fill", id: item.id, lessonNumber: lesson, before, after, options: choices, answer,
          // Supplied source English takes precedence over the app-authored line.
          translation: sourceSentence?.translation?.trim() || item.translation,
          pinyin: sourceSentence?.pinyin?.trim() || null, fromSource: Boolean(sourceSentence), word: toWord(entry) }];
      });
  } else if (config.mode === "listen") {
    const taught = drillWords(source.vocabulary, Array.from({ length: Math.max(...config.chapters) }, (_, index) => index + 1));
    pool = shuffle(words, random).flatMap((entry) => listenChoice(entry, words, random) ?? listenChoice(entry, taught, random) ?? []);
  } else {
    // Distractors come from the selected chapters, widening to everything
    // taught so far only when a small selection cannot supply three.
    const latest = Math.max(...config.chapters);
    const taught = drillWords(source.vocabulary, Array.from({ length: latest }, (_, index) => index + 1));
    const authored = shuffle(banks.flatMap((bank) => bank.multiple_choice.map((item): ChoiceQuestion => {
      const { choices, answer } = shuffleChoices(item.choices, item.answer, random);
      return { kind: "choice", id: item.id, lessonNumber: bank.lesson_number, prompt: item.prompt, promptZh: item.prompt_zh,
        promptPinyin: null, audio: null, choiceLang: item.choice_lang, choices, answer, explanation: item.explanation,
        words: item.vocab_ids.flatMap((id) => { const entry = vocabulary.get(id); return entry ? [toWord(entry)] : []; }) };
    })), random);
    const derived = shuffle(words, random).flatMap((entry) => derivedChoice(entry, words, random) ?? derivedChoice(entry, taught, random) ?? []);
    // Interleave so a run mixes situational questions with word recognition.
    const half = Math.ceil(config.length / 2);
    const takeAuthored = Math.min(authored.length, Math.max(half, config.length - derived.length));
    const takeDerived = Math.min(derived.length, config.length - takeAuthored);
    pool = [
      ...shuffle([...authored.slice(0, takeAuthored), ...derived.slice(0, takeDerived)], random),
      ...shuffle([...authored.slice(takeAuthored), ...derived.slice(takeDerived)], random),
    ];
  }
  return { questions: pool.slice(0, config.length), reserve: pool.slice(config.length, config.length + reserveSize) };
}

const chapterList = /^\d{1,2}(?:,\d{1,2})*$/;
/** Validates URL parameters against the mounted chapters. */
export function parseQuizConfig(params: Record<string, string | string[] | undefined>, mounted: readonly number[]): QuizConfig | null {
  const one = (key: string) => { const value = params[key]; return typeof value === "string" ? value : undefined; };
  const mode = quizModes.find((value) => value === one("mode"));
  const length = quizLengths.find((value) => String(value) === one("length"));
  const lives = quizLives.find((value) => String(value) === one("lives"));
  const seed = one("seed");
  const rawChapters = one("chapters");
  if (!mode || !length || !lives || !seed || !/^[a-z0-9]{4,16}$/.test(seed) || !rawChapters) return null;
  let chapters: number[];
  if (rawChapters === "all") chapters = [...mounted];
  else if (chapterList.test(rawChapters)) chapters = [...new Set(rawChapters.split(",").map(Number))].sort((a, b) => a - b);
  else return null;
  if (!chapters.length || chapters.some((chapter) => !mounted.includes(chapter))) return null;
  return { mode, chapters, length, lives, seed };
}

export function quizHref(config: Omit<QuizConfig, "chapters"> & { chapters: number[] | "all" }) {
  const chapters = config.chapters === "all" ? "all" : config.chapters.join(",");
  return `/quiz/play?${new URLSearchParams({ mode: config.mode, chapters, length: String(config.length), lives: String(config.lives), seed: config.seed })}`;
}
