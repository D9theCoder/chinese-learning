import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import { mapLegacyViewMode } from "@/lib/storage/preferences";
import { buildLessonSlides, findSlideForFragment } from "@/components/lessons/lesson-slides";
import { practiseHref } from "@/components/lessons/practise-link";

describe("reader layout preference mapping", () => {
  it("maps legacy view modes and defaults to paged", () => {
    expect(mapLegacyViewMode(undefined)).toBe("paged");
    expect(mapLegacyViewMode("learning")).toBe("paged");
    expect(mapLegacyViewMode("paged")).toBe("paged");
    expect(mapLegacyViewMode("source")).toBe("full");
    expect(mapLegacyViewMode("full")).toBe("full");
  });

  it("builds canonical Practise this links for lesson exercises", () => {
    expect(practiseHref(4, "dc2-ec1-l04-ex01")).toBe(
      "/express/lessons/4?item=dc2-ec1-l04-ex01",
    );
  });
});

describe("buildLessonSlides", () => {
  it("preserves every section and item in exact source order across all 10 lessons", async () => {
    for (let lessonNumber = 1; lessonNumber <= 10; lessonNumber++) {
      const lesson: LessonCorpus = JSON.parse(
        await readFile(`books/dc2-ec1/lessons/l${String(lessonNumber).padStart(2, "0")}.json`, "utf8"),
      );
      const before = JSON.stringify(lesson);
      const slides = buildLessonSlides(lesson.sections);

      expect(slides.length).toBeGreaterThanOrEqual(lesson.sections.length);
      expect(JSON.stringify(lesson)).toBe(before);

      // Section order is preserved monotonically without reordering or dropping sections.
      const slideSectionIds = slides
        .map((slide) => slide.sectionId)
        .filter((id, index, list) => index === 0 || list[index - 1] !== id);
      expect(slideSectionIds).toEqual(lesson.sections.map((section) => section.id));

      for (const section of lesson.sections) {
        const group = slides.filter((slide) => slide.sectionId === section.id);
        expect(group.length).toBeGreaterThan(0);
        expect(findSlideForFragment(slides, section.id)?.id).toBe(group[0].id);

        if (Array.isArray(section.content.entries)) {
          const reassembled = group.flatMap((slide) =>
            Array.isArray(slide.section.content.entries) ? slide.section.content.entries : [],
          );
          expect(reassembled).toEqual(section.content.entries);
          for (const entry of section.content.entries as Array<{ id?: string }>) {
            if (entry.id) {
              const target = findSlideForFragment(slides, `source-${entry.id}`);
              expect(target?.sectionId).toBe(section.id);
            }
          }
        }
        if (Array.isArray(section.content.lines)) {
          const reassembled = group.flatMap((slide) =>
            Array.isArray(slide.section.content.lines) ? slide.section.content.lines : [],
          );
          expect(reassembled).toEqual(section.content.lines);
        }
        if (Array.isArray(section.content.comprehension_questions)) {
          const reassembled = group.flatMap((slide) =>
            Array.isArray(slide.section.content.comprehension_questions)
              ? slide.section.content.comprehension_questions
              : [],
          );
          expect(reassembled).toEqual(section.content.comprehension_questions);
        }
        if (Array.isArray(section.content.exercises)) {
          const reassembled = group.flatMap((slide) =>
            Array.isArray(slide.section.content.exercises) ? slide.section.content.exercises : [],
          );
          expect(reassembled).toEqual(section.content.exercises);
        }
        if (Array.isArray(section.content.points)) {
          const reassembled = group.flatMap((slide) =>
            Array.isArray(slide.section.content.points) ? slide.section.content.points : [],
          );
          expect(reassembled).toEqual(section.content.points);
        }
      }
    }
  });
});
