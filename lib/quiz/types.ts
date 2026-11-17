/** App-authored quiz data. Questions reference canonical vocabulary and
 * sentence IDs; they are practice material, never textbook answer keys. */
export const bankKinds = [
  "context", "meaning_in_context", "response", "measure_word", "grammar",
  "odd_one_out", "spot_the_mistake", "riddle", "translate",
] as const;
export type BankKind = (typeof bankKinds)[number];
/** 1 easy, 2 medium, 3 hard. */
export type Tier = 1 | 2 | 3;
export type BankMultipleChoice = {
  id: string;
  difficulty: Tier;
  vocab_ids: string[];
  kind: BankKind;
  prompt: string;
  prompt_zh: string | null;
  choice_lang: "zh" | "en";
  choices: string[];
  answer: number;
  explanation: string;
};
export type BankFillBlank = {
  id: string;
  difficulty: Tier;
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

export const quizModes = ["flashcards", "fill", "choice", "listen", "match", "scramble", "tone"] as const;
export type QuizMode = (typeof quizModes)[number];
/** Modes a saved run may carry. "speak" (Say it) was removed; old history and backups still hold it. */
export const storedQuizModes = [...quizModes, "speak"] as const;
export type StoredQuizMode = (typeof storedQuizModes)[number];
export const isQuizMode = (value: unknown): value is QuizMode => quizModes.some((mode) => mode === value);
export const quizDifficulties = ["easy", "medium", "hard"] as const;
export type QuizDifficulty = (typeof quizDifficulties)[number];
export const quizLengths = [10, 20, 30] as const;
export const quizLives = [5, 3] as const;

export type QuizConfig = {
  mode: QuizMode;
  difficulty: QuizDifficulty;
  /** Ascending, distinct mounted chapter numbers. */
  chapters: number[];
  length: (typeof quizLengths)[number];
  lives: (typeof quizLives)[number];
  seed: string;
};

/** Links and results from before difficulty existed play and count as this. */
export const defaultDifficulty: QuizDifficulty = "medium";
export const difficultyOf = (result: Pick<QuizResult, "difficulty">) => result.difficulty ?? defaultDifficulty;

/** A finished run, kept in quiz history. */
export type QuizResult = {
  id: string;
  mode: StoredQuizMode;
  /** Absent on runs finished before difficulty existed; see difficultyOf. */
  difficulty?: QuizDifficulty;
  chapters: number[];
  length: number;
  lives: number;
  score: number;
  correct: number;
  answered: number;
  bestStreak: number;
  outcome: "cleared" | "out";
  /** Canonical vocabulary IDs behind missed questions. */
  missedWordIds: string[];
  finishedAt: string;
};

/** Canonical vocabulary fields shown with a question's feedback. */
export type QuizWord = {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  lessonNumber: number;
};
/** Question text: authored text as written, or an app sentence the UI translates with its values. */
export type QuizText = string | { key: string; params: Record<string, string> };
export type FlashQuestion = { kind: "flash"; id: string; lessonNumber: number; word: QuizWord };
export type ChoiceQuestion = {
  kind: "choice";
  id: string;
  lessonNumber: number;
  prompt: QuizText;
  promptZh: string | null;
  /** Printed pinyin shown as the question itself (pronunciation items). */
  promptPinyin: string | null;
  /** Hanzi heard through device pronunciation instead of read (Listen and pick). */
  audio: string | null;
  /** Short label for the question style, such as "Riddle". */
  tag: string | null;
  difficulty: Tier;
  choiceLang: "zh" | "en";
  choices: string[];
  answer: number;
  explanation: QuizText | null;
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
  /** Hard runs hide the English line until the answer is in. */
  hideTranslation: boolean;
  difficulty: Tier;
  word: QuizWord;
};
/** Pair Lanterns: one board of words to link with their meanings. Both columns
 * hold the same words in different shuffled orders. */
export type MatchQuestion = {
  kind: "match";
  id: string;
  lessonNumber: number;
  difficulty: Tier;
  hanzi: QuizWord[];
  meanings: QuizWord[];
  /** Easy boards print the pinyin under each Hanzi; harder ones reveal it on a match. */
  showPinyin: boolean;
};
export type ScrambleTile = { text: string; decoy: boolean };
/** Sentence Scramble: word tiles, shuffled, to put back in order. */
export type ScrambleQuestion = {
  kind: "scramble";
  id: string;
  lessonNumber: number;
  difficulty: Tier;
  /** Shuffled tiles, decoys included. */
  tiles: ScrambleTile[];
  /** Correct sentence without punctuation or spaces, to compare an arrangement against. */
  answer: string;
  /** The sentence as written, shown once answered. */
  sentence: string;
  translation: string;
  /** Printed pinyin of a source sentence; app-authored sentences never get any. */
  pinyin: string | null;
  fromSource: boolean;
  words: QuizWord[];
};
export type QuizQuestion = FlashQuestion | ChoiceQuestion | FillQuestion | MatchQuestion | ScrambleQuestion;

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
  /** Hanzi of drillable words whose printed pinyin gives a reliable tone pattern. */
  toneWords: string[];
  /** Distinct sentences that split into word tiles. */
  scrambleSentences: string[];
};

export function selectionCounts(chapters: readonly QuizChapterSummary[]): Record<QuizMode, number> {
  const words = new Set(chapters.flatMap((chapter) => chapter.drillWords)).size;
  return {
    flashcards: words,
    choice: words + chapters.reduce((total, chapter) => total + chapter.authoredChoice, 0),
    listen: words,
    fill: chapters.reduce((total, chapter) => total + chapter.fill, 0),
    match: words,
    scramble: new Set(chapters.flatMap((chapter) => chapter.scrambleSentences)).size,
    tone: new Set(chapters.flatMap((chapter) => chapter.toneWords)).size,
  };
}
