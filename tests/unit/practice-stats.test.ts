import { describe, expect, it } from "vitest";
import { attemptXp, dailyGoal, summarizePractice } from "@/lib/writing/practice-stats";

let counter = 0;
const done = (iso: string, mistakes = 0, strokes = 7, character = `字${counter++}`) => ({
  character,
  completed: true,
  completedAt: iso,
  totalStrokes: strokes,
  totalMistakes: mistakes,
});
const now = new Date(2026, 10, 3, 15, 0);

describe("writing practice stats", () => {
  it("awards a clean bonus", () => {
    expect(attemptXp({ totalStrokes: 7, totalMistakes: 0 })).toBe(27);
    expect(attemptXp({ totalStrokes: 7, totalMistakes: 2 })).toBe(17);
  });

  it("counts only finished attempts toward xp, level and today", () => {
    const summary = summarizePractice(
      [done(new Date(2026, 10, 3, 9).toISOString()), { ...done(new Date(2026, 10, 3, 10).toISOString()), completed: false }],
      now,
    );
    expect(summary).toMatchObject({ xp: 27, level: 1, levelXp: 27, today: 1, goalMet: false });
  });

  it("rolls into the next level every 100 xp", () => {
    const attempts = Array.from({ length: 4 }, () => done(new Date(2026, 10, 3, 9).toISOString()));
    expect(summarizePractice(attempts, now)).toMatchObject({ xp: 108, level: 2, levelXp: 8 });
  });

  it("counts a repeated character once per day, keeping the best attempt", () => {
    const day = new Date(2026, 10, 3, 9).toISOString();
    const summary = summarizePractice([done(day, 3, 7, "你"), done(day, 0, 7, "你"), done(day, 1, 7, "你")], now);
    expect(summary).toMatchObject({ today: 1, xp: 27 });
  });

  it("meets the daily goal", () => {
    const attempts = Array.from({ length: dailyGoal }, () => done(new Date(2026, 10, 3, 9).toISOString()));
    expect(summarizePractice(attempts, now).goalMet).toBe(true);
  });

  it("counts consecutive days and keeps a streak through an unpracticed today", () => {
    const attempts = [done(new Date(2026, 10, 2, 9).toISOString()), done(new Date(2026, 10, 1, 9).toISOString())];
    expect(summarizePractice(attempts, now).streak).toBe(2);
    expect(summarizePractice([...attempts, done(new Date(2026, 10, 3, 8).toISOString())], now).streak).toBe(3);
  });

  it("breaks the streak after a missed day", () => {
    expect(summarizePractice([done(new Date(2026, 9, 30, 9).toISOString())], now).streak).toBe(0);
  });
});
