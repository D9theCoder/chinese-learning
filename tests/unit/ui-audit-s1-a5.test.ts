import { describe, expect, it } from "vitest";
import { contrast, read } from "./ui-audit-contrast";

describe("A5: boss Start the fight", () => {
  it("white on the light cinnabar fill is at least 4.5:1, and its edge stays distinct", () => {
    expect(contrast("#ffffff", "#c8423b")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#8f2a27", "#c8423b")).toBeGreaterThanOrEqual(1.5);
  });
  it("the player stylesheet applies the pair to the cinnabar tone", () => {
    const css = read("components/express/world/player/world-player.css");
    expect(css).toContain('[class~="bg-cinnabar!"]');
    expect(css).toMatch(/background-color: #c8423b !important;\s*color: #ffffff !important;/);
  });
});
