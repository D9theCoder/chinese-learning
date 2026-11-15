import { translate, type Params } from "@/lib/i18n";
import type { BankKind, QuizDifficulty, QuizMode, QuizText } from "./types";

export const modeLabels: Record<QuizMode, string> = {
  flashcards: "Flash cards",
  fill: "Fill in the blanks",
  choice: "Multiple choice",
  listen: "Listen and pick",
  match: "Pair lanterns",
  scramble: "Sentence scramble",
  tone: "Tone lantern",
  speak: "Say it",
};
export const modeDescriptions: Record<QuizMode, string> = {
  flashcards: "Turn each word, then say honestly whether you knew it.",
  fill: "Complete chapter sentences with the missing word.",
  choice: "Situations, replies, meanings, and pinyin, four options each.",
  listen: "Hear a word with device pronunciation, then choose its Hanzi.",
  match: "Link each word to its meaning. A wrong link puts out a lantern.",
  scramble: "Tap word tiles into the right order to rebuild a sentence.",
  tone: "Hear a word, then pick its tones. Printed pinyin shows after.",
  speak: "Say the word aloud. Checked on this device for sounds and tones.",
};
/** Games that speak words aloud and need a local Mandarin voice. */
const voiceModes: readonly QuizMode[] = ["listen", "tone"];
export const needsVoice = (mode: QuizMode) => voiceModes.includes(mode);
/** Games that need a microphone and on-device speech recognition. */
export const needsSpeech = (mode: QuizMode) => mode === "speak";
/** What the length choice counts in each game. */
export const lengthLabels: Record<QuizMode, string> = {
  flashcards: "Questions", fill: "Questions", choice: "Questions", listen: "Questions", scramble: "Questions", tone: "Questions", speak: "Questions", match: "Words",
};

export const difficultyLabels: Record<QuizDifficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };
export const difficultyHints: Record<QuizDifficulty, string> = {
  easy: "Friendly questions with clearly different options. {points} points a question.",
  medium: "A balanced mix of recall and context. {points} points a question.",
  hard: "Look-alike options, long sentences, and no English hint on blanks. {points} points a question.",
};
export const kindLabels: Record<BankKind, string> = {
  context: "Scenario",
  meaning_in_context: "In context",
  response: "Best reply",
  measure_word: "Measure word",
  grammar: "Grammar",
  odd_one_out: "Odd one out",
  spot_the_mistake: "Spot the mistake",
  riddle: "Riddle",
  translate: "Translate",
};

/** Short random seed accepted by parseQuizConfig. */
export function newSeed() {
  const values = new Uint32Array(2);
  crypto.getRandomValues(values);
  return [...values].map((value) => value.toString(36).padStart(7, "0")).join("").slice(0, 12);
}

/** English by default; pass the active `t` to localize. */
export function chapterLabel(
  chapters: readonly number[],
  all: boolean,
  t: (key: string, params?: Params) => string = (key, params) => translate(undefined, key, params),
) {
  if (all) return t("All chapters");
  if (chapters.length === 1) return t("Chapter {number}", { number: chapters[0] });
  const contiguous = chapters.every((chapter, index) => index === 0 || chapter === chapters[index - 1] + 1);
  return contiguous
    ? t("Chapters {from}–{to}", { from: chapters[0], to: chapters.at(-1) ?? chapters[0] })
    : t("{count} chapters", { count: chapters.length });
}

/** Translates question text. Authored bank text arrives already translated
 * and passes through unchanged. */
export function quizText(t: (key: string, params?: Params) => string, text: QuizText): string {
  return typeof text === "string" ? t(text) : t(text.key, text.params);
}
