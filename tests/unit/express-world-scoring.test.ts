import { describe, expect, it } from "vitest";
import region from "@/content/express/hsk-1/r01.json";
import type { RegionContent, RegionItem } from "@/lib/express/world/items";
import { isListeningItem } from "@/lib/express/world/items";
import { assessmentPaper, bossPaper, contentRevision, resolvePaper } from "@/lib/express/world/papers";
import { BOSS_PAPER_SIZE, ASSESSMENT_PAPER_SIZE, BOSS_PASS_MARK } from "@/lib/express/world/rules";
import { handwritingMultiplier, handwritingUnits, passesBoss, percentOf, scoreItem, scorePaper } from "@/lib/express/world/scoring";

const content = region as unknown as RegionContent;
const pick = (type: RegionItem["type"]) => content.pool.find((item) => item.type === type)!;
const of = <T extends RegionItem["type"]>(type: T) => pick(type) as Extract<RegionItem, { type: T }>;

describe("handwriting mapping (G8)", () => {
  it("maps stroke mistakes to points", () => {
    expect([0, 1, 2, 3, 4, 9].map(handwritingUnits)).toEqual([10, 8, 7, 6, 0, 0]);
    expect([0, 1, 2, 3, 4].map(handwritingMultiplier)).toEqual([1, 0.8, 0.7, 0.6, 0]);
    expect(handwritingUnits(-1)).toBe(0);
    expect(handwritingUnits(Number.NaN)).toBe(0);
  });
  it("scores a handwriting item from the checker's result", () => {
    const item = of("handwriting");
    expect(scoreItem(item, { mistakes: 2, completed: true })).toMatchObject({ earnedUnits: 7, maxUnits: 10, correct: false });
    expect(scoreItem(item, { mistakes: 0, completed: true })).toMatchObject({ earnedUnits: 10, correct: true });
    expect(scoreItem(item, { mistakes: 0, completed: false }).earnedUnits).toBe(0);
    expect(scoreItem(item, "nope").earnedUnits).toBe(0);
  });
});

describe("item scoring (G6, G9)", () => {
  it("scores choice, tone, scramble and typed items one point each", () => {
    const fill = of("fill-blank");
    expect(scoreItem(fill, fill.answer).earnedUnits).toBe(10);
    expect(scoreItem(fill, fill.options.find((option) => option !== fill.answer)!).earnedUnits).toBe(0);
    expect(scoreItem(fill, undefined).earnedUnits).toBe(0);
    const tone = of("tone-listen");
    expect(scoreItem(tone, tone.answerTone).correct).toBe(true);
    expect(scoreItem(tone, tone.answerTone === 1 ? 2 : 1).correct).toBe(false);
    const scramble = of("scramble");
    expect(scoreItem(scramble, scramble.answer).correct).toBe(true);
    expect(scoreItem(scramble, [...scramble.answer].reverse()).correct).toBe(false);
    const typed = of("typed-pinyin");
    expect(scoreItem(typed, typed.answer).correct).toBe(true);
    expect(scoreItem(typed, "ni3 hao3").correct || scoreItem(typed, typed.answer.toUpperCase()).correct).toBe(true);
    expect(scoreItem(typed, "").correct).toBe(false);
  });
  it("accepts tone numbers, spacing and case in typed pinyin", () => {
    const item = { id: "x", origin: "authored", type: "typed-pinyin", levels: [1], hanzi: "你好", answer: "nǐ hǎo" } as RegionItem;
    for (const good of ["nǐ hǎo", "nǐhǎo", "ni3 hao3", "NI3HAO3"]) expect(scoreItem(item, good).correct).toBe(true);
    for (const bad of ["ni hao", "ni2 hao3", "nǐ hǎ"]) expect(scoreItem(item, bad).correct).toBe(false);
  });
  it("scores a match-pairs set as one point, all pairs or nothing", () => {
    const item = of("match-pairs");
    const all = Object.fromEntries(item.wordIds.map((id) => [id, id]));
    expect(scoreItem(item, all).correct).toBe(true);
    expect(scoreItem(item, { ...all, [item.wordIds[0]]: item.wordIds[1] }).earnedUnits).toBe(0);
    expect(scoreItem(item, {}).earnedUnits).toBe(0);
  });
});

describe("paper score and pass mark (G5, G9)", () => {
  const tenths = (earned: number[]) => earned.map((earnedUnits) => ({ earnedUnits, maxUnits: 10 }));
  it("is a half-up whole percentage", () => {
    expect(percentOf(0, 0)).toBe(0);
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(2, 3)).toBe(67);
    expect(percentOf(149, 200)).toBe(75); // 74.5 rounds up
    expect(percentOf(148, 200)).toBe(74);
  });
  it("passes exactly at 75 and fails below", () => {
    expect(BOSS_PASS_MARK).toBe(75);
    // 12 items, 9 right = 75.0
    expect(scorePaper(tenths([10, 10, 10, 10, 10, 10, 10, 10, 10, 0, 0, 0])).percent).toBe(75);
    expect(passesBoss(75)).toBe(true);
    // 8 right = 66.7
    expect(passesBoss(scorePaper(tenths([10, 10, 10, 10, 10, 10, 10, 10, 0, 0, 0, 0])).percent)).toBe(false);
    // Handwriting fractions sum exactly: 0.7 + 0.7 + 0.6 + 7 points + 2 misses = 9 of 12, which is 75 and not 74.999.
    const mixed = scorePaper(tenths([7, 7, 6, 10, 10, 10, 10, 10, 10, 10, 0, 0]));
    expect(mixed).toMatchObject({ earnedUnits: 90, maxUnits: 120, percent: 75 });
    expect(passesBoss(mixed.percent)).toBe(true);
    expect(percentOf(90, 120)).toBe(75);
    expect(passesBoss(percentOf(89, 120))).toBe(false);
    expect(passesBoss(percentOf(895, 1200))).toBe(true); // 74.58 shows as 75
  });
});

describe("seeded papers", () => {
  it("builds the same boss paper for the same seed and a new one for a retry", () => {
    const first = bossPaper(content, "attempt-1");
    expect(bossPaper(content, "attempt-1")).toEqual(first);
    expect(bossPaper(content, "attempt-2").itemIds).not.toEqual(first.itemIds);
    expect(first.itemIds).toHaveLength(BOSS_PAPER_SIZE);
    expect(first.nodeId).toBe("hsk-1-r01-boss");
  });
  it("always satisfies the boss rules, whatever the seed", () => {
    const byId = new Map(content.pool.map((item) => [item.id, item]));
    for (let seed = 0; seed < 200; seed++) {
      const paper = bossPaper(content, String(seed));
      const items = paper.itemIds.map((id) => byId.get(id)!);
      expect(new Set(paper.itemIds).size).toBe(BOSS_PAPER_SIZE);
      expect(items.filter((item) => item.type === "handwriting").length).toBeGreaterThanOrEqual(1);
      expect(items.filter(isListeningItem).length).toBeGreaterThanOrEqual(2);
      // The paper draws from the whole region: at least four of the five levels.
      expect(new Set(items.flatMap((item) => item.levels)).size).toBeGreaterThanOrEqual(4);
    }
  });
  it("draws an assessment from the three preceding levels only", () => {
    const byId = new Map(content.pool.map((item) => [item.id, item]));
    const paper = assessmentPaper(content, 3, "a");
    expect(paper.nodeId).toBe("hsk-1-r01-a1");
    expect(paper.itemIds).toHaveLength(ASSESSMENT_PAPER_SIZE);
    for (const id of paper.itemIds) expect(byId.get(id)!.levels.some((level) => level <= 3)).toBe(true);
    expect(assessmentPaper(content, 3, "a")).toEqual(paper);
  });
  it("resolves a stored paper only against the pool it was drawn from", () => {
    const paper = bossPaper(content, "keep");
    expect(resolvePaper(content, paper)?.map((item) => item.id)).toEqual(paper.itemIds);
    const edited = { ...content, pool: content.pool.map((item, index) => (index === 0 ? { ...item, levels: [2] } : item)) } as RegionContent;
    expect(contentRevision(edited)).not.toBe(paper.contentRevision);
    expect(resolvePaper(edited, paper)).toBeNull();
  });
  it("rejects a pool too small for the paper", () => {
    expect(() => bossPaper({ ...content, pool: content.pool.slice(0, 5) } as RegionContent, "x")).toThrow(/needed/u);
  });
});
