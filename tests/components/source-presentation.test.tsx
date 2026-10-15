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

  it("keeps printed pinyin in a paired topic independent of English visibility", () => {
    render(<SourceContent value={{ topic_zh: "您好", topic_en: "Nín hǎo!" }} />);
    expect(screen.getByText("Nín hǎo!").className).toBe("pinyin");
  });

  it("keeps structural fields intact when no paired title is present", () => {
    render(<SourceContent value={{ hanzi: "学习", pinyin: "xuéxí" }} />);
    expect(screen.getByText("Printed pinyin")).toBeTruthy();
    expect(screen.getByText("xuéxí")).toBeTruthy();
  });

  it("retains original structure, nulls, nested examples and unknown fields", () => {
    render(<SourceContent presentation="source" value={{ title_zh: "你好吗", title_en: null, pinyin: "Nǐ hǎo ma", examples: [{ hanzi: "你", pinyin: "nǐ" }, { hanzi: "好", pinyin: null }], appendix_note: { unfamiliar: "partial" } }} />);
    expect(screen.getByText("Title zh")).toBeTruthy();
    expect(screen.getByText("Title en")).toBeTruthy();
    expect(screen.getAllByText("Not supplied")).toHaveLength(2);
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getByText("Nǐ hǎo ma").className).toContain("pinyin");
    expect(screen.getByText("partial")).toBeTruthy();
  });

  it("carries the lesson section and view through vocabulary practice", () => {
    render(<SectionRenderer learning revision={"a".repeat(64)} returnTo="/lessons/4?view=source#dc2-ec1-l04-s02" section={{ id: "dc2-ec1-l04-s02", type: "vocabulary", order: 2, source: { source_id: "fixture", pdf_page: 1 }, verification: { status: "unreviewed", source_origin: "generated" }, content: { entries: [{ id: "dc2-ec1-l04-v003", hanzi: "学" }] } } as Section} />);
    fireEvent.click(screen.getByRole("button", { name: "Explore 学" }));
    const link = screen.getByRole("link", { name: "Practice writing 学" });
    expect(new URL(link.getAttribute("href")!, "http://app.test").searchParams.get("return")).toBe("/lessons/4?view=source#dc2-ec1-l04-s02");
  });

  it("restores focus to a row when a URL-selected sheet closes", async () => {
    const { rerender } = render(<VocabularyList revision={"a".repeat(64)} entries={[{ id: "dc2-ec1-l01-v001", hanzi: "你" }]} selectedId="dc2-ec1-l01-v001" onSelectedChange={() => {}} />);
    rerender(<VocabularyList revision={"a".repeat(64)} entries={[{ id: "dc2-ec1-l01-v001", hanzi: "你" }]} selectedId={null} onSelectedChange={() => {}} />);
    // Radix restores focus after its exit/presence phase.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Explore 你" }));
  });

  it("labels vocabulary occurrences with the lesson title instead of a canonical id", () => {
    render(
      <VocabularyList
        revision={"a".repeat(64)}
        entries={[
          {
            id: "dc2-ec1-l11-v015",
            hanzi: "……的时候",
            pinyin: "……de shíhou",
            definitions: { en: "when, while" },
            source_occurrences: [
              { id: "dc2-ec1-l11-v015", lesson_number: 11, section_id: "dc2-ec1-l11-s01", lesson_title: "我在学校食堂吃饭" },
            ],
          },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Explore ……的时候" }));
    const link = screen.getByRole("link", { name: /我在学校食堂吃饭 · Lesson 11/ });
    expect(link.getAttribute("href")).toBe("/lessons/11#dc2-ec1-l11-s01");
  });

  it("falls back to an honest Lesson N label when no title is supplied", () => {
    render(
      <VocabularyList
        revision={"a".repeat(64)}
        entries={[
          {
            id: "dc2-ec1-l03-v001",
            hanzi: "吗",
            definitions: { en: "question particle" },
            source_occurrences: [
              { id: "dc2-ec1-l03-v001", lesson_number: 3, section_id: "dc2-ec1-l03-s02" },
            ],
          },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Explore 吗" }));
    const link = screen.getByRole("link", { name: "Lesson 3" });
    expect(link.getAttribute("href")).toBe("/lessons/3#dc2-ec1-l03-s02");
  });
});
