import { describe, expect, it } from "vitest";
import { swingWeights } from "@/components/express/world/stage/painted/boss";

describe("painted boss rig", () => {
  it("holds the body still and swings the hanging arms and tassel", () => {
    expect(swingWeights(0.5, 0.3)).toEqual({ arm: 0, tassel: 0 });
    expect(swingWeights(0.03, 0.9).arm).toBe(1);
    expect(swingWeights(0.97, 0.9).arm).toBe(1);
    expect(swingWeights(0.5, 0.99).tassel).toBe(1);
    expect(swingWeights(0.5, 0.99).arm).toBe(0);
  });

  it("keeps the crown at the top of the arms' columns fixed", () => {
    expect(swingWeights(0.03, 0.2)).toEqual({ arm: 0, tassel: 0 });
  });
});
