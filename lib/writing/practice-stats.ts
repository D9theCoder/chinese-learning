import type { WritingAttempt } from "@/lib/storage/db.client";

export const dailyGoal = 5;
export const xpPerLevel = 100;

export type PracticeSummary = {
  xp: number;
  level: number;
  /** XP earned inside the current level, 0 to xpPerLevel - 1. */
  levelXp: number;
  today: number;
  goal: number;
  goalMet: boolean;
  /** Consecutive local days with a finished character, ending today or yesterday. */
  streak: number;
};

/** XP for one finished character: a base, one per stroke, and a clean bonus. */
export function attemptXp(attempt: Pick<WritingAttempt, "totalStrokes" | "totalMistakes">) {
  return 10 + attempt.totalStrokes + (attempt.totalMistakes === 0 ? 10 : 0);
}

function dayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

type Finished = Pick<WritingAttempt, "character" | "completed" | "completedAt" | "totalStrokes" | "totalMistakes">;

/**
 * Derives goal, streak and level from saved attempts. Each character counts
 * once per local day, keeping its best (fewest-mistakes) attempt, so repeating
 * one character neither meets the goal nor farms XP.
 */
export function summarizePractice(attempts: Finished[], now = new Date(), goal: number = dailyGoal): PracticeSummary {
  const best = new Map<string, Finished>();
  for (const attempt of attempts) {
    if (!attempt.completed || !attempt.completedAt) continue;
    const key = `${dayKey(new Date(attempt.completedAt))}|${attempt.character}`;
    const held = best.get(key);
    if (!held || attempt.totalMistakes < held.totalMistakes) best.set(key, attempt);
  }
  const xp = [...best.values()].reduce((sum, attempt) => sum + attemptXp(attempt), 0);
  const perDay = new Map<string, number>();
  for (const key of best.keys()) {
    const day = key.slice(0, key.indexOf("|"));
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  const today = perDay.get(dayKey(now)) ?? 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // A day without practice yet does not break a streak that ran through yesterday.
  if (!today) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (perDay.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return {
    xp,
    level: Math.floor(xp / xpPerLevel) + 1,
    levelXp: xp % xpPerLevel,
    today,
    goal,
    goalMet: today >= goal,
    streak,
  };
}
