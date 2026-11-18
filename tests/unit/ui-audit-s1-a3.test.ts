import { describe, expect, it } from "vitest";
import { contrast, darkTokens, lightTokens, quizDark, read } from "./ui-audit-contrast";

describe("A3: dark quiz paper and the quiz controls", () => {
  const paper = quizDark["quiz-paper"];
  const quiz = read("components/quiz/quiz.css");

  it("lifts the paper to 1.5:1 against the night stage, keeping the teal hue", () => {
    expect(contrast(paper, darkTokens.night)).toBeGreaterThanOrEqual(1.5);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(paper.slice(i, i + 2), 16));
    expect(g).toBeGreaterThan(r);
    expect(b).toBeGreaterThan(r);
  });

  it("keeps text on the paper at 4.5:1 (foreground, supporting ink, key badge)", () => {
    const muted = quizDark["on-night-muted"];
    expect(contrast(quizDark.foreground, paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(muted, paper)).toBeGreaterThanOrEqual(4.5);
    expect(quizDark["muted-foreground"]).toBe("var(--on-night-muted)");
  });

  it("the seal glyph stays at 3:1 (large text) on the dark cinnabar", () => {
    expect(contrast(paper, darkTokens.cinnabar)).toBeGreaterThanOrEqual(3);
  });

  it("answer tiles use a 1px control border and a 3px edge; the paper itself takes none", () => {
    expect(quiz).toMatch(/\.quiz-stage \.quiz-choice\[data-slot="button"\] \{[^}]*border: 1px solid var\(--control-border\);\s*border-bottom: 3px solid var\(--quiz-edge, var\(--control-edge\)\);/);
    expect(quiz).not.toMatch(/\.quiz-paper[^{]*\{[^}]*border/);
    expect(contrast(darkTokens["night-deep"], paper)).toBeGreaterThanOrEqual(1.5);
  });

  it("rate buttons carry their own edge token", () => {
    expect(quiz).toContain('.quiz-stage .quiz-rate[data-rate="missed"] { background: var(--quiz-wrong-bg); color: var(--quiz-wrong-text); border-bottom-color: var(--danger-edge); }');
    expect(quiz).toContain("border-bottom-color: var(--accent-edge)");
  });

  it("key badges: 4.5:1 text on the well in both themes and the 8px radius", () => {
    expect(contrast(lightTokens.foreground, lightTokens.muted)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkTokens.foreground, darkTokens.muted)).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#ffffff", lightTokens["area-lessons-edge"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkTokens["night-deep"], quizDark["quiz-correct-border"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkTokens["night-deep"], darkTokens.cinnabar)).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#ffffff", lightTokens["area-lessons-edge"])).toBeGreaterThanOrEqual(4.5);
    expect(read("app/styles/ui.css")).toMatch(/\.choice-tile-key \{[^}]*border-radius: var\(--radius-inner\);/);
    expect(quiz).toMatch(/\.quiz-choice-key \{ border-radius: var\(--radius-inner\);/);
  });
});
