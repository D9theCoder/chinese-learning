import { describe, expect, it } from "vitest";
import { contrast, mix, read, worldTokens } from "./ui-audit-contrast";

describe("A9: Express level items on night", () => {
  it("item boundaries are at least 3:1 on the night face and on the ground", () => {
    const border = mix(worldTokens["on-night-muted"], worldTokens.surface, 0.55);
    expect(contrast(border, worldTokens.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(border, worldTokens["night-deep"])).toBeGreaterThanOrEqual(3);
    const css = read("components/express/world/player/world-player.css");
    expect(css).toContain("--control-border: color-mix(in srgb, var(--on-night-muted) 55%, var(--surface));");
    expect(css).toContain("--writing-border: color-mix(in srgb, var(--on-night-muted) 55%, var(--surface));");
  });
});
