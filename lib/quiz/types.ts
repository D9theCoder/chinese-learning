/** App-authored quiz data. Questions reference canonical vocabulary and
 * sentence IDs; they are practice material, never textbook answer keys. */
export type BankMultipleChoice = {
  id: string;
  vocab_ids: string[];
  kind: "context" | "meaning_in_context" | "response" | "measure_word" | "grammar";
  prompt: string;
  prompt_zh: string | null;
  choice_lang: "zh" | "en";
  choices: string[];
  answer: number;
  explanation: string;
};
export type BankFillBlank = {
  id: string;
  vocab_id: string;
  sentence: string;
  answer: string;
  distractors: string[];
  translation: string;
  source_sentence_id: string | null;
};
export type QuizBankChapter = {
  schema_version: 1;
  lesson_number: number;
  provenance: "app-authored";
  multiple_choice: BankMultipleChoice[];
  fill_blank: BankFillBlank[];
};

export const quizModes = ["flashcards", "fill", "choice", "listen"] as const;
export type QuizMode = (typeof quizModes)[number];
export const quizLengths = [10, 20, 30] as const;
export const quizLives = [5, 3] as const;

export type QuizConfig = {
  mode: QuizMode;
  /** Ascending, distinct mounted chapter numbers. */
  chapters: number[];
  length: (typeof quizLengths)[number];
  lives: (typeof quizLives)[number];
  seed: string;
};

/** Canonical vocabulary fields shown with a question's feedback. */
export type QuizWord = {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  lessonNumber: number;
};
export type FlashQuestion = { kind: "flash"; id: string; lessonNumber: number; word: QuizWord };
export type ChoiceQuestion = {
  kind: "choice";
  id: string;
  lessonNumber: number;
  prompt: string;
  promptZh: string | null;
  /** Printed pinyin shown as the question itself (pronunciation items). */
  promptPinyin: string | null;
  /** Hanzi heard through device pronunciation instead of read (Listen and pick). */
  audio: string | null;
  choiceLang: "zh" | "en";
  choices: string[];
  answer: number;
  explanation: string | null;
  words: QuizWord[];
};
export type FillQuestion = {
  kind: "fill";
  id: string;
  lessonNumber: number;
  before: string;
  after: string;
  options: string[];
  answer: number;
  translation: string;
  /** Printed pinyin of the complete source sentence, revealed after answering. */
  pinyin: string | null;
  fromSource: boolean;
  word: QuizWord;
};
export type QuizQuestion = FlashQuestion | ChoiceQuestion | FillQuestion;

export type QuizDeck = {
  questions: QuizQuestion[];
  /** Spare questions the Skip power-up draws from. */
  reserve: QuizQuestion[];
};

export type QuizChapterSummary = {
  lessonNumber: number;
  titleZh: string;
  titleEn: string | null;
  /** Hanzi of drillable words; unions across chapters drop repeats exactly. */
  drillWords: string[];
  authoredChoice: number;
  fill: number;
};

export function selectionCounts(chapters: readonly QuizChapterSummary[]): Record<QuizMode, number> {
  const words = new Set(chapters.flatMap((chapter) => chapter.drillWords)).size;
  return {
    flashcards: words,
    choice: words + chapters.reduce((total, chapter) => total + chapter.authoredChoice, 0),
    listen: words,
    fill: chapters.reduce((total, chapter) => total + chapter.fill, 0),
  };
}
