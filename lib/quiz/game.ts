import { defaultDifficulty, type QuizConfig, type QuizDeck, type QuizDifficulty, type QuizQuestion, type QuizResult, type QuizWord } from "./types";

export const powerUps = ["split", "shield", "skip"] as const;
export type PowerUp = (typeof powerUps)[number];
export type Reward = PowerUp | "life";

export type QuizAnswer = { questionId: string; correct: boolean; skipped?: boolean };
export type QuizFeedback = {
  choice: number | null;
  correct: boolean;
  skipped?: boolean;
  points: number;
  shieldUsed: boolean;
  reward: Reward | null;
};
export type QuizGameState = {
  version: 1;
  /** The quiz URL; a saved run resumes only for the same deck. */
  key: string;
  order: string[];
  reserveUsed: number;
  index: number;
  lives: number;
  maxLives: number;
  /** Points per correct answer before combo and boss multipliers; runs saved before difficulty omit it. */
  basePoints?: number;
  score: number;
  streak: number;
  bestStreak: number;
  rewardsEarned: number;
  powerUps: Record<PowerUp, number>;
  shield: boolean;
  /** Choice indexes removed by Split on the current question. */
  hidden: number[];
  flipped: boolean;
  phase: "question" | "feedback" | "finished";
  feedback: QuizFeedback | null;
  answers: QuizAnswer[];
  /** Words linked wrongly on Pair Lanterns boards; runs saved before that game omit it. */
  missedWordIds?: string[];
};
export type QuizAction =
  /** `cleared` finishes a board whose misses were already charged one by one:
   * it still scores, but `correct` records whether the board was flawless. */
  | { type: "answer"; choice: number | null; correct: boolean; elapsedMs: number | null; cleared?: boolean }
  | { type: "skip-speaking" }
  | { type: "miss"; wordIds: string[] }
  | { type: "next" }
  | { type: "flip" }
  | { type: "split"; hidden: number[] }
  | { type: "shield" }
  | { type: "skip" }
  | { type: "restore"; state: QuizGameState };

const startingPowerUps: Record<PowerUp, number> = { split: 1, shield: 1, skip: 1 };
const rewardCycle: PowerUp[] = ["shield", "split", "skip"];
export const rewardEvery = 5;

export const basePointsByDifficulty: Record<QuizDifficulty, number> = { easy: 80, medium: 100, hard: 130 };
/** The last question of a run of five or more is worth double. */
export function isBossRound(state: Pick<QuizGameState, "index" | "order">) {
  return state.order.length >= 5 && state.index === state.order.length - 1;
}

export function createGame(key: string, deck: QuizDeck, lives: number, difficulty: QuizDifficulty = defaultDifficulty): QuizGameState {
  return {
    version: 1, key, order: deck.questions.map((question) => question.id), reserveUsed: 0, index: 0,
    lives, maxLives: lives, basePoints: basePointsByDifficulty[difficulty], score: 0, streak: 0, bestStreak: 0, rewardsEarned: 0,
    powerUps: { ...startingPowerUps }, shield: false, hidden: [], flipped: false,
    phase: deck.questions.length ? "question" : "finished", feedback: null, answers: [],
  };
}

/** Combo multiplier after this many correct answers in a row. */
export function multiplier(streak: number) {
  return streak >= 6 ? 3 : streak >= 3 ? 2 : 1;
}
/** Quick answers earn a bonus; slow ones never lose points. */
function speedBonus(elapsedMs: number | null) {
  if (elapsedMs === null) return 0;
  return elapsedMs <= 5000 ? 50 : elapsedMs <= 10000 ? 25 : 0;
}

export function quizReducer(state: QuizGameState, action: QuizAction, deck: QuizDeck): QuizGameState {
  if (action.type === "restore") return action.state;
  const question = currentQuestion(state, deck);
  switch (action.type) {
    case "flip":
      return state.phase === "question" ? { ...state, flipped: true } : state;
    case "answer": {
      if (state.phase !== "question" || !question) return state;
      const answers = [...state.answers, { questionId: question.id, correct: action.correct }];
      if (action.correct || action.cleared) {
        const streak = state.streak + 1;
        const points = Math.round((state.basePoints ?? 100) * multiplier(streak) * (isBossRound(state) ? 2 : 1)) + speedBonus(action.elapsedMs);
        const earned = streak % rewardEvery === 0;
        const reward: Reward | null = !earned ? null
          : state.lives < state.maxLives ? "life" : rewardCycle[state.rewardsEarned % rewardCycle.length];
        return {
          ...state, answers, streak, bestStreak: Math.max(state.bestStreak, streak), score: state.score + points,
          lives: reward === "life" ? state.lives + 1 : state.lives,
          powerUps: reward && reward !== "life" ? { ...state.powerUps, [reward]: state.powerUps[reward] + 1 } : state.powerUps,
          rewardsEarned: state.rewardsEarned + (earned ? 1 : 0),
          phase: "feedback", flipped: true,
          feedback: { choice: action.choice, correct: true, points, shieldUsed: false, reward },
        };
      }
      const shieldUsed = state.shield;
      return {
        ...state, answers, streak: 0, shield: false, lives: shieldUsed ? state.lives : Math.max(0, state.lives - 1),
        phase: "feedback", flipped: true,
        feedback: { choice: action.choice, correct: false, points: 0, shieldUsed, reward: null },
      };
    }
    case "skip-speaking": {
      if (state.phase !== "question" || question?.kind !== "speak") return state;
      return {
        ...state,
        answers: [...state.answers, { questionId: question.id, correct: false, skipped: true }],
        phase: "feedback",
        flipped: true,
        feedback: { choice: null, correct: false, skipped: true, points: 0, shieldUsed: false, reward: null },
      };
    }
    case "miss": {
      // One wrong link on a Pair Lanterns board costs a lantern, or the shield, right away.
      if (state.phase !== "question" || question?.kind !== "match") return state;
      const lives = state.shield ? state.lives : Math.max(0, state.lives - 1);
      const missedWordIds = [...new Set([...(state.missedWordIds ?? []), ...action.wordIds])];
      const next = { ...state, streak: 0, shield: false, lives, missedWordIds };
      return lives > 0 ? next : {
        ...next, answers: [...state.answers, { questionId: question.id, correct: false }], phase: "feedback", flipped: true,
        feedback: { choice: null, correct: false, points: 0, shieldUsed: false, reward: null },
      };
    }
    case "next": {
      if (state.phase !== "feedback") return state;
      const finished = state.lives === 0 || state.index + 1 >= state.order.length;
      return finished
        ? { ...state, phase: "finished" }
        : { ...state, index: state.index + 1, phase: "question", feedback: null, hidden: [], flipped: false };
    }
    case "split":
      if (state.phase !== "question" || state.powerUps.split < 1 || state.hidden.length || !question || !canSplit(question)) return state;
      return { ...state, hidden: action.hidden, powerUps: { ...state.powerUps, split: state.powerUps.split - 1 } };
    case "shield":
      if (state.phase !== "question" || state.powerUps.shield < 1 || state.shield) return state;
      return { ...state, shield: true, powerUps: { ...state.powerUps, shield: state.powerUps.shield - 1 } };
    case "skip": {
      const replacement = deck.reserve[state.reserveUsed];
      if (state.phase !== "question" || state.powerUps.skip < 1 || !replacement) return state;
      const order = [...state.order];
      order[state.index] = replacement.id;
      return { ...state, order, reserveUsed: state.reserveUsed + 1, hidden: [], flipped: false,
        powerUps: { ...state.powerUps, skip: state.powerUps.skip - 1 } };
    }
  }
}

export function currentQuestion(state: QuizGameState, deck: QuizDeck): QuizQuestion | undefined {
  const id = state.order[state.index];
  return deck.questions.find((question) => question.id === id) ?? deck.reserve.find((question) => question.id === id);
}

/** Whether 50/50 has anything to remove: wrong options, or Scramble's extra tiles. */
export function canSplit(question: QuizQuestion) {
  if (question.kind === "flash" || question.kind === "match" || question.kind === "speak") return false;
  return question.kind !== "scramble" || question.tiles.some((tile) => tile.decoy);
}

/** Two wrong options for Split to remove, never the answer. On Scramble it
 * removes the extra tiles that are not part of the sentence. */
export function splitChoices(question: QuizQuestion, random: () => number = Math.random) {
  if (!canSplit(question)) return [];
  if (question.kind === "scramble") return question.tiles.flatMap((tile, index) => (tile.decoy ? [index] : [])).slice(0, 2);
  if (question.kind === "flash" || question.kind === "match" || question.kind === "speak") return [];
  const count = question.kind === "fill" ? question.options.length : question.choices.length;
  const wrong = Array.from({ length: count }, (_, index) => index).filter((index) => index !== question.answer);
  for (let index = wrong.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [wrong[index], wrong[swap]] = [wrong[swap], wrong[index]];
  }
  return wrong.slice(0, 2).sort((a, b) => a - b);
}

/** Whether the speed bonus clock applies; boards and sentence puzzles take as long as they take. */
export const isTimed = (question: QuizQuestion) => question.kind === "choice" || question.kind === "fill";

export function questionWords(question: QuizQuestion): QuizWord[] {
  if (question.kind === "choice" || question.kind === "scramble") return question.words;
  if (question.kind === "match") return question.hanzi;
  return [question.word];
}
/** Words to revisit: everything in a missed question, plus each word linked
 * wrongly on a board (a board missed word by word is not missed as a whole). */
export function missedWords(state: Pick<QuizGameState, "answers" | "missedWordIds">, deck: QuizDeck): QuizWord[] {
  const all = [...deck.questions, ...deck.reserve];
  const known = new Map(all.flatMap(questionWords).map((word) => [word.id, word]));
  const words = [
    ...state.answers.filter((answer) => !answer.correct && !answer.skipped).flatMap((answer) => {
      const question = all.find((item) => item.id === answer.questionId);
      return question && question.kind !== "match" ? questionWords(question) : [];
    }),
    ...(state.missedWordIds ?? []).flatMap((id) => known.get(id) ?? []),
  ];
  const seen = new Set<string>();
  return words.filter((word) => !seen.has(word.id) && Boolean(seen.add(word.id)));
}

/** A saved run is resumable only when it still fits this deck. */
export function isResumable(saved: QuizGameState | undefined | null, key: string, deck: QuizDeck): saved is QuizGameState {
  if (!saved || saved.version !== 1 || saved.key !== key || saved.phase === "finished") return false;
  const ids = new Set([...deck.questions, ...deck.reserve].map((question) => question.id));
  return saved.order.length === deck.questions.length && saved.order.every((id) => ids.has(id))
    && saved.index >= 0 && saved.index < saved.order.length
    && (saved.lives > 0 || (saved.lives === 0 && saved.phase === "feedback" && saved.feedback?.correct === false));
}

export function summarize(state: QuizGameState) {
  const correct = state.answers.filter((answer) => answer.correct).length;
  return {
    correct, answered: state.answers.length,
    accuracy: state.answers.length ? Math.round((correct / state.answers.length) * 100) : 0,
    outcome: state.lives === 0 ? "out" as const : "cleared" as const,
  };
}

/** The history record for a finished run. */
export function quizResult(config: QuizConfig, state: QuizGameState, deck: QuizDeck, finishedAt = new Date()): QuizResult {
  const summary = summarize(state);
  return {
    id: `${finishedAt.getTime().toString(36)}-${config.seed}`,
    mode: config.mode,
    difficulty: config.difficulty,
    chapters: config.chapters,
    length: state.order.length,
    lives: config.lives,
    score: state.score,
    correct: summary.correct,
    answered: summary.answered,
    bestStreak: state.bestStreak,
    outcome: summary.outcome,
    missedWordIds: missedWords(state, deck).map((word) => word.id).slice(0, 100),
    finishedAt: finishedAt.toISOString(),
  };
}
