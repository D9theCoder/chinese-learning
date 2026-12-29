import { readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";

// App-authored quiz questions live beside the corpus, never inside it. Every
// Han character a question shows must already appear in the vocabulary or
// sentences of its own chapter or an earlier one, so a quiz never introduces
// material the learner has not met in the mounted textbook.

export const bankDirectory = "lib/quiz/bank";
const quizKinds = ["context", "meaning_in_context", "response", "measure_word", "grammar", "odd_one_out", "spot_the_mistake", "riddle", "translate"];
const difficulties = [1, 2, 3];
const han = /\p{Script=Han}/gu;
const toneMarked = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/iu;
const blank = "___";

/** Answer spellings a vocabulary entry supports inside a sentence. */
export function answerForms(hanzi) {
  const trimmed = hanzi.replace(/^…+|…+$/gu, "");
  if (trimmed.includes("…")) return [];
  const optional = /^(.*)\((.+)\)(.*)$/u.exec(trimmed);
  if (optional) return [optional[1] + optional[3], optional[1] + optional[2] + optional[3]];
  const alternative = /^(.*)(\p{Script=Han})\/(\p{Script=Han})$/u.exec(trimmed);
  if (alternative) return [alternative[1] + alternative[2], alternative[1] + alternative[3]];
  return [trimmed];
}

/** The one textbook the question bank is written for; lesson numbers repeat in the others. */
const bankBookId = "dc2-ec1";

export async function loadCorpus(root = ".") {
  const read = async (name) => JSON.parse(await readFile(resolve(root, "generated", name), "utf8")).entries
    .filter((entry) => entry.book_id === bankBookId);
  return { vocabulary: await read("vocabulary-index.json"), sentences: await read("sentence-index.json") };
}

/** Allowed characters and words for a chapter: everything taught up to it. */
export function chapterScope(corpus, lessonNumber) {
  const vocabulary = corpus.vocabulary.filter((entry) => entry.lesson_number <= lessonNumber);
  const sentences = corpus.sentences.filter((entry) => entry.lesson_number <= lessonNumber);
  const characters = new Set();
  for (const value of [...vocabulary.map((entry) => entry.hanzi), ...sentences.map((entry) => entry.hanzi)])
    for (const character of value.match(han) ?? []) characters.add(character);
  const words = new Set(vocabulary.flatMap((entry) => answerForms(entry.hanzi)));
  return { vocabulary, sentences, characters, words };
}

function strings(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

export function validateChapter(bank, corpus, expectedLesson) {
  const errors = [];
  const fail = (id, message) => errors.push(`${id}: ${message}`);
  const lesson = bank?.lesson_number;
  if (lesson !== expectedLesson) return [`lesson_number must be ${expectedLesson}`];
  if (bank.schema_version !== 1) fail("bank", "schema_version must be 1");
  if (bank.provenance !== "app-authored") fail("bank", "provenance must be app-authored");
  const scope = chapterScope(corpus, lesson);
  const vocabulary = new Map(scope.vocabulary.map((entry) => [entry.id, entry]));
  const sentences = new Map(scope.sentences.map((entry) => [entry.id, entry]));
  const ownWord = (id) => {
    const entry = vocabulary.get(id);
    return entry && entry.lesson_number === lesson && entry.group !== "proper_name";
  };
  const ids = new Set();
  const pad = String(lesson).padStart(2, "0");
  const checkText = (id, item) => {
    for (const value of strings(item)) {
      if (toneMarked.test(value)) fail(id, `contains tone-marked pinyin: ${value}`);
      for (const character of value.match(han) ?? [])
        if (!scope.characters.has(character)) fail(id, `uses ${character}, which is not taught by chapter ${lesson}`);
    }
  };
  const checkId = (id, kind) => {
    if (typeof id !== "string" || !new RegExp(`^quiz-l${pad}-${kind}-\\d{2,3}$`).test(id)) fail(String(id), `id must match quiz-l${pad}-${kind}-NN`);
    if (ids.has(id)) fail(id, "duplicate id");
    ids.add(id);
  };
  if (!Array.isArray(bank.multiple_choice) || bank.multiple_choice.length === 0) fail("bank", "multiple_choice must be a non-empty array");
  if (!Array.isArray(bank.fill_blank) || bank.fill_blank.length === 0) fail("bank", "fill_blank must be a non-empty array");
  const kinds = new Set(quizKinds);
  for (const item of bank.multiple_choice ?? []) {
    const id = item.id;
    checkId(id, "mc");
    checkText(id, item);
    const keys = ["id", "difficulty", "vocab_ids", "kind", "prompt", "prompt_zh", "choice_lang", "choices", "answer", "explanation"];
    if (!difficulties.includes(item.difficulty)) fail(id, "difficulty must be 1, 2 or 3");
    for (const key of Object.keys(item)) if (!keys.includes(key)) fail(id, `unknown field ${key}`);
    if (!kinds.has(item.kind)) fail(id, `kind must be one of ${[...kinds].join(", ")}`);
    if (!Array.isArray(item.vocab_ids) || item.vocab_ids.length === 0) fail(id, "vocab_ids must be non-empty");
    else {
      for (const ref of item.vocab_ids) if (!vocabulary.has(ref)) fail(id, `unknown or later-chapter vocab id ${ref}`);
      if (!item.vocab_ids.some(ownWord)) fail(id, `needs at least one chapter ${lesson} (non-name) vocab id`);
    }
    if (typeof item.prompt !== "string" || item.prompt.trim().length < 8) fail(id, "prompt must be a sentence");
    if (item.prompt_zh !== null && (typeof item.prompt_zh !== "string" || !/\p{Script=Han}/u.test(item.prompt_zh))) fail(id, "prompt_zh must be Chinese text or null");
    if (!["zh", "en"].includes(item.choice_lang)) fail(id, "choice_lang must be zh or en");
    if (!Array.isArray(item.choices) || item.choices.length !== 4) fail(id, "exactly 4 choices required");
    else {
      if (new Set(item.choices.map((choice) => choice.trim())).size !== 4) fail(id, "choices must be distinct");
      for (const choice of item.choices) {
        const hasHan = /\p{Script=Han}/u.test(choice);
        if (item.choice_lang === "zh" && !hasHan) fail(id, `zh choice without Chinese: ${choice}`);
        if (item.choice_lang === "en" && hasHan) fail(id, `en choice contains Chinese: ${choice}`);
      }
    }
    if (!Number.isInteger(item.answer) || item.answer < 0 || item.answer > 3) fail(id, "answer must be an index 0-3");
    if (typeof item.explanation !== "string" || item.explanation.length < 8 || item.explanation.length > 220) fail(id, "explanation must be 8-220 characters");
  }
  for (const item of bank.fill_blank ?? []) {
    const id = item.id;
    checkId(id, "fb");
    checkText(id, item);
    const keys = ["id", "difficulty", "vocab_id", "sentence", "answer", "distractors", "translation", "source_sentence_id"];
    for (const key of Object.keys(item)) if (!keys.includes(key)) fail(id, `unknown field ${key}`);
    if (!difficulties.includes(item.difficulty)) fail(id, "difficulty must be 1, 2 or 3");
    if (!ownWord(item.vocab_id)) fail(id, `vocab_id must be a chapter ${lesson} non-name word`);
    else if (!answerForms(vocabulary.get(item.vocab_id).hanzi).includes(item.answer)) fail(id, `answer ${item.answer} does not spell ${vocabulary.get(item.vocab_id).hanzi}`);
    if (typeof item.sentence !== "string" || item.sentence.split(blank).length !== 2) fail(id, "sentence needs exactly one ___ blank");
    if (!Array.isArray(item.distractors) || item.distractors.length !== 3) fail(id, "exactly 3 distractors required");
    else {
      const options = new Set([item.answer, ...item.distractors]);
      if (options.size !== 4) fail(id, "distractors must be distinct from each other and the answer");
      for (const option of item.distractors) if (!scope.words.has(option)) fail(id, `distractor ${option} is not a vocabulary word up to chapter ${lesson}`);
    }
    if (typeof item.translation !== "string" || item.translation.trim().length < 3) fail(id, "translation required");
    if (item.source_sentence_id !== null) {
      const source = sentences.get(item.source_sentence_id);
      if (!source) fail(id, `unknown or later-chapter sentence ${item.source_sentence_id}`);
      else if (typeof item.sentence === "string" && item.sentence.replace(blank, item.answer) !== source.hanzi)
        fail(id, `filled sentence must equal source ${source.hanzi}`);
    }
  }
  return errors;
}

export async function loadBank(root = ".") {
  const directory = resolve(root, bankDirectory);
  const files = (await readdir(directory)).filter((name) => /^l\d{2}\.json$/.test(name)).sort();
  return Promise.all(files.map(async (name) => ({
    lesson: Number(name.slice(1, 3)),
    bank: JSON.parse(await readFile(join(directory, name), "utf8")),
  })));
}
