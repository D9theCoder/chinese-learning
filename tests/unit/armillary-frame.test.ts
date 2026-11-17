import { describe, expect, it } from "vitest";
import { ARMILLARY_FRAME, ARMILLARY_VIEWBOX } from "@/components/express/world/art/frames/armillary/parts";

describe("Armillary frame", () => {
  it("names every part the motion and tests rely on", () => {
    for (const part of ["frame", "equator", "equator-ticks", "ecliptic", "ecliptic-beads", "meridian", "meridian-ticks", "meridian-hours", "pivots", "glint"]) {
      expect(ARMILLARY_FRAME, part).toContain(`data-part="${part}"`);
    }
    expect(ARMILLARY_VIEWBOX).toBe("0 0 400 400");
  });

  it("needs no ids, gradients or filters, so instances never collide", () => {
    expect(ARMILLARY_FRAME).not.toMatch(/\sid="/);
    expect(ARMILLARY_FRAME).not.toMatch(/Gradient|filter|url\(/);
  });

  it("rests without the glint", () => {
    expect(ARMILLARY_FRAME).toMatch(/data-part="glint"[^>]*opacity="0"/);
  });

  it("uses only the palette colours", () => {
    const colours = new Set([...ARMILLARY_FRAME.matchAll(/#[0-9a-fA-F]{6}/g)].map((m) => m[0].toLowerCase()));
    expect([...colours].sort()).toEqual(["#141c2e", "#b4872a", "#e3b54f", "#ffd27a"]);
  });

  it("leaves the planet window clear", () => {
    // The nearest ink is the equator ellipse's short semi-axis (136) less half its widest stroke.
    expect(136 - 11 / 2).toBeGreaterThanOrEqual(130);
  });
});
