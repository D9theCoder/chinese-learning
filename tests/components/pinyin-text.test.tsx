// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { PinyinText } from "@/components/ui/pinyin-text";

afterEach(() => cleanup());

/** Joins all descendant text so fragment boundaries cannot hide divergence. */
function rendered(container: HTMLElement) {
  return container.textContent ?? "";
}

/** First element carrying a tone cue, if the string earned one. */
function toneMarked(container: HTMLElement) {
  return [...container.querySelectorAll("[data-tone]")].map((node) => ({
    tone: node.getAttribute("data-tone"),
    text: node.textContent ?? "",
  }));
}

describe("PinyinText source fidelity", () => {
  it("marks precomposed tone graphemes without changing rendered text", () => {
    const { container } = render(<PinyinText>{"xuéxí"}</PinyinText>);
    expect(rendered(container)).toBe("xuéxí");
    expect(toneMarked(container)).toEqual([
      { tone: "2", text: "é" },
      { tone: "2", text: "í" },
    ]);
  });

  it("keeps whitespace, punctuation, ü, and unmarked syllables verbatim", () => {
    const { container } = render(<PinyinText>{"Wǒ yǐjīng bān jiā le"}</PinyinText>);
    expect(rendered(container)).toBe("Wǒ yǐjīng bān jiā le");
    expect(container.querySelector("[data-tone='3']")?.textContent).toBe("ǒ");
    // Umlaut and tone marks remain on the original grapheme.
    const unmarked = render(<PinyinText>{"nǚzìpáng"}</PinyinText>).container;
    expect(rendered(unmarked)).toBe("nǚzìpáng");
    expect(toneMarked(unmarked)).toEqual([
      { tone: "3", text: "ǚ" },
      { tone: "4", text: "ì" },
      { tone: "2", text: "á" },
    ]);
  });

  it("preserves combining diacritics attached to their base instead of normalizing", () => {
    const decomposed = "ma\u0301"; // a + combining acute, not precomposed má
    const { container } = render(<PinyinText>{decomposed}</PinyinText>);
    expect(rendered(container)).toBe(decomposed);
    expect(rendered(container).normalize("NFD")).toBe(decomposed);
    expect(toneMarked(container)).toEqual([{ tone: "2", text: "a\u0301" }]);
  });

  it("leaves ambiguous stacks unmarked and passes non-pinyin diacritics verbatim", () => {
    // Ambiguous stacks and marks over non-pinyin bases stay plain.
    const ambiguous = "e\u0304\u0301";
    const source = `${ambiguous} a\u0301\u0300 b\u0301 ά`;
    const { container } = render(<PinyinText>{source}</PinyinText>);
    expect(rendered(container)).toBe(source);
    expect(container.querySelectorAll("[data-tone]").length).toBe(0);
  });

  it("passes missing and tone-free pinyin through as plain text", () => {
    expect(rendered(render(<PinyinText>{undefined}</PinyinText>).container)).toBe("");
    const plain = render(<PinyinText>{"Pinyin not supplied"}</PinyinText>).container;
    expect(plain.querySelectorAll("[data-tone]").length).toBe(0);
    expect(rendered(plain)).toBe("Pinyin not supplied");
  });
});
