import { normalizePinyinAnswer } from "@/lib/exercises/scoring";
import type { RegionItem } from "./items";
import { BOSS_PASS_MARK, HANDWRITING_UNITS, UNITS_PER_POINT } from "./rules";

/** A handwriting attempt as the writing checker reports it. */
export type HandwritingResponse = {
  /** `totalMistakes` of the writing attempt. Hints are counted separately by the writing page and, as there, do not add mistakes. */
  mistakes: number;
  /** False when the learner left the character unfinished. */
  completed: boolean;
};

/** What the learner gave for one item. The shape follows the item type:
 * choices, fill-blank and typed pinyin take a string; tone listening a tone
 * (1-5); match pairs a map from word id to the word id picked as its partner;
 * scramble the tiles in order; handwriting a `HandwritingResponse`. */
export type ItemResponse = string | number | readonly string[] | Readonly<Record<string, string>> | HandwritingResponse | null | undefined;

export type ItemResult = {
  itemId: string;
  correct: boolean;
  /** Points earned, in tenths of a point. */
  earnedUnits: number;
  /** Points possible, in tenths of a point. */
  maxUnits: number;
};

/** G8: points for a handwritten character by stroke mistakes, in tenths of a point. */
export function handwritingUnits(mistakes: number): number {
  if (!Number.isFinite(mistakes) || mistakes < 0) return 0;
  return HANDWRITING_UNITS[String(Math.floor(mistakes))] ?? 0;
}

/** G8 as a multiplier: 0 → 1.0, 1 → 0.8, 2 → 0.7, 3 → 0.6, 4 or more → 0. */
export const handwritingMultiplier = (mistakes: number) => handwritingUnits(mistakes) / UNITS_PER_POINT;

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((value, index) => value === b[index]);
const isHandwriting = (value: unknown): value is HandwritingResponse =>
  typeof value === "object" && value !== null && !Array.isArray(value)
  && typeof (value as HandwritingResponse).mistakes === "number" && typeof (value as HandwritingResponse).completed === "boolean";

/** Scores one item. Every item is worth one point (ten units) except handwriting,
 * which is one point scaled by G8. A match-pairs set is one point, earned only
 * when every pair is right. A missing or malformed response earns nothing. */
export function scoreItem(item: RegionItem, response: ItemResponse): ItemResult {
  const maxUnits = UNITS_PER_POINT;
  const done = (earnedUnits: number): ItemResult => ({ itemId: item.id, correct: earnedUnits === maxUnits, earnedUnits, maxUnits });
  const right = (ok: boolean) => done(ok ? maxUnits : 0);
  switch (item.type) {
    case "listen-choose":
    case "meaning-choice":
    case "reverse-choice":
    case "fill-blank":
      return right(typeof response === "string" && response === item.answer);
    case "tone-listen":
      return right(typeof response === "number" && response === item.answerTone);
    case "pinyin-choice":
    case "typed-pinyin":
      return right(typeof response === "string" && response.trim() !== ""
        && normalizePinyinAnswer(response, "strict") === normalizePinyinAnswer(item.answer, "strict"));
    case "scramble":
      return right(Array.isArray(response) && sameList(response as readonly string[], item.answer));
    case "match-pairs": {
      const map = response as Readonly<Record<string, string>> | null | undefined;
      return right(typeof map === "object" && map !== null && !Array.isArray(map)
        && item.wordIds.every((id) => map[id] === id) && Object.keys(map).length === item.wordIds.length);
    }
    case "handwriting":
      return isHandwriting(response) && response.completed ? done(handwritingUnits(response.mistakes)) : done(0);
  }
}

export type PaperScore = {
  earnedUnits: number;
  maxUnits: number;
  /** G9: round(100 × earned / possible), half up, in whole percent. */
  percent: number;
};

/** G9. Sums in tenths of a point so the percentage is an exact integer ratio. */
export function scorePaper(results: readonly Pick<ItemResult, "earnedUnits" | "maxUnits">[]): PaperScore {
  const earnedUnits = results.reduce((total, result) => total + result.earnedUnits, 0);
  const maxUnits = results.reduce((total, result) => total + result.maxUnits, 0);
  return { earnedUnits, maxUnits, percent: percentOf(earnedUnits, maxUnits) };
}

/** Half-up integer percentage of `earned / possible`; 0 for an empty paper. */
export function percentOf(earned: number, possible: number): number {
  if (possible <= 0) return 0;
  return Math.floor((200 * earned + possible) / (2 * possible));
}

/** G5: the boss is cleared at 75% or more (on the rounded score the learner sees). */
export const passesBoss = (percent: number) => percent >= BOSS_PASS_MARK;
