// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { SourceContent } from "@/components/lessons/SourceContent";
import { SectionRenderer } from "@/components/lessons/SectionRenderer";
import { VocabularyList } from "@/components/vocabulary/VocabularyList";
import type { Section } from "@/lib/corpus/lesson.generated";

afterEach(cleanup);

const syntheticText: Section = {
  id: "synthetic-learning-text",
  type: "text",
  order: 1,
  source: { source_id: "synthetic-learning-fixture", pdf_page: 1 },
  verification: { status: "unreviewed", source_origin: "generated" },
  content: {
    lines: [{ hanzi: "我想学习汉语。", pinyin: "Wǒ xiǎng xuéxí Hànyǔ." }],
  },
};

describe("English learning aids", () => {
  it("adds English to untranslated reading without replacing Chinese or pinyin", () => {
    render(
      <SectionRenderer
        section={syntheticText}
        revision={"a".repeat(64)}
        learning
        translations={{ "我想学习汉语。": "I want to study Chinese." }}
      />,
    );
    expect(screen.getByText("我想学习汉语。").getAttribute("lang")).toBe("zh-Hans");
    // Tone cues wrap marked graphemes in spans, splitting exact-text nodes.
    expect(
      [...document.querySelectorAll(".dialogue-content .pinyin")].some(
        (node) => node.textContent === "Wǒ xiǎng xuéxí Hànyǔ.",
      ),
    ).toBe(true);
    expect(screen.getByText("I want to study Chinese.").getAttribute("lang")).toBe("en");
    expect(syntheticText.content.lines).toEqual([
      { hanzi: "我想学习汉语。", pinyin: "Wǒ xiǎng xuéxí Hànyǔ." },
    ]);
  });

  it("keeps supplied English instead of duplicating an authored instruction", () => {
    render(
      <SourceContent
        value={{ prompt_zh: "介绍一下你自己。", prompt_en: "Introduce yourself." }}
        translations={{ "介绍一下你自己。": "Tell us about yourself." }}
      />,
    );
    expect(screen.getByText("Introduce yourself.")).toBeTruthy();
    expect(screen.queryByText("Tell us about yourself.")).toBeNull();
  });

  it("adds missing English in nested source-table questions", () => {
    render(
      <SourceContent
        value={[
          { number: 1, question_zh: "你喜欢什么？" },
          { number: 2, question_zh: "你想做什么？" },
        ]}
        translations={{
          "你喜欢什么？": "What do you like?",
          "你想做什么？": "What do you want to do?",
        }}
      />,
    );
    const table = screen.getByRole("table");
    expect(within(table).getByText("What do you like?")).toBeTruthy();
    expect(within(table).getByText("What do you want to do?")).toBeTruthy();
  });
});

describe("source measure-word learning", () => {
  it("shows the supplied classifier in the vocabulary row and its opened details", () => {
    render(
      <VocabularyList
        entries={[
          {
            id: "dc2-ec1-l06-v028",
            hanzi: "书",
            pinyin: "shū",
            definitions: { en: "book" },
            measure_words: ["本"],
          },
        ]}
        revision={"a".repeat(64)}
      />,
    );
    const row = screen.getByRole("button", { name: "Explore 书" });
    expect(within(row).getByText("本").getAttribute("lang")).toBe("zh-Hans");
    fireEvent.click(row);
    expect(within(screen.getByRole("dialog")).getByText("本")).toBeTruthy();
  });
});
