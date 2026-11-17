import { beforeAll, describe, expect, it } from "vitest";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import { createRepository } from "@/lib/corpus/repository";
import { buildLearningPlan } from "@/lib/lessons/curation";
import {
  HIDDEN_ACTIVITIES,
  HIDDEN_EXERCISES,
  isHiddenSectionId,
  withoutHiddenContent,
} from "@/lib/lessons/hidden-sections";
import { buildLessonSlides } from "@/components/lessons/lesson-slides";

let repository: Awaited<ReturnType<typeof createRepository>>;
let lessons: LessonCorpus[] = [];
beforeAll(async () => {
  repository = await createRepository(process.cwd());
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
    const sections = new Map(lessons.flatMap((l) => l.sections).map((s) => [s.id, s]));
    for (const [id, rule] of Object.entries(HIDDEN_ACTIVITIES)) {
      const section = sections.get(id);
      expect(section?.type).toBe("classroom_activity");
      for (const key of ["activities", "drills"] as const) {
        const list = section?.content[key];
        for (const index of rule[key] ?? []) {
          expect(Array.isArray(list) && index < list.length).toBe(true);
        }
      }
    }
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
    const count = (lesson: LessonCorpus) =>
      [...buildLearningPlan(lesson).core, ...buildLearningPlan(lesson).optional].reduce(
        (sum, { section, optionalExercises }) =>
          sum +
          (Array.isArray(section.content.exercises) ? section.content.exercises.length : 0) +
          (optionalExercises?.length ?? 0),
        0,
      );
    expect(count(withoutHiddenContent(l1))).toBeLessThan(count(l1));
  });

  it("removes pair and group work and names no class activity", () => {
    for (const lesson of lessons) {
      const hidden = withoutHiddenContent(lesson, "en");
      const text = JSON.stringify(hidden.sections);
      expect(text).not.toMatch(/in-class|classroom activit/i);
      expect(text).not.toContain("课堂活动");
      expect(text).not.toMatch(/work in pairs|work in small groups|ask each other|each other's|Group activity/i);
      expect(text).not.toContain("互相问答");
      expect(exerciseIds(hidden)).not.toContain("dc2-ec1-l04-ex07");
    }
    const plan = buildLearningPlan(withoutHiddenContent(lessons[1]));
    expect(plan.unavailable.map((item) => item.reason).join(" ")).not.toMatch(/classroom/i);
  });

  it("names no class activity in Indonesian either", async () => {
    for (let number = 1; number <= 15; number += 1) {
      const lesson = await repository.getLesson(number, "id");
      const hidden = withoutHiddenContent(lesson!, "id");
      const text = JSON.stringify(hidden.sections);
      expect(text).not.toMatch(/Aktivitas di Kelas|Kegiatan di Kelas|课堂活动/);
    }
  });

  it("keeps solo practice as ordinary practice sections and drops emptied sections", () => {
    const l4 = withoutHiddenContent(lessons[3]);
    const kept = l4.sections.find((section) => section.id === "dc2-ec1-l04-s12");
    expect(kept?.title?.en).toBe("Practice");
    expect((kept?.content.drills as unknown[]).length).toBe(4);
    const l1 = withoutHiddenContent(lessons[0]);
    expect(l1.sections.some((section) => section.id === "dc2-ec1-l01-s11")).toBe(false);
    const l3 = withoutHiddenContent(lessons[2]);
    const l3Practice = l3.sections.find((section) => section.id === "dc2-ec1-l03-s11");
    expect((l3Practice?.content.activities as unknown[]).length).toBe(1);
  });

  it("does not mutate the cached source lesson", () => {
    const before = JSON.stringify(lessons[0]);
    withoutHiddenContent(lessons[0]);
    expect(JSON.stringify(lessons[0])).toBe(before);
  });

  it("shrinks the lesson summary section count", async () => {
    const summaries = await repository.listLessons();
    expect(summaries[0].sectionCount).toBeLessThan(lessons[0].sections.length);
  });

  it("recognises section IDs removed whole, so stale progress is not counted", () => {
    expect(isHiddenSectionId("dc2-ec1-l01-s11")).toBe(true);
    expect(isHiddenSectionId("dc2-ec1-l04-s12")).toBe(false);
    expect(isHiddenSectionId("dc2-ec1-l01-s01")).toBe(false);
  });
});
