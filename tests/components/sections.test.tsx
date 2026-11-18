// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { readFile } from "node:fs/promises";
import { SectionRenderer } from "@/components/lessons/SectionRenderer";
import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";
afterEach(cleanup);

describe("source section coverage", () => {
  it("renders a second populated lesson and every observed section type without source mutation", async () => {
    const lesson: LessonCorpus = JSON.parse(
      await readFile("books/dc2-ec1/lessons/l01.json", "utf8"),
    );
    const before = JSON.stringify(lesson);
    const { container } = render(
      <>
        {lesson.sections.map((section) => (
          <div key={section.id} data-testid={section.id}>
            <SectionRenderer section={section} revision={"a".repeat(64)} />
          </div>
        ))}
      </>,
    );
    expect(container.textContent).toContain("Nǐ hǎo!");
    expect(JSON.stringify(lesson)).toBe(before);
  });
  it("preserves Lesson 4 nested phonetic contrasts and tone-marked words", async () => {
    const lesson: LessonCorpus = JSON.parse(
      await readFile("books/dc2-ec1/lessons/l04.json", "utf8"),
    );
    render(
      <SectionRenderer
        section={lesson.sections[0]}
        revision={"a".repeat(64)}
      />,
    );
    expect(screen.getByText("biānpào")).toBeTruthy();
    expect(screen.getAllByText("yǔ").length).toBeGreaterThan(0);
  });

  it("preserves Lesson 1 phonetics lists and does not mutate the corpus", async () => {
    const lesson: LessonCorpus = JSON.parse(
      await readFile("books/dc2-ec1/lessons/l01.json", "utf8"),
    );
    const before = JSON.stringify(lesson);
    const section = lesson.sections.find(
      (candidate) => candidate.type === "phonetics",
    )!;
    render(
      <SectionRenderer section={section} revision={"a".repeat(64)} />,
    );

    const listItems = screen.getAllByRole("list").map((list) =>
      Array.from(list.children)
        .filter((child) => child.tagName === "LI")
        .map((item) => item.textContent?.trim() ?? ""),
    );
    for (const expected of [
      // Contrast rows are two syllable chips (no printed dash); the dash is data only.
      ["bopo", "bupu", "beipei", "baopao", "banpan"],
      ["nī", "ní", "nǐ", "nì"],
      ["ma", "tong", "lü", "bai", "po", "feng", "gu", "ni", "ka", "pei", "han", "ding"],
    ]) {
      expect(
        listItems.filter(
          (actual) =>
            actual.length === expected.length &&
            actual.every((item, index) => item === expected[index]),
        ),
      ).toEqual([expected]);
    }
    expect(JSON.stringify(lesson)).toBe(before);
  });

  it("supports the ninth summary discriminator with a clearly synthetic UI fixture", () => {
    const section: Section = {
      id: "synthetic-summary-fixture",
      type: "summary",
      order: 1,
      source: { source_id: "synthetic-ui-fixture", pdf_page: 1 },
      verification: { status: "unreviewed", source_origin: "generated" },
      content: {
        note: "Synthetic summary renderer fixture; not textbook material.",
      },
    };
    render(<SectionRenderer section={section} revision={"a".repeat(64)} />);
    expect(
      screen.getByText(
        "Synthetic summary renderer fixture; not textbook material.",
      ),
    ).toBeTruthy();
  });

  it("renders Lesson 15 fill-in items as practice cards without table regions", async () => {
    const lesson: LessonCorpus = JSON.parse(
      await readFile("books/dc2-ec1/lessons/l15.json", "utf8"),
    );
    const exerciseSection = lesson.sections.find((s) => s.type === "exercise")!;
    render(
      <SectionRenderer
        section={exerciseSection}
        lessonNumber={15}
        revision={"a".repeat(64)}
      />,
    );
    // Number/prompt lists are not tabular, so they render as practice cards rather than tables.
    expect(document.querySelectorAll("ol.exercise-cards").length).toBeGreaterThanOrEqual(3);
    expect(document.querySelectorAll("table").length).toBe(0);
    const labels = screen.queryAllByRole("region").map((node) => node.getAttribute("aria-label"));
    expect(new Set(labels).size).toBe(labels.length);
    expect(document.querySelectorAll('[id="source-dc2-ec1-l15-ex01"]').length).toBe(1);
    expect(document.querySelectorAll('[id="source-dc2-ec1-l15-ex03"]').length).toBe(1);
  });
});
