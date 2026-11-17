import type { WorldNodeRecord } from "@/lib/storage/db.client";

/** Stars for a practice level: 1 for finishing, 2 for at most one miss, 3 for a perfect run (spec §6.1). */
export type Stars = 1 | 2 | 3;
export const MAX_STARS = 3;

/** Stars earned by one run, from how many practice answers were wrong. */
export function starsForMisses(misses: number): Stars {
  return misses <= 0 ? 3 : misses === 1 ? 2 : 1;
}

/** Wrong answers among a run's recorded practice results. */
export function missesIn(results: Readonly<Record<string, { result: { correct: boolean } }>>): number {
  return Object.values(results).filter((entry) => !entry.result.correct).length;
}

/** Stars earned by a level run: its recorded misses plus any carried over from before a resume. */
export function levelStars(results: Readonly<Record<string, { result: { correct: boolean } }>>, priorMisses = 0): Stars {
  return starsForMisses(missesIn(results) + priorMisses);
}

/** Replaying keeps the best. */
export function bestStars(previous: Stars | undefined, earned: Stars): Stars {
  return previous !== undefined && previous > earned ? previous : earned;
}

/** Stars shown for a stored level: 0 until it is done; a done level from before stars existed counts as 1. */
export function starsOf(record: Pick<WorldNodeRecord, "done" | "stars"> | undefined): 0 | Stars {
  return record?.done ? (record.stars ?? 1) : 0;
}

/** Ge-chan's mood on the result: cheer at 3, neutral at 2, worried at 1 (spec §6.1). */
export function moodForStars(stars: Stars): "cheer" | "neutral" | "worried" {
  return stars === 3 ? "cheer" : stars === 2 ? "neutral" : "worried";
}
