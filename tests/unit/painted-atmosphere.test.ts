import { describe, expect, it } from "vitest";
import { fireflies } from "@/components/express/world/stage/painted/atmosphere";

describe("painted fireflies", () => {
  it("gives a trail the same fireflies every time", () => {
    expect(fireflies(412, 700)).toEqual(fireflies(412, 700));
  });

  it("scales with the trail's height and keeps most of them to its edges", () => {
    const flies = fireflies(412, 680);
    expect(flies).toHaveLength(20);
    expect(flies.every((fly) => fly.y >= 0 && fly.y <= 680)).toBe(true);
    const nearAnEdge = flies.filter((fly) => Math.min(fly.x, 412 - fly.x) < 412 / 4);
    expect(nearAnEdge.length).toBeGreaterThan(flies.length / 2);
  });
});
