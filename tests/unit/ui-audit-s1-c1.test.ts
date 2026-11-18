import { describe, expect, it } from "vitest";
import { read } from "./ui-audit-contrast";

describe("C1: 44px hit areas owned by the shared styles", () => {
  it("default segmented tabs get a pseudo hit area that adds 4px to the 40px option", () => {
    const ui = read("app/styles/ui.css");
    expect(ui).toMatch(/> :is\(button, \[role="tab"\]\)::after \{\s*content: "";\s*position: absolute;\s*inset: -2px 0;[^}]*height: auto;/);
    expect(ui).toMatch(/min-height: 40px;/);
  });

  it("quiz chapter chips keep 40px visuals with a 44px hit area", () => {
    const quiz = read("components/quiz/quiz.css");
    expect(quiz).toMatch(/\.quiz-chip\[data-slot="button"\]::after \{ content: ""; position: absolute; inset: -2px 0; \}/);
  });
});
