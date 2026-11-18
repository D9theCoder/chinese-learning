import { describe, expect, it } from "vitest";
import { contrast, darkTokens, read } from "./ui-audit-contrast";

describe("A6: quiz glyph art in dark", () => {
  it("night ink on the gold tile is above 3:1 (off-white ink was 1.5:1)", () => {
    expect(contrast(darkTokens.foreground, darkTokens.gold ?? "#e3b54f")).toBeLessThan(3);
    expect(contrast(darkTokens["night-deep"], "#e3b54f")).toBeGreaterThanOrEqual(3);
    expect(read("components/quiz/quiz.css")).toContain(':root[data-theme="dark"] .quiz-mode-art .art-tile + .art-glyph { fill: var(--quiz-night-deep); }');
  });
});
