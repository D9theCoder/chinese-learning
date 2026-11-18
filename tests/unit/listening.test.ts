import { describe, expect, it } from "vitest";
import { listeningChoices, listeningPoints, toneListeningChoices } from "@/lib/exercises/listening";

const seeded = (seed = 1) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const word = (label: string) => ({ label, lang: "zh-Hans" as const });

describe("listeningChoices", () => {
  it("offers four distinct options containing the target", () => {
    const pool = ["你好", "你好", "谢谢", "再见", "对不起", "老师"].map(word);
    const result = listeningChoices(word("你好"), pool, seeded())!;
    expect(result.options).toHaveLength(4);
    expect(new Set(result.options.map((option) => option.label)).size).toBe(4);
    expect(result.options.find((option) => option.id === result.answerId)?.label).toBe("你好");
  });
  it("is stable for the same seed and null without three distinct options", () => {
    const pool = ["谢谢", "再见", "老师"].map(word);
    expect(listeningChoices(word("你好"), pool, seeded(7))).toEqual(listeningChoices(word("你好"), pool, seeded(7)));
    expect(listeningChoices(word("你好"), [word("你好"), word("谢谢")], seeded())).toBeNull();
  });
  it("scores one point for a correct pick only", () => {
    expect([listeningPoints(true), listeningPoints(false)]).toEqual([1, 0]);
  });
});

describe("toneListeningChoices", () => {
  it("offers other tone patterns of the same length", () => {
    const result = toneListeningChoices([2, 3], seeded())!;
    expect(result.options).toHaveLength(4);
    expect(result.options.find((option) => option.id === result.answerId)?.label).toBe("2nd + 3rd");
    for (const option of result.options) expect(option.label.split(" + ")).toHaveLength(2);
  });
  it("works for a single syllable", () => {
    const result = toneListeningChoices([4], seeded())!;
    expect(result.options.map((option) => option.label)).toContain("4th");
    expect(new Set(result.options.map((option) => option.label)).size).toBe(4);
  });
});
