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
    expect(container.querySelectorAll("[data-testid]").length).toBe(14);
    expect(container.textContent).toContain("Nǐ hǎo!");
    expect(container.textContent).toContain("No source answer key is provided");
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
});
