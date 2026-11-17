// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createLevelSession, restartLevelSession } from "@/lib/express/world/session";
import { loadLevelDraft, loadLevelDraftMisses, saveLevelDraft } from "@/lib/express/world/session-storage";
import { bestStars, levelStars, moodForStars, starsForMisses, starsOf } from "@/lib/express/world/stars";

const run = (...correct: boolean[]) => Object.fromEntries(correct.map((ok, i) => [`s${i}`, { result: { correct: ok } }]));

describe("stars", () => {
  it("gives 3 for a perfect run, 2 for one miss and 1 for more", () => {
    expect(starsForMisses(0)).toBe(3);
    expect(starsForMisses(1)).toBe(2);
    expect(starsForMisses(2)).toBe(1);
    expect(starsForMisses(9)).toBe(1);
    expect(levelStars(run(true, true, true))).toBe(3);
    expect(levelStars(run(true, false, true))).toBe(2);
    expect(levelStars(run(false, false, true))).toBe(1);
    expect(levelStars({})).toBe(3);
  });

  it("counts misses from before a resume, so a reload cannot turn a rough run into three stars", () => {
    expect(levelStars(run(true, true), 2)).toBe(1);
    expect(levelStars(run(true), 1)).toBe(2);
    expect(levelStars(run(true, false), 1)).toBe(1);
  });

  it("carries the misses through the saved draft and drops them on restart or a content change", () => {
    saveLevelDraft("hsk-1-r01-l1", 3, "rev-a", 2);
    expect(loadLevelDraft("hsk-1-r01-l1", "rev-a")).toBe(3);
    expect(loadLevelDraftMisses("hsk-1-r01-l1", "rev-a")).toBe(2);
    expect(loadLevelDraftMisses("hsk-1-r01-l1", "rev-b")).toBe(0);
    expect(loadLevelDraftMisses("hsk-1-r01-l9", "rev-a")).toBe(0);
    const region = { id: "hsk-1-r01", levels: [{ index: 1, title: "t", minutes: 4, steps: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }] }], pool: [] } as never;
    const resumed = createLevelSession({ region, planetId: "hsk-1", levelIndex: 1, initialStepIndex: 3, initialMisses: 2 });
    expect(resumed.priorMisses).toBe(2);
    expect(createLevelSession({ region, planetId: "hsk-1", levelIndex: 1, initialStepIndex: 0, initialMisses: 2 }).priorMisses).toBe(0);
    expect(restartLevelSession(resumed).priorMisses).toBe(0);
  });

  it("keeps the best on replay", () => {
    expect(bestStars(undefined, 2)).toBe(2);
    expect(bestStars(3, 1)).toBe(3);
    expect(bestStars(1, 2)).toBe(2);
  });

  it("shows 0 until done, 1 for a level finished before stars existed, else the stored stars", () => {
    expect(starsOf(undefined)).toBe(0);
    expect(starsOf({ done: false })).toBe(0);
    expect(starsOf({ done: true })).toBe(1);
    expect(starsOf({ done: true, stars: 3 })).toBe(3);
  });

  it("maps stars to Ge-chan's mood: cheer at 3, neutral at 2, worried at 1", () => {
    expect([moodForStars(3), moodForStars(2), moodForStars(1)]).toEqual(["cheer", "neutral", "worried"]);
  });
});
