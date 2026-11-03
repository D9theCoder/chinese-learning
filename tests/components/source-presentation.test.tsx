// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SourceContent } from "@/components/lessons/SourceContent";
import { SectionRenderer } from "@/components/lessons/SectionRenderer";
import type { Section } from "@/lib/corpus/lesson.generated";
import { VocabularyList } from "@/components/vocabulary/VocabularyList";

afterEach(() => cleanup());

describe("learner-facing source presentation", () => {
  it("renders a paired bilingual title as one heading, not two schema labels", () => {
    render(<SourceContent value={{ title_zh: "你是哪国人", title_en: "Which Country Are You from", note_zh: "注意" }} />);
    expect(screen.queryByText("Title zh")).toBeNull();
    expect(screen.queryByText("Title en")).toBeNull();
    expect(screen.getByText("你是哪国人")).toBeTruthy();
    expect(screen.getByText("Which Country Are You from")).toBeTruthy();
    // Unknown sibling fields keep a readable label rather than disappearing.
    expect(screen.getByText("Note zh")).toBeTruthy();
  });

  /** Pinyin tone cues wrap marked graphemes in spans, splitting exact-text nodes. */
  const pinyinText = (container: HTMLElement, value: string) =>
    [...container.querySelectorAll(".pinyin")].some(
      (node) => node.textContent === value,
    );

  it("keeps printed pinyin in a paired topic independent of English visibility", () => {
    const { container } = render(<SourceContent value={{ topic_zh: "您好", topic_en: "Nín hǎo!" }} />);
    expect(container.querySelector(".pinyin")?.className).toBe("pinyin");
    expect(pinyinText(container, "Nín hǎo!")).toBe(true);
  });

  it("keeps structural fields intact when no paired title is present", () => {
    const { container } = render(<SourceContent value={{ hanzi: "学习", pinyin: "xuéxí" }} />);
    expect(screen.getByText("Printed pinyin")).toBeTruthy();
    expect(pinyinText(container, "xuéxí")).toBe(true);
  });

  it("retains original structure, nulls, nested examples and unknown fields", () => {
    const { container } = render(<SourceContent presentation="source" value={{ title_zh: "你好吗", title_en: null, pinyin: "Nǐ hǎo ma", examples: [{ hanzi: "你", pinyin: "nǐ" }, { hanzi: "好", pinyin: null }], appendix_note: { unfamiliar: "partial" } }} />);
    expect(screen.getByText("Title zh")).toBeTruthy();
    expect(screen.getByText("Title en")).toBeTruthy();
    expect(screen.getAllByText("Not supplied")).toHaveLength(2);
    expect(screen.getByRole("table")).toBeTruthy();
    expect(container.querySelector(".pinyin")?.className).toContain("pinyin");
    expect(pinyinText(container, "Nǐ hǎo ma")).toBe(true);
    expect(screen.getByText("partial")).toBeTruthy();
  });

  it("uses readable sentence categories only in learning presentation", () => {
    const sentence = {
      sentence_type: "comprehension_question",
      hanzi: "面包多少钱一个？",
      pinyin: "Miànbāo duōshao qián yí ge?",
      source_note: "keep_this_literal",
    };
    const { container, rerender } = render(<SourceContent value={sentence} />);
    expect(screen.getByText("Comprehension question")).toBeTruthy();
    expect(screen.queryByText("comprehension_question")).toBeNull();
    expect(screen.getByText(sentence.hanzi)).toBeTruthy();
    expect(pinyinText(container, sentence.pinyin)).toBe(true);
    expect(screen.getByText("keep_this_literal")).toBeTruthy();

    rerender(<SourceContent presentation="source" value={sentence} />);
    expect(screen.getByText("comprehension_question")).toBeTruthy();
    expect(screen.queryByText("Comprehension question")).toBeNull();
    expect(pinyinText(container, sentence.pinyin)).toBe(true);
  });

  it("keeps a future sentence category readable without rewriting other values", () => {
    render(<SourceContent value={{ sentence_type: "role_play_prompt", source_note: "keep_this_literal" }} />);
    expect(screen.getByText("Role play prompt")).toBeTruthy();
    expect(screen.getByText("keep_this_literal")).toBeTruthy();
  });

  it("practices a character inside the vocabulary sheet and returns to the word", () => {
    render(<SectionRenderer learning revision={"a".repeat(64)} returnTo="/lessons/4?view=source#dc2-ec1-l04-s02" section={{ id: "dc2-ec1-l04-s02", type: "vocabulary", order: 2, source: { source_id: "fixture", pdf_page: 1 }, verification: { status: "unreviewed", source_origin: "generated" }, content: { entries: [{ id: "dc2-ec1-l04-v003", hanzi: "学" }] } } as Section} />);
    fireEvent.click(screen.getByRole("button", { name: "Explore 学" }));
    expect(screen.queryByRole("link", { name: "Practice writing 学" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Practice writing 学" }));
    fireEvent.click(screen.getByRole("button", { name: "Back to word" }));
    expect(screen.getByRole("button", { name: "Practice writing 学" })).toBeTruthy();
  });

  it("restores focus to a row when a URL-selected sheet closes", async () => {
    const { rerender } = render(<VocabularyList revision={"a".repeat(64)} entries={[{ id: "dc2-ec1-l01-v001", hanzi: "你" }]} selectedId="dc2-ec1-l01-v001" onSelectedChange={() => {}} />);
    rerender(<VocabularyList revision={"a".repeat(64)} entries={[{ id: "dc2-ec1-l01-v001", hanzi: "你" }]} selectedId={null} onSelectedChange={() => {}} />);
    // Radix restores focus after its exit/presence phase.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Explore 你" }));
  });

});
