import { describe, expect, it } from "vitest";
import { bossHealth, outcomeOf, revealSteps } from "@/lib/express/world/reveal";

const r = (earnedUnits: number, maxUnits = 10, itemId = "i") => ({ itemId, correct: earnedUnits >= maxUnits, earnedUnits, maxUnits });

describe("reveal", () => {
  it("classifies by units: full is a hit, zero a miss, anything between partial", () => {
    expect(outcomeOf(r(10))).toBe("hit");
    expect(outcomeOf(r(8))).toBe("partial");
    expect(outcomeOf(r(6))).toBe("partial");
    expect(outcomeOf(r(0))).toBe("miss");
  });

  it("empties the boss's health exactly at the pass mark and never below it", () => {
    expect(bossHealth(0, 100, 75)).toBe(1);
    expect(bossHealth(75, 100, 75)).toBe(0);
    expect(bossHealth(100, 100, 75)).toBe(0);
    expect(bossHealth(50, 100, 75)).toBeCloseTo(1 / 3, 5);
    expect(bossHealth(74, 100, 75)).toBeGreaterThan(0);
    expect(bossHealth(5, 0, 75)).toBe(1);
  });

  it("plays one step per answer with a running percent and a falling health", () => {
    const results = [r(10, 10, "a"), r(0, 10, "b"), r(8, 10, "c"), r(10, 10, "d")];
    const steps = revealSteps(results, 75);
    expect(steps.map((step) => step.outcome)).toEqual(["hit", "miss", "partial", "hit"]);
    expect(steps.map((step) => step.itemId)).toEqual(["a", "b", "c", "d"]);
    expect(steps.map((step) => step.percent)).toEqual([25, 25, 45, 70]);
    const health = steps.map((step) => step.health);
    expect([...health].sort((x, y) => y - x)).toEqual(health);
    expect(health.at(-1)).toBeGreaterThan(0);
    expect(revealSteps([r(10), r(10), r(10), r(0)], 75).at(-1)?.health).toBe(0);
    expect(revealSteps([], 75)).toEqual([]);
  });
});
