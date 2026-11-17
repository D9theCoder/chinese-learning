import { beforeAll, describe, expect, it } from "vitest";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import { createRepository } from "@/lib/corpus/repository";
import { buildLearningPlan } from "@/lib/lessons/curation";
import { HIDDEN_EXERCISES, withoutHiddenContent } from "@/lib/lessons/hidden-sections";
import { buildLessonSlides } from "@/components/lessons/lesson-slides";

let lessons: LessonCorpus[] = [];
beforeAll(async () => {
  const repository = await createRepository(process.cwd());
  const loaded = await Promise.all(
    Array.from({ length: 15 }, (_, index) => repository.getLesson(index + 1)),
  );
  lessons = loaded.filter((lesson): lesson is LessonCorpus => lesson !== null);
});

function exerciseIds(lesson: LessonCorpus): string[] {
  return lesson.sections.flatMap((section) =>
    Array.isArray(section.content.exercises)
      ? (section.content.exercises as { id?: string }[]).flatMap((e) => (e.id ? [e.id] : []))
      : [],
  );
}

describe("hidden lesson content", () => {
  it("resolves every exclusion rule against the source corpus", () => {
    const sourceExercises = new Set(lessons.flatMap(exerciseIds));
    for (const id of Object.keys(HIDDEN_EXERCISES)) expect(sourceExercises.has(id)).toBe(true);
  });

  it("never exposes the tone-drill exercises and leaves the rest of the phonetics section", () => {
    for (const lesson of lessons) {
      const hidden = withoutHiddenContent(lesson);
      const ids = exerciseIds(hidden);
      for (const id of Object.keys(HIDDEN_EXERCISES)) expect(ids).not.toContain(id);
      expect(JSON.stringify(hidden)).not.toContain("tone_drills");
    }
    const l1 = withoutHiddenContent(lessons[0]);
    const phonetics = l1.sections.find((section) => section.id === "dc2-ec1-l01-s01");
    expect((phonetics?.content.exercises as unknown[]).length).toBe(3);
    // Printed numbers are not renumbered: a gap at 2 is expected.
    const numbers = (phonetics?.content.exercises as { number: number }[]).map((e) => e.number);
    expect(numbers).not.toContain(2);
  });

  it("shrinks Express exercise counts and slide counts", () => {
    const l1 = lessons[0];
    const slides = (lesson: LessonCorpus) => buildLessonSlides(lesson.sections).length;
    expect(slides(withoutHiddenContent(l1))).toBeLessThan(slides(l1));
    const count = (lesson: LessonCorpus) => {
      const plan = buildLearningPlan(lesson);
      return [...plan.core, ...plan.optional].reduce(
        (sum, { section, optionalExercises }) =>
          sum +
          (Array.isArray(section.content.exercises) ? section.content.exercises.length : 0) +
          (optionalExercises?.length ?? 0),
        0,
      );
    };
    expect(count(withoutHiddenContent(l1))).toBeLessThan(count(l1));
  });

  it("does not mutate the cached source lesson", () => {
    const before = JSON.stringify(lessons[0]);
    withoutHiddenContent(lessons[0]);
    expect(JSON.stringify(lessons[0])).toBe(before);
  });
});
