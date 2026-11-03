import type { QuizMode } from "./types";

export const modeLabels: Record<QuizMode, string> = {
  flashcards: "Flash cards",
  fill: "Fill in the blanks",
  choice: "Multiple choice",
  listen: "Listen and pick",
};
export const modeDescriptions: Record<QuizMode, string> = {
  flashcards: "Turn each word, then say honestly whether you knew it.",
  fill: "Complete chapter sentences with the missing word.",
  choice: "Situations, replies, meanings, and pinyin, four options each.",
  listen: "Hear a word with device pronunciation, then choose its Hanzi.",
};

/** Short random seed accepted by parseQuizConfig. */
export function newSeed() {
  const values = new Uint32Array(2);
  crypto.getRandomValues(values);
  return [...values].map((value) => value.toString(36).padStart(7, "0")).join("").slice(0, 12);
}

export function chapterLabel(chapters: readonly number[], all: boolean) {
  if (all) return "All chapters";
  if (chapters.length === 1) return `Chapter ${chapters[0]}`;
  const contiguous = chapters.every((chapter, index) => index === 0 || chapter === chapters[index - 1] + 1);
  return contiguous ? `Chapters ${chapters[0]}–${chapters.at(-1)}` : `${chapters.length} chapters`;
}
