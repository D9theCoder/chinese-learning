import * as fc from "fast-check";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { buildDeck, type QuizSource } from "@/lib/quiz/deck";
import {
  canSplit, createGame, currentQuestion, isResumable, missedWords, powerUps, questionWords, quizReducer, splitChoices, summarize,
  type QuizAction, type QuizGameState,
} from "@/lib/quiz/game";
import { quizDifficulties, quizModes, type QuizDeck } from "@/lib/quiz/types";
import { getQuizSource } from "@/lib/quiz/source.server";
import { seededRandom, shuffle } from "@/lib/random";

vi.mock("server-only", () => ({}));

let source: QuizSource;
const decks: { deck: QuizDeck; difficulty: (typeof quizDifficulties)[number] }[] = [];
const everyChapter = Array.from({ length: 15 }, (_, index) => index + 1);
beforeAll(async () => {
  source = await getQuizSource("en");
  for (const mode of quizModes)
    for (const difficulty of quizDifficulties)
      for (const chapters of [[1], [4], [9], [15], [2, 3], everyChapter])
        for (const seed of ["a", "b", "c", "d", "e", "f"])
          decks.push({ difficulty, deck: buildDeck({ mode, difficulty, chapters, length: 20, lives: 3, seed }, source) });
}, 60_000);
const questions = () => decks.flatMap(({ deck }) => [...deck.questions, ...deck.reserve]);

describe("shuffle", () => {
  it("keeps every element and repeats for the same seed", async () => {
    await fc.assert(fc.property(fc.array(fc.integer()), fc.string(), (values, seed) => {
      const once = shuffle(values, seededRandom(seed));
      expect(once).toEqual(shuffle(values, seededRandom(seed)));
      expect([...once].sort()).toEqual([...values].sort());
    }));
  });
});

describe("quiz decks from the textbook", () => {
  it("never repeats a question, and never comes up empty", () => {
    for (const { deck } of decks) {
      const ids = [...deck.questions, ...deck.reserve].map(({ id }) => id);
      expect(ids.length).toBeGreaterThan(0);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("offers each choice once, with a real answer that Split keeps", () => {
    for (const question of questions()) {
      if (question.kind !== "choice" && question.kind !== "fill") continue;
      const options = question.kind === "choice" ? question.choices : question.options;
      expect(new Set(options).size).toBe(options.length);
      expect(options[question.answer]).toBeTruthy();
      const removed = splitChoices(question);
      expect(removed).not.toContain(question.answer);
      expect(new Set(removed).size).toBe(removed.length);
    }
  });

  it("never deals a sentence puzzle already in order", () => {
    const solved = questions().flatMap((question) =>
      question.kind === "scramble" && question.tiles.filter(({ decoy }) => !decoy).map(({ text }) => text).join("") === question.answer ? [question.id] : []);
    expect(solved).toEqual([]);
  });

  it("deals a sentence puzzle that its own tiles can solve", () => {
    for (const question of questions()) {
      if (question.kind !== "scramble") continue;
      const real = question.tiles.filter(({ decoy }) => !decoy).flatMap(({ text }) => [...text]).sort().join("");
      expect(real).toBe([...question.answer].sort().join(""));
      const texts = question.tiles.filter(({ decoy }) => decoy).map(({ text }) => text);
      expect(texts.filter((text) => question.tiles.some((tile) => !tile.decoy && tile.text === text))).toEqual([]);
    }
  });

  it("never deals a pair board that is already matched, or two equal meanings", () => {
    for (const question of questions()) {
      if (question.kind !== "match") continue;
      expect(question.hanzi.every((word, index) => word.id === question.meanings[index].id)).toBe(false);
      expect(new Set(question.meanings.map(({ meaning }) => meaning)).size).toBe(question.meanings.length);
    }
  });
});

describe("quiz run", () => {
  const action: fc.Arbitrary<QuizAction> = fc.oneof(
    { weight: 5, arbitrary: fc.record({ type: fc.constant("answer" as const), choice: fc.constant(null), correct: fc.boolean(), elapsedMs: fc.option(fc.nat(20_000)), cleared: fc.boolean() }) },
    { weight: 5, arbitrary: fc.constant({ type: "next" as const }) },
    fc.record({ type: fc.constant("miss" as const), wordIds: fc.array(fc.constantFrom("w1", "w2", "w3"), { maxLength: 2 }) }),
    fc.constantFrom<QuizAction>({ type: "flip" }, { type: "split", hidden: [0] }, { type: "shield" }, { type: "skip" }),
  );

  it("keeps its counters in range and stays resumable through any sequence of actions", async () => {
    await fc.assert(fc.property(fc.nat(), fc.integer({ min: 1, max: 5 }), fc.array(action, { maxLength: 120 }), (pick, lives, actions) => {
      const { deck, difficulty } = decks[pick % decks.length];
      let state: QuizGameState = createGame("key", deck, lives, difficulty);
      for (const step of actions) {
        const before = state;
        state = quizReducer(state, step, deck);
        expect(state.lives).toBeGreaterThanOrEqual(0);
        expect(state.lives).toBeLessThanOrEqual(state.maxLives);
        expect(state.score).toBeGreaterThanOrEqual(before.score);
        expect(state.bestStreak).toBeGreaterThanOrEqual(state.streak);
        expect(state.index).toBeLessThan(state.order.length);
        for (const power of powerUps) expect(state.powerUps[power]).toBeGreaterThanOrEqual(0);
        // One answer per question reached: the one on screen has none until it is answered.
        expect(state.answers.length).toBe(state.index + (state.phase === "question" ? 0 : 1));
        expect(new Set(state.order).size).toBe(state.order.length);
        expect(currentQuestion(state, deck)).toBeDefined();
        if (before.phase === "finished") expect(state).toBe(before);
        expect(isResumable(JSON.parse(JSON.stringify(state)), "key", deck)).toBe(state.phase !== "finished");
        const summary = summarize(state);
        expect(summary.accuracy === 100).toBe(state.answers.length > 0 && summary.correct === state.answers.length);
        const missed = missedWords(state, deck);
        expect(new Set(missed.map(({ id }) => id)).size).toBe(missed.length);
      }
    }), { numRuns: 300 });
  });

  it("costs exactly one lantern or the shield for a wrong answer", async () => {
    await fc.assert(fc.property(fc.nat(), fc.boolean(), fc.integer({ min: 1, max: 5 }), (pick, shield, lives) => {
      const { deck } = decks[pick % decks.length];
      let state = createGame("key", deck, lives);
      if (shield) state = quizReducer(state, { type: "shield" }, deck);
      const after = quizReducer(state, { type: "answer", choice: null, correct: false, elapsedMs: null }, deck);
      expect([after.lives, after.shield, after.streak]).toEqual([shield ? lives : lives - 1, false, 0]);
      expect(missedWords(after, deck)).toEqual(currentQuestion(state, deck)!.kind === "match" ? [] : [...new Map(questionWords(currentQuestion(state, deck)!).map((word) => [word.id, word])).values()]);
    }));
  });

  it("offers Split only where something can be removed", () => {
    for (const question of questions()) expect(splitChoices(question).length > 0).toBe(canSplit(question));
  });
});
