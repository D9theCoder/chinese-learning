import { kindLabels } from "./labels";
import { quizTones, toneDistance, toneKey, toneLabel, tonePatterns, type Tone } from "./tones";
import {
  defaultDifficulty, quizDifficulties, quizLengths, quizLives, quizModes,
  type ChoiceQuestion, type QuizDifficulty, type Tier, type FillQuestion, type FlashQuestion, type MatchQuestion, type QuizBankChapter, type QuizChapterSummary,
  type QuizConfig, type QuizDeck, type QuizQuestion, type QuizWord, type ScrambleQuestion, type SpeakQuestion,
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
function seededRandom(seed: string) {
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

const targetTier: Record<QuizDifficulty, Tier> = { easy: 1, medium: 2, hard: 3 };
/** Closest difficulty first. Jitter lets neighbouring tiers appear so a run
 * leans toward the chosen difficulty without feeling uniform. */
function byTier<T extends { difficulty?: number }>(items: readonly T[], difficulty: QuizDifficulty, random: () => number) {
  const target = targetTier[difficulty];
  return items
    .map((item) => ({ item, key: Math.abs((item.difficulty ?? 2) - target) + random() * 1.3 }))
    .sort((a, b) => a.key - b.key)
    .map(({ item }) => item);
}
/** Builds questions lazily: a deck only needs a few dozen, so stop there
 * instead of generating one per word or sentence in the whole book. */
function collect<T, R>(items: readonly T[], limit: number, build: (item: T) => R | null) {
  const built: R[] = [];
  for (const item of items) {
    if (built.length >= limit) break;
    const question = build(item);
    if (question) built.push(question);
  }
  return built;
}
const toneless = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z]/g, "");
/** How alike two words look or sound, used to make hard options confusable. */
function likeness(entry: QuizVocabulary, other: QuizVocabulary) {
  return Number(toneless(entry.pinyin) === toneless(other.pinyin)) * 3
    + Number([...entry.hanzi].length === [...other.hanzi].length) * 2
    + Number(entry.part_of_speech.some((part) => other.part_of_speech.includes(part)))
    + Number(toneless(entry.pinyin)[0] === toneless(other.pinyin)[0]);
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
function toWord(entry: QuizVocabulary): QuizWord {
  return { id: entry.id, hanzi: entry.hanzi, pinyin: entry.pinyin, meaning: meaningOf(entry), lessonNumber: entry.lesson_number };
}

/** Taught words worth drilling alone: no proper names, surnames, or affix patterns. */
function isDrillable(entry: QuizVocabulary) {
  return entry.group !== "proper_name"
    && entry.part_of_speech.some((part) => part.trim() && part !== "prop.")
    && Boolean(meaningOf(entry)) && Boolean(entry.pinyin.trim()) && !entry.hanzi.includes("…");
}
export function drillWords(vocabulary: readonly QuizVocabulary[], chapters: readonly number[]) {
  const selected = new Set(chapters);
  const seen = new Set<string>();
  return vocabulary
    .filter((entry) => selected.has(entry.lesson_number) && isDrillable(entry))
    .sort((a, b) => a.lesson_number - b.lesson_number || a.id.localeCompare(b.id))
    .filter((entry) => !seen.has(entry.hanzi) && Boolean(seen.add(entry.hanzi)));
}

function derivedChoice(entry: QuizVocabulary, pool: readonly QuizVocabulary[], random: () => number, difficulty: QuizDifficulty): ChoiceQuestion | null {
  // Easy skips the pinyin puzzle; hard skips the plain meaning lookup.
  const variant = difficulty === "easy" ? Math.floor(random() * 2) : difficulty === "hard" ? 1 + Math.floor(random() * 2) : Math.floor(random() * 3);
  const sharesPart = (other: QuizVocabulary) => other.part_of_speech.some((part) => entry.part_of_speech.includes(part));
  const eligible = shuffle(pool.filter((other) => other.hanzi !== entry.hanzi
    && !similarMeaning(meaningOf(other), meaningOf(entry))
    && (variant !== 2 || pinyinKey(other.pinyin) !== pinyinKey(entry.pinyin))), random);
  const candidates = difficulty === "hard" ? eligible.sort((a, b) => likeness(entry, b) - likeness(entry, a))
    : difficulty === "easy" ? eligible.sort((a, b) => likeness(entry, a) - likeness(entry, b))
    : eligible.sort((a, b) => Number(!sharesPart(a)) - Number(!sharesPart(b)));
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
  const base = { kind: "choice" as const, id: `derived:${entry.id}:${variant}`, lessonNumber: entry.lesson_number, difficulty: targetTier[difficulty],
    choices, answer, explanation: null, audio: null, words: [toWord(entry)] };
  if (variant === 0) return { ...base, tag: "Word meaning", prompt: "What does this word mean?", promptZh: entry.hanzi, promptPinyin: null, choiceLang: "en" };
  if (variant === 1) return { ...base, tag: "Word match", prompt: { key: "Which word means “{meaning}”?", params: { meaning: meaningOf(entry) } }, promptZh: null, promptPinyin: null, choiceLang: "zh" };
  return { ...base, tag: "Pinyin match", prompt: "Which word has this printed pinyin?", promptZh: null, promptPinyin: entry.pinyin, choiceLang: "zh" };
}

/** Heard, not read: distractors never share the word's toned pinyin, so each
 * option sounds different, and words of the same length come first so length
 * alone does not give the answer away. */
function listenChoice(entry: QuizVocabulary, pool: readonly QuizVocabulary[], random: () => number, difficulty: QuizDifficulty): ChoiceQuestion | null {
  const length = [...entry.hanzi].length;
  const eligible = shuffle(pool.filter((other) => other.hanzi !== entry.hanzi
    && pinyinKey(other.pinyin) !== pinyinKey(entry.pinyin)), random);
  // Hard prefers near-sound twins (same letters, different tone); easy takes anything.
  const distractors = (difficulty === "hard" ? eligible.sort((a, b) => likeness(entry, b) - likeness(entry, a))
    : difficulty === "easy" ? eligible
    : eligible.sort((a, b) => Number([...a.hanzi].length !== length) - Number([...b.hanzi].length !== length)))
    .slice(0, 3);
  if (distractors.length < 3) return null;
  const { choices, answer } = shuffleChoices([entry, ...distractors].map((item) => item.hanzi), 0, random);
  return { kind: "choice", id: `listen:${entry.id}`, lessonNumber: entry.lesson_number, prompt: "Which word do you hear?",
    promptZh: null, promptPinyin: null, audio: entry.hanzi, tag: "Listen", difficulty: targetTier[difficulty],
    choiceLang: "zh", choices, answer, explanation: null, words: [toWord(entry)] };
}

const hanLength = (value: string) => (value.match(/\p{Script=Han}/gu) ?? []).length;
const sentenceTier = (hanzi: string): Tier => { const length = hanLength(hanzi); return length <= 6 ? 1 : length <= 10 ? 2 : 3; };
const sharedCharacters = (a: string, b: string) => { const left = new Set(a); return [...new Set(b)].filter((character) => left.has(character)).length; };
/** Canonical sentences as translation puzzles. The supplied English line is the
 * prompt and the printed Hanzi the answer, so nothing here is invented. */
function sentenceChoice(entry: QuizSentence, pool: readonly QuizSentence[], random: () => number, difficulty: QuizDifficulty): ChoiceQuestion | null {
  const translation = entry.translation?.trim();
  if (!translation) return null;
  const length = hanLength(entry.hanzi);
  const eligible = shuffle(pool.filter((other) => other.hanzi !== entry.hanzi), random);
  const near = (other: QuizSentence) => Math.abs(hanLength(other.hanzi) - length) * 2 - sharedCharacters(entry.hanzi, other.hanzi);
  const distractors = (difficulty === "hard" ? eligible.sort((a, b) => near(a) - near(b))
    : difficulty === "medium" ? eligible.sort((a, b) => Math.abs(hanLength(a.hanzi) - length) - Math.abs(hanLength(b.hanzi) - length))
    : eligible).slice(0, 3);
  if (distractors.length < 3) return null;
  const { choices, answer } = shuffleChoices([entry, ...distractors].map((item) => item.hanzi), 0, random);
  return { kind: "choice", id: `sentence:${entry.id}`, lessonNumber: entry.lesson_number, tag: kindLabels.translate,
    difficulty: sentenceTier(entry.hanzi), prompt: { key: "Which sentence says “{translation}”?", params: { translation } }, promptZh: null, promptPinyin: null, audio: null,
    choiceLang: "zh", choices, answer, explanation: entry.pinyin?.trim() ? { key: "Printed pinyin: {pinyin}", params: { pinyin: entry.pinyin.trim() } } : null, words: [] };
}
function sentencePool(source: QuizSource, chapters: readonly number[]) {
  const selected = new Set(chapters);
  const usable = (entry: QuizSentence) => Boolean(entry.translation?.trim()) && !entry.hanzi.includes("…") && !entry.hanzi.includes("___")
    && hanLength(entry.hanzi) >= 3 && hanLength(entry.hanzi) <= 18;
  const own = source.sentences.filter((entry) => selected.has(entry.lesson_number) && usable(entry));
  const seen = new Set<string>();
  return { own: own.filter((entry) => !seen.has(entry.hanzi) && Boolean(seen.add(entry.hanzi))),
    taught: source.sentences.filter((entry) => entry.lesson_number <= Math.max(...chapters) && usable(entry)) };
}

/** Tone Lantern: heard, never read. Distractors are other tone patterns for the
 * same number of syllables, so length never gives the answer away. */
function toneChoice(entry: QuizVocabulary, tones: readonly Tone[], random: () => number, difficulty: QuizDifficulty): ChoiceQuestion | null {
  // Hard offers patterns one tone away; easy offers patterns that differ throughout.
  const rank = (pattern: readonly Tone[]) => {
    const distance = toneDistance(pattern, tones);
    return (difficulty === "hard" ? distance : difficulty === "easy" ? -distance : Math.abs(distance - 1.5)) + random() * 0.9;
  };
  const distractors = tonePatterns(tones.length).filter((pattern) => toneDistance(pattern, tones) > 0)
    .map((pattern) => ({ pattern, key: rank(pattern) })).sort((a, b) => a.key - b.key).slice(0, 3).map(({ pattern }) => pattern);
  if (distractors.length < 3) return null;
  const { choices, answer } = shuffleChoices([tones, ...distractors].map(toneLabel), 0, random);
  return { kind: "choice", id: `tone:${entry.id}`, lessonNumber: entry.lesson_number, prompt: tones.length === 1 ? "Which tone do you hear?" : "Which tones do you hear?",
    promptZh: null, promptPinyin: null, audio: entry.hanzi, tag: "Tone", difficulty: targetTier[difficulty], choiceLang: "en",
    choices, answer, explanation: toneKey, words: [toWord(entry)] };
}
const toneWords = (vocabulary: readonly QuizVocabulary[], chapters: readonly number[]) =>
  drillWords(vocabulary, chapters).flatMap((entry) => { const tones = quizTones(entry.hanzi, entry.pinyin); return tones ? [{ entry, tones }] : []; });

/** Words per board; the Hanzi column and the meanings column share them. */
export const matchPairs: Record<QuizDifficulty, number> = { easy: 4, medium: 5, hard: 6 };
function matchBoards(words: readonly QuizVocabulary[], difficulty: QuizDifficulty, limit: number, random: () => number): MatchQuestion[] {
  const size = matchPairs[difficulty];
  const pending = [...words];
  const boards: MatchQuestion[] = [];
  while (boards.length < limit && pending.length >= size) {
    // Meanings on one board must stay clearly apart, or a pair would be a coin flip.
    const board: QuizVocabulary[] = [];
    for (const entry of pending) {
      if (board.length < size && !board.some((other) => similarMeaning(meaningOf(other), meaningOf(entry)))) board.push(entry);
    }
    if (board.length < size) break;
    for (const entry of board) pending.splice(pending.indexOf(entry), 1);
    const hanzi = shuffle(board, random);
    let meanings = shuffle(board, random);
    if (meanings.every((entry, index) => entry === hanzi[index])) meanings = [...meanings.slice(1), meanings[0]];
    boards.push({ kind: "match", id: `match:${board[0].id}`, lessonNumber: Math.max(...board.map((entry) => entry.lesson_number)),
      difficulty: targetTier[difficulty], hanzi: hanzi.map(toWord), meanings: meanings.map(toWord), showPinyin: difficulty === "easy" });
  }
  return boards;
}

type ScrambleSeed = { sentence: string; translation: string; pinyin: string | null; fromSource: boolean; lesson: number; tiles: string[]; words: QuizVocabulary[] };
const wholeSentence = /^[\p{Script=Han}\s\p{P}]+$/u;
const hanOnly = (value: string) => (value.match(/\p{Script=Han}/gu) ?? []).join("");
/** Splits a sentence into the longest taught words, clause by clause. A sentence
 * that would give fewer than three or more than eight tiles is not a good puzzle. */
function segment(sentence: string, lexicon: ReadonlyMap<string, QuizVocabulary>) {
  const tiles: string[] = [];
  const words: QuizVocabulary[] = [];
  for (const run of sentence.match(/\p{Script=Han}+/gu) ?? []) {
    const characters = [...run];
    for (let at = 0; at < characters.length;) {
      let length = Math.min(3, characters.length - at);
      while (length > 1 && !lexicon.has(characters.slice(at, at + length).join(""))) length--;
      const text = characters.slice(at, at + length).join("");
      tiles.push(text);
      const entry = lexicon.get(text);
      if (entry) words.push(entry);
      at += length;
    }
  }
  return tiles.length >= 3 && tiles.length <= 8 ? { tiles, words } : null;
}
function scrambleSeeds(source: QuizSource, chapters: readonly number[]): ScrambleSeed[] {
  const selected = new Set(chapters);
  const lexicons = new Map<number, Map<string, QuizVocabulary>>();
  const lexiconFor = (lesson: number) => {
    let lexicon = lexicons.get(lesson);
    if (!lexicon) {
      lexicon = new Map();
      for (const entry of [...source.vocabulary].sort((a, b) => a.lesson_number - b.lesson_number))
        if (entry.lesson_number <= lesson && /^\p{Script=Han}{1,3}$/u.test(entry.hanzi) && !lexicon.has(entry.hanzi)) lexicon.set(entry.hanzi, entry);
      lexicons.set(lesson, lexicon);
    }
    return lexicon;
  };
  const seen = new Set<string>();
  const seeds: ScrambleSeed[] = [];
  const add = (sentence: string, translation: string | null | undefined, pinyin: string | null | undefined, fromSource: boolean, lesson: number) => {
    const text = translation?.trim();
    const key = hanOnly(sentence);
    if (!text || seen.has(key) || !wholeSentence.test(sentence) || sentence.includes("…") || sentence.includes("___")) return;
    const parts = segment(sentence, lexiconFor(lesson));
    if (!parts) return;
    seen.add(key);
    seeds.push({ sentence, translation: text, pinyin: pinyin?.trim() || null, fromSource, lesson, tiles: parts.tiles, words: parts.words });
  };
  // Printed source sentences first, so a sentence in both lists keeps its pinyin.
  for (const entry of source.sentences)
    if (selected.has(entry.lesson_number)) add(entry.hanzi, entry.translation, entry.pinyin, true, entry.lesson_number);
  const linked = new Map(source.sentences.map((entry) => [entry.id, entry]));
  for (const bank of source.banks) {
    if (!selected.has(bank.lesson_number)) continue;
    for (const item of bank.fill_blank) {
      const sentence = item.sentence.replace("___", item.answer);
      const printed = item.source_sentence_id ? linked.get(item.source_sentence_id) : undefined;
      add(sentence, printed?.translation?.trim() || item.translation, printed?.pinyin, Boolean(printed), bank.lesson_number);
    }
  }
  return seeds;
}
const scrambleTier = (seed: ScrambleSeed): Tier => seed.tiles.length <= 4 ? 1 : seed.tiles.length <= 6 ? 2 : 3;
const scrambleDecoys: Record<QuizDifficulty, number> = { easy: 0, medium: 1, hard: 2 };
function scrambleQuestion(seed: ScrambleSeed, source: QuizSource, random: () => number, difficulty: QuizDifficulty): ScrambleQuestion | null {
  const own = new Set(seed.tiles);
  const decoys = shuffle(drillWords(source.vocabulary, Array.from({ length: seed.lesson }, (_, index) => index + 1))
    .filter((entry) => /^\p{Script=Han}{1,3}$/u.test(entry.hanzi) && !own.has(entry.hanzi)), random).slice(0, scrambleDecoys[difficulty]);
  const tiles = shuffle([...seed.tiles.map((text) => ({ text, decoy: false })), ...decoys.map((entry) => ({ text: entry.hanzi, decoy: true }))], random);
  // A shuffle that lands on the answer would be solved before it starts.
  const real = tiles.filter((tile) => !tile.decoy);
  if (real.map((tile) => tile.text).join("") === hanOnly(seed.sentence) && seed.tiles.length > 1) tiles.push(tiles.shift()!);
  const seen = new Set<string>();
  const words = seed.words.filter((entry) => isDrillable(entry) && !seen.has(entry.id) && Boolean(seen.add(entry.id))).map(toWord);
  return { kind: "scramble", id: `scramble:${hanOnly(seed.sentence)}`, lessonNumber: seed.lesson, difficulty: scrambleTier(seed), tiles,
    answer: hanOnly(seed.sentence), sentence: seed.sentence, translation: seed.translation, pinyin: seed.pinyin, fromSource: seed.fromSource, words };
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
    toneWords: toneWords(source.vocabulary, [lesson.lessonNumber]).map(({ entry }) => entry.hanzi),
    scrambleSentences: scrambleSeeds(source, [lesson.lessonNumber]).map((seed) => hanOnly(seed.sentence)),
  };
}

export function buildDeck(config: QuizConfig, source: QuizSource): QuizDeck {
  const random = seededRandom(`${config.seed}:${config.mode}:${config.difficulty}:${config.chapters.join(",")}`);
  const vocabulary = new Map(source.vocabulary.map((entry) => [entry.id, entry]));
  const sentences = new Map(source.sentences.map((entry) => [entry.id, entry]));
  const words = drillWords(source.vocabulary, config.chapters);
  const banks = chapterBanks(source, config.chapters);
  let pool: QuizQuestion[];
  if (config.mode === "flashcards") {
    pool = shuffle(words, random).map((entry): FlashQuestion => ({ kind: "flash", id: `flash:${entry.id}`, lessonNumber: entry.lesson_number, word: toWord(entry) }));
  } else if (config.mode === "fill") {
    pool = byTier(banks.flatMap((bank) => bank.fill_blank.map((item) => ({ item, lesson: bank.lesson_number, difficulty: item.difficulty }))), config.difficulty, random)
      .flatMap(({ item, lesson }): FillQuestion[] => {
        const entry = vocabulary.get(item.vocab_id);
        const [before, after] = item.sentence.split("___");
        if (!entry || after === undefined) return [];
        const sourceSentence = item.source_sentence_id ? sentences.get(item.source_sentence_id) : undefined;
        const { choices, answer } = shuffleChoices([item.answer, ...item.distractors], 0, random);
        return [{ kind: "fill", id: item.id, lessonNumber: lesson, before, after, options: choices, answer,
          // Supplied source English takes precedence over the app-authored line.
          translation: sourceSentence?.translation?.trim() || item.translation,
          pinyin: sourceSentence?.pinyin?.trim() || null, fromSource: Boolean(sourceSentence),
          hideTranslation: config.difficulty === "hard", difficulty: item.difficulty ?? 2, word: toWord(entry) }];
      });
  } else if (config.mode === "match") {
    pool = matchBoards(shuffle(words, random), config.difficulty, Math.ceil(config.length / matchPairs[config.difficulty]) + reserveSize, random);
    return { questions: pool.slice(0, Math.ceil(config.length / matchPairs[config.difficulty])),
      reserve: pool.slice(Math.ceil(config.length / matchPairs[config.difficulty])) };
  } else if (config.mode === "scramble") {
    const seeds = byTier(shuffle(scrambleSeeds(source, config.chapters), random).map((seed) => ({ ...seed, difficulty: scrambleTier(seed) })), config.difficulty, random);
    pool = collect(seeds, config.length + reserveSize, (seed) => scrambleQuestion(seed, source, random, config.difficulty));
  } else if (config.mode === "tone") {
    pool = collect(shuffle(toneWords(source.vocabulary, config.chapters), random), config.length + reserveSize,
      ({ entry, tones }) => toneChoice(entry, tones, random, config.difficulty));
  } else if (config.mode === "listen") {
    const taught = drillWords(source.vocabulary, Array.from({ length: Math.max(...config.chapters) }, (_, index) => index + 1));
    pool = collect(shuffle(words, random), config.length + reserveSize,
      (entry) => listenChoice(entry, words, random, config.difficulty) ?? listenChoice(entry, taught, random, config.difficulty));
  } else if (config.mode === "speak") {
    pool = shuffle(words, random).map((entry): SpeakQuestion => ({
      kind: "speak",
      id: `speak:${entry.id}`,
      lessonNumber: entry.lesson_number,
      difficulty: targetTier[config.difficulty],
      word: toWord(entry),
    }));
  } else {
    // Distractors come from the selected chapters, widening to everything
    // taught so far only when a small selection cannot supply three.
    const latest = Math.max(...config.chapters);
    const taught = drillWords(source.vocabulary, Array.from({ length: latest }, (_, index) => index + 1));
    const authored = byTier(banks.flatMap((bank) => bank.multiple_choice.map((item): ChoiceQuestion => {
      const { choices, answer } = shuffleChoices(item.choices, item.answer, random);
      return { kind: "choice", id: item.id, lessonNumber: bank.lesson_number, prompt: item.prompt, promptZh: item.prompt_zh,
        promptPinyin: null, audio: null, tag: kindLabels[item.kind] ?? null, difficulty: item.difficulty ?? 2,
        choiceLang: item.choice_lang, choices, answer, explanation: item.explanation,
        words: item.vocab_ids.flatMap((id) => { const entry = vocabulary.get(id); return entry ? [toWord(entry)] : []; }) };
    })), config.difficulty, random);
    const wanted = config.length + reserveSize;
    const derivedWords = collect(shuffle(words, random), wanted,
      (entry) => derivedChoice(entry, words, random, config.difficulty) ?? derivedChoice(entry, taught, random, config.difficulty));
    const sentences = sentencePool(source, config.chapters);
    const derivedSentences = collect(byTier(shuffle(sentences.own, random).map((entry) => ({ entry, difficulty: sentenceTier(entry.hanzi) })), config.difficulty, random),
      Math.ceil(wanted / 3), ({ entry }) => sentenceChoice(entry, sentences.own, random, config.difficulty) ?? sentenceChoice(entry, sentences.taught, random, config.difficulty));
    // Two word questions, then one translation puzzle, for as long as both last.
    const derived: ChoiceQuestion[] = [];
    for (let word = 0, sentence = 0; word < derivedWords.length || sentence < derivedSentences.length;) {
      for (let step = 0; step < 2 && word < derivedWords.length; step++) derived.push(derivedWords[word++]);
      if (sentence < derivedSentences.length) derived.push(derivedSentences[sentence++]);
    }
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
  const rawDifficulty = one("difficulty");
  const difficulty = rawDifficulty === undefined ? defaultDifficulty : quizDifficulties.find((value) => value === rawDifficulty);
  const rawChapters = one("chapters");
  if (!mode || !difficulty || !length || !lives || !seed || !/^[a-z0-9]{4,16}$/.test(seed) || !rawChapters) return null;
  let chapters: number[];
  if (rawChapters === "all") chapters = [...mounted];
  else if (chapterList.test(rawChapters)) chapters = [...new Set(rawChapters.split(",").map(Number))].sort((a, b) => a - b);
  else return null;
  if (!chapters.length || chapters.some((chapter) => !mounted.includes(chapter))) return null;
  return { mode, difficulty, chapters, length, lives, seed };
}

export function quizHref(config: Omit<QuizConfig, "chapters"> & { chapters: number[] | "all" }) {
  const chapters = config.chapters === "all" ? "all" : config.chapters.join(",");
  return `/quiz/play?${new URLSearchParams({ mode: config.mode, difficulty: config.difficulty, chapters, length: String(config.length), lives: String(config.lives), seed: config.seed })}`;
}
