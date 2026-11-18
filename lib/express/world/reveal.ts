import type { ItemResult } from "./scoring";

/** How one answer lands in the reveal: full marks hit, anything between lands a partial hit, none whiffs. */
export type RevealOutcome = "hit" | "partial" | "miss";

export type RevealStep = {
  /** Position in the paper, from 0. */
  index: number;
  itemId: string;
  outcome: RevealOutcome;
  /** Whole percent of the paper's points earned up to and including this answer. */
  percent: number;
  /** The boss's health after this answer, 1 at the start and 0 once the pass mark is reached. */
  health: number;
};

export function outcomeOf(result: Pick<ItemResult, "earnedUnits" | "maxUnits">): RevealOutcome {
  if (result.earnedUnits <= 0) return "miss";
  return result.earnedUnits >= result.maxUnits ? "hit" : "partial";
}

/**
 * The boss's health: it falls with the running score, scaled so reaching the
 * pass mark takes it to zero (that is when the boss is defeated). Below the
 * pass mark it never empties.
 */
export function bossHealth(earnedUnits: number, maxUnits: number, passMark: number): number {
  if (maxUnits <= 0 || passMark <= 0) return 1;
  const fraction = earnedUnits / maxUnits / (passMark / 100);
  return Math.max(0, Math.min(1, 1 - fraction));
}

/** The playback of a graded paper: one step per answer, in paper order. */
export function revealSteps(results: readonly ItemResult[], passMark: number): RevealStep[] {
  const maxTotal = results.reduce((sum, result) => sum + result.maxUnits, 0);
  let earned = 0;
  return results.map((result, index) => {
    earned += result.earnedUnits;
    return {
      index,
      itemId: result.itemId,
      outcome: outcomeOf(result),
      percent: maxTotal > 0 ? Math.round((100 * earned) / maxTotal) : 0,
      health: bossHealth(earned, maxTotal, passMark),
    };
  });
}
