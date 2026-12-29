import { readdirSync, readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { draftAttempt, hasResponse, maxAnswerLength, readSavedScore, savedResponses, scoredAttempt } from "@/lib/exercises/attempts";
import { listeningChoices } from "@/lib/exercises/listening";
import { missedAnswerTexts } from "@/lib/exercises/misses";
import { calculateScore, normalizeAnswer, normalizePinyinAnswer, scoreExercise, tableResponseKey, type ExerciseResponseMap } from "@/lib/exercises/scoring";
import { readExercise, type ExerciseDefinition } from "@/lib/exercises/types";
import { seededRandom } from "@/lib/random";

const exercises: ExerciseDefinition[] = [];
const collect = (value: unknown) => {
  if (!value || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  if (record.exercise_type && record.id) exercises.push(readExercise(record as never));
  Object.values(record).forEach(collect);
};
for (const file of readdirSync("books/dc2-ec1/lessons")) collect(JSON.parse(readFileSync(`books/dc2-ec1/lessons/${file}`, "utf8")));
const graded = exercises.filter((definition) => scoreExercise(definition, {}));

/** The textbook's own answer to every prompt. */
function answers(definition: ExerciseDefinition): ExerciseResponseMap {
  const mode = definition.scoring?.mode;
  return Object.fromEntries([
    ...definition.items.map((item) => [item.id, mode === "multi_blank" ? item.blanks.map(([first]) => first) : mode === "ordering" ? item.answerOrders[0] : item.answers[0]] as const),
    ...definition.rows.flatMap((row) => Object.entries(row.answers).map(([column, accepted]) => [tableResponseKey(row.index, column), accepted[0]] as const)),
  ].filter(([, value]) => value !== undefined));
}

describe("every graded exercise in the textbook", () => {
  it("gives full marks for the book's answers and none for a blank page", () => {
    expect(graded.length).toBeGreaterThan(15);
    for (const definition of graded) {
      expect([definition.id, scoreExercise(definition, answers(definition))?.score]).toEqual([definition.id, 100]);
      expect([definition.id, scoreExercise(definition, {})?.earnedPoints]).toEqual([definition.id, 0]);
    }
  });

  it("gives every exercise and every prompt an id of its own", () => {
    const ids = exercises.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { items } of exercises) expect(new Set(items.map(({ id }) => id)).size).toBe(items.length);
  });

  it("never takes points away for one more right answer, and shows 100 only for all of them", async () => {
    await fc.assert(fc.property(fc.constantFrom(...graded), fc.array(fc.boolean(), { minLength: 60, maxLength: 60 }), (definition, coins) => {
      const full = answers(definition);
      const given: ExerciseResponseMap = {};
      let earned = 0;
      for (const [index, [id, value]] of Object.entries(full).entries()) {
        if (!coins[index % coins.length]) continue;
        given[id] = value;
        const score = scoreExercise(definition, given)!;
        expect(score.earnedPoints).toBeGreaterThanOrEqual(earned);
        expect(score.score === 100).toBe(score.earnedPoints === score.maxPoints);
        expect(score.results.every((result) => result.correct === (result.earned === result.max))).toBe(true);
        if (score.earnedPoints === score.maxPoints) expect(missedAnswerTexts(definition, score)).toEqual([]);
        earned = score.earnedPoints;
      }
    }));
  });
});

describe("answers", () => {
  it("scores between 0 and 100, and only the ends are exact, for every mark out of 300", () => {
    for (let max = 1; max <= 300; max++) {
      for (let earned = 0; earned <= max; earned++) {
        const score = calculateScore(earned, max);
        if (score < 0 || score > 100 || (score === 100) !== (earned === max) || (earned > 0 && score < calculateScore(earned - 1, max)))
          throw new Error(`${earned}/${max} scored ${score}`);
      }
    }
  });

  it("forgives spacing, case and closing punctuation, never a different letter", async () => {
    const word = fc.string({ unit: fc.constantFrom("你", "好", "a", "b", "1"), minLength: 1, maxLength: 8 });
    await fc.assert(fc.property(word, word, fc.constantFrom("", "。", "！", "?", "...", " . "), (a, b, end) => {
      expect(normalizeAnswer(`  ${a.toUpperCase()}${end} `)).toBe(normalizeAnswer(a));
      expect(normalizeAnswer(a) === normalizeAnswer(b)).toBe(a === b);
    }));
  });

  it("keeps ü apart from u however it is typed", async () => {
    await fc.assert(fc.property(fc.constantFrom("n", "l"), fc.integer({ min: 0, max: 5 }), (initial, tone) => {
      const forms = ["ü", "v", "u\u0308", "Ü"].map((vowel) => normalizePinyinAnswer(`${initial}${vowel}${tone}`, "strict"));
      expect(new Set(forms).size).toBe(1);
      expect(normalizePinyinAnswer(`${initial}u${tone}`, "strict")).not.toBe(forms[0]);
    }));
  });
});

describe("saved attempts", () => {
  const identity = { id: "a", createdAt: "2026-01-01T00:00:00.000Z" };
  const responses = fc.dictionary(fc.string({ minLength: 1 }).filter((id) => id !== "__proto__"), fc.oneof(fc.string(), fc.array(fc.string())));

  it("reads back the answers it stored", async () => {
    await fc.assert(fc.property(responses, (given) => {
      const draft = draftAttempt("e", identity, given);
      expect(savedResponses(draft)).toEqual({ ...given });
      expect(draft.answer.length).toBeLessThanOrEqual(maxAnswerLength);
      expect(hasResponse(given)).toBe(draft.answer.length > 0);
      expect(readSavedScore(draft, "r1")).toBeNull();
    }));
  });

  it("keeps an old score but not its ticks once the textbook changes", async () => {
    await fc.assert(fc.property(fc.constantFrom(...graded), fc.boolean(), (definition, changed) => {
      const score = scoreExercise(definition, answers(definition))!;
      const saved = readSavedScore(scoredAttempt(definition.id, identity, {}, score, "r1"), changed ? "r2" : "r1")!;
      expect(saved).toEqual({ stale: changed, score: { ...score, results: changed ? [] : score.results } });
    }));
  });
});

describe("listening choices", () => {
  it("offers 3 or 4 different tiles with one right answer, or nothing", async () => {
    const tile = fc.record({ label: fc.constantFrom("mā", "má", "mǎ", "mà", "ma", "bā") });
    await fc.assert(fc.property(tile, fc.array(tile, { maxLength: 12 }), fc.string(), (target, pool, seed) => {
      const choices = listeningChoices(target, pool, seededRandom(seed));
      const distinct = new Set([target, ...pool].map(({ label }) => label)).size;
      expect(choices === null).toBe(distinct < 3);
      if (!choices) return;
      const labels = choices.options.map(({ label }) => label);
      expect(labels.length).toBe(Math.min(4, distinct));
      expect(new Set(labels).size).toBe(labels.length);
      expect(choices.options.find(({ id }) => id === choices.answerId)?.label).toBe(target.label);
    }));
  });
});
