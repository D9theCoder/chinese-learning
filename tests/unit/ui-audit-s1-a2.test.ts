import { describe, expect, it } from "vitest";
import { contrast, darkTokens, mix, read } from "./ui-audit-contrast";

// The Selection Rule (DESIGN.md): selected is never darker than idle in dark, at least 1.5:1.
const thumb = mix(darkTokens.primary, darkTokens.surface, 0.3); // color-mix(surface 70%, primary)
const nightTrack = mix("#ffffff", darkTokens.night, 0.08); // 8% white over night

describe("A2: selected state in dark", () => {
  it("the lifted chip is lighter than the muted track and the night-panel track", () => {
    expect(contrast(thumb, darkTokens.muted)).toBeGreaterThanOrEqual(1.5);
    expect(contrast(thumb, nightTrack)).toBeGreaterThanOrEqual(1.5);
    expect(thumb > darkTokens.muted).toBe(true);
  });

  it("keeps the selected label and its edge readable on the thumb", () => {
    expect(contrast(darkTokens.primary, thumb)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkTokens["primary-edge"], thumb)).toBeGreaterThanOrEqual(1.5);
  });

  it("a segmented thumb and a quiz chip both lift in dark", () => {
    const ui = read("app/styles/ui.css");
    const quiz = read("components/quiz/quiz.css");
    expect(ui).toContain("--slide-bg: var(--segment-thumb);");
    expect(contrast(darkTokens["segment-thumb"], darkTokens.here)).toBeGreaterThanOrEqual(1.5);
    expect(contrast(darkTokens.primary, darkTokens["segment-thumb"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkTokens.primary, darkTokens.surface)).toBeGreaterThanOrEqual(4.5);
    expect(quiz).toMatch(/:root\[data-theme="dark"\] \.quiz-chip\[data-slot="button"\]\[aria-pressed="true"\] \{\s*background: color-mix\(in srgb, var\(--surface\) 70%, var\(--primary\)\);/);
  });
});
