import { beforeAll, describe, expect, it } from "vitest";
import type { SourceObject } from "@/lib/corpus/content";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import { createRepository } from "@/lib/corpus/repository";
import { buildLearningPlan } from "@/lib/learning/curation";

let lessons: LessonCorpus[] = [];
beforeAll(async () => {
  const repository = await createRepository(process.cwd());
  const loaded = await Promise.all(
    Array.from({ length: 15 }, (_, index) => repository.getLesson(index + 1)),
  );
  lessons = loaded.filter((lesson): lesson is LessonCorpus => lesson !== null);
});

function freezeDeep<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freezeDeep(child);
  }
  return value;
}

describe("learning course curation", () => {
  it("curates all 200 source sections in order without mutating canonical lessons", () => {
    expect(lessons).toHaveLength(15);
    expect(
      lessons.reduce((count, lesson) => count + lesson.sections.length, 0),
    ).toBe(200);

    for (const lesson of lessons) {
      const snapshot = structuredClone(lesson);
      freezeDeep(lesson);
      const plan = buildLearningPlan(lesson);
      const sourceIds = lesson.sections.map((section) => section.id);
      const representedIds = new Set([
        ...plan.core.map(({ section }) => section.id),
        ...plan.optional.map(({ section }) => section.id),
        ...plan.unavailable.map(({ sectionId }) => sectionId),
      ]);

      expect(lesson).toEqual(snapshot);
      expect(representedIds).toEqual(new Set(sourceIds));
      for (const current of [...plan.core, ...plan.optional]) {
        const source = lesson.sections.find(
          (section) => section.id === current.section.id,
        );
        expect(source).toBeDefined();
        expect(current.section.order).toBe(source?.order);
      }
      for (const group of [plan.core, plan.optional]) {
        const orders = group.map(({ section }) => section.order);
        expect(orders).toEqual([...orders].sort((left, right) => left - right));
      }
      expect(
        plan.core.map(({ section }) => section.id).filter((id) =>
          plan.optional.some(({ section }) => section.id === id),
        ),
      ).toEqual([]);
      for (const current of [...plan.core, ...plan.optional]) {
        if (current.section.type === "exercise") {
          const exercises = current.section.content.exercises as SourceObject[];
          expect(exercises.length).toBeGreaterThan(0);
        }
        if (current.section.type === "phonetics" && current.section.content.exercises)
          expect(current.section.content.exercises).not.toEqual([]);
        if (current.optionalExercises)
          expect(current.optionalExercises.length).toBeGreaterThan(0);
      }
      if (plan.core[0]) plan.core[0].section.id = "mutated-plan-only";
      expect(lesson).toEqual(snapshot);
    }
  });

  it("separates complete, optional personal, and missing-input exercises in mixed sections", () => {
    const lesson = lessons[1];
    const plan = buildLearningPlan(lesson);
    const core = plan.core.find(({ section }) => section.id === "dc2-ec1-l02-s12");
    const coreExercises = core?.section.content.exercises as SourceObject[];
    const optionalExercises = core?.optionalExercises ?? [];

    expect(coreExercises.map((exercise) => exercise.id)).toEqual([
      "dc2-ec1-l02-ex01",
      "dc2-ec1-l02-ex03",
    ]);
    expect(optionalExercises.map((exercise) => exercise.id)).toEqual([
      "dc2-ec1-l02-ex04",
    ]);
    expect(
      plan.optional.some(({ section }) => section.id === "dc2-ec1-l02-s12"),
    ).toBe(false);
    expect(plan.unavailable).toContainEqual(
      expect.objectContaining({
        sectionId: "dc2-ec1-l02-s12",
        reason: expect.stringMatching(/images|source questions/i),
      }),
    );
    expect(core?.section.id).toBe("dc2-ec1-l02-s12");
    expect(core?.excludedCount).toBe(1);
    expect(core?.section.order).toBe(12);
  });

  it("moves fictional person names to references while retaining countries, languages, and surnames", () => {
    const plan = buildLearningPlan(lessons[2]);
    const firstVocabulary = plan.core.find(
      ({ section }) => section.id === "dc2-ec1-l03-s03",
    );
    const secondVocabulary = plan.core.find(
      ({ section }) => section.id === "dc2-ec1-l03-s05",
    );
    const references = firstVocabulary?.referenceEntries ?? [];

    expect(references.map((entry) => entry.hanzi)).toEqual(["山田佑"]);
    expect(
      (firstVocabulary?.section.content.entries as SourceObject[]).some(
        (entry) => entry.hanzi === "山田佑",
      ),
    ).toBe(false);
    expect(
      (secondVocabulary?.section.content.entries as SourceObject[]).some(
        (entry) => entry.hanzi === "李",
      ),
    ).toBe(true);

    const countries = buildLearningPlan(lessons[1]).core.find(
      ({ section }) => section.id === "dc2-ec1-l02-s05",
    );
    expect(
      (countries?.section.content.entries as SourceObject[]).map(
        (entry) => entry.hanzi,
      ),
    ).toEqual(expect.arrayContaining(["美国", "韩国", "日本"]));

    const languages = buildLearningPlan(lessons[3]).core.find(
      ({ section }) => section.id === "dc2-ec1-l04-s03",
    );
    expect(
      (languages?.section.content.entries as SourceObject[]).map(
        (entry) => entry.hanzi,
      ),
    ).toEqual(expect.arrayContaining(["法国", "汉语", "泰国"]));
  });

  it("keeps same-Hanzi vocabulary senses instead of deduplicating entries", () => {
    const lesson = structuredClone(lessons[1]);
    const source = lesson.sections.find(
      (section) => section.id === "dc2-ec1-l02-s03",
    );
    const entries = source?.content.entries as SourceObject[];
    entries.push(
      {
        ...structuredClone(entries[0]),
        id: "test-second-sense",
        hanzi: "重",
        definitions: { en: "heavy" },
      },
      {
        ...structuredClone(entries[0]),
        id: "test-first-sense",
        hanzi: "重",
        definitions: { en: "again" },
      },
    );

    const curated = buildLearningPlan(lesson).core.find(
      ({ section }) => section.id === "dc2-ec1-l02-s03",
    );
    expect(
      (curated?.section.content.entries as SourceObject[])
        .filter((entry) => entry.hanzi === "重")
        .map((entry) => (entry.definitions as SourceObject).en),
    ).toEqual(["heavy", "again"]);
  });

  it("offers printed phonetics as reading-only and withholds audio-only tasks", () => {
    const plan = buildLearningPlan(lessons[0]);
    const practice = plan.optional.find(
      ({ section }) => section.id === "dc2-ec1-l01-s01",
    );
    const exerciseIds = (
      practice?.section.content.exercises as SourceObject[]
    ).map((exercise) => exercise.id);

    expect(exerciseIds).toEqual([
      "dc2-ec1-l01-pe01",
      "dc2-ec1-l01-pe02",
      "dc2-ec1-l01-pe03",
    ]);
    expect(practice?.note).toMatch(/reading-only/i);
    expect(practice?.note).toMatch(/not listening practice/i);
    expect(plan.unavailable).toContainEqual(
      expect.objectContaining({
        sectionId: "dc2-ec1-l01-s01",
        reason: expect.stringMatching(/audio/i),
      }),
    );
    expect(
      plan.core.some(({ section }) => section.id === "dc2-ec1-l01-s02"),
    ).toBe(true);
  });

  it("promotes only lesson six measure words from supplementary to core", () => {
    const plan = buildLearningPlan(lessons[5]);
    const measureWords = plan.core.find(
      ({ section }) => section.id === "dc2-ec1-l06-s10",
    );
    const otherSupplement = buildLearningPlan(lessons[0]).optional.find(
      ({ section }) => section.id === "dc2-ec1-l01-s10",
    );

    expect(measureWords).toBeDefined();
    expect(
      (measureWords?.section.content.entries as SourceObject[])[0].measure_words,
    ).toEqual(["本"]);
    expect(otherSupplement).toBeDefined();
    expect(
      plan.core.some(({ section }) => section.id === "dc2-ec1-l06-s03"),
    ).toBe(true);
    expect(
      plan.optional.some(({ section }) => section.id === "dc2-ec1-l06-s11"),
    ).toBe(true);
  });

  it("removes only the corrupt lesson-four example and keeps all real exercise items", () => {
    const plan = buildLearningPlan(lessons[3]);
    const section = plan.core.find(
      ({ section }) => section.id === "dc2-ec1-l04-s13",
    );
    const exercise = (
      section?.section.content.exercises as SourceObject[]
    ).find((entry) => entry.id === "dc2-ec1-l04-ex05");

    expect(exercise).toBeDefined();
    expect(Object.hasOwn(exercise ?? {}, "example")).toBe(false);
    const sourceExercise = (
      lessons[3].sections.find((entry) => entry.id === "dc2-ec1-l04-s13")
        ?.content.exercises as SourceObject[]
    ).find((entry) => entry.id === "dc2-ec1-l04-ex05");
    expect(exercise?.items).toEqual(sourceExercise?.items);
    expect(section?.excludedCount).toBe(1);
    expect(plan.excludedItems).toBe(2);
    expect(
      section?.optionalExercises?.some((entry) => entry.number === 8),
    ).toBe(true);
    expect(section?.note).toMatch(/corrupted example/i);
    expect(section?.section.id).toBe("dc2-ec1-l04-s13");
  });

  it("retains personal work while withholding incomplete exercises", () => {
    const lessonTwelve = buildLearningPlan(lessons[11]);
    const writingCore = lessonTwelve.core.find(
      ({ section }) => section.id === "dc2-ec1-l12-s10",
    );
    const writingExercises = (writingCore?.section.content.exercises ??
      []) as SourceObject[];
    const hobby = (writingCore?.optionalExercises ?? []).find(
      (exercise) => exercise.number === 7,
    );
    const lessonEleven = buildLearningPlan(lessons[10]);

    expect(writingCore?.section.id).toBe("dc2-ec1-l12-s10");
    expect(writingExercises.map((exercise) => exercise.id)).toEqual([
      "dc2-ec1-l12-ex03",
      "dc2-ec1-l12-ex04",
    ]);
    expect(hobby?.number).toBe(7);
    expect(hobby?.id).toBe("dc2-ec1-l12-ex07");
    expect(hobby?.prompt_zh).toBe("你的爱好是什么？请把你的爱好写下来");
    expect(
      writingExercises.some((exercise) => exercise.id === "dc2-ec1-l12-ex07"),
    ).toBe(false);
    expect(
      lessonTwelve.optional.some(
        ({ section }) => section.id === "dc2-ec1-l12-s10",
      ),
    ).toBe(false);

    const retainedEleven = lessonEleven.core.find(
      ({ section }) => section.id === "dc2-ec1-l11-s10",
    );
    expect(retainedEleven?.section.id).toBe("dc2-ec1-l11-s10");
    expect(
      (
        (retainedEleven?.section.content.exercises ??
          []) as SourceObject[]
      ).map((exercise) => exercise.id),
    ).toEqual(["dc2-ec1-l11-ex04"]);
    expect(
      (retainedEleven?.optionalExercises ?? []).map((exercise) => exercise.id),
    ).toEqual(["dc2-ec1-l11-ex07", "dc2-ec1-l11-ex08"]);
    expect(lessonEleven.unavailable).toContainEqual(
      expect.objectContaining({ sectionId: "dc2-ec1-l11-s10" }),
    );

    const personalMap = buildLearningPlan(lessons[6]).core.find(
      ({ section }) => section.id === "dc2-ec1-l07-s12",
    );
    expect(
      (personalMap?.optionalExercises ?? []).some(
        (exercise) => exercise.number === 6,
      ),
    ).toBe(true);
  });
});
