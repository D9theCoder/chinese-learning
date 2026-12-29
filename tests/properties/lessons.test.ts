import { readdirSync, readFileSync } from "node:fs";
import * as fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { buildLessonSlides, findSlideForFragment, findSlideForSection } from "@/components/lessons/lesson-slides";
import { findRecord } from "@/lib/corpus/content";
import { stableJson } from "@/lib/corpus/stable-json";
import type { LessonCorpus, Section } from "@/lib/corpus/lesson.generated";
import { applyOverlay } from "@/lib/corpus/localize";
import { createRepository } from "@/lib/corpus/repository";
import { exploreWindow } from "@/lib/learning/explore";
import { HIDDEN_ACTIVITIES, HIDDEN_EXERCISES, withoutHiddenContent } from "@/lib/lessons/hidden-sections";

const lessons = readdirSync("books/dc2-ec1/lessons").sort()
  .map((file) => JSON.parse(readFileSync(`books/dc2-ec1/lessons/${file}`, "utf8")) as LessonCorpus);
let repository: Awaited<ReturnType<typeof createRepository>>;
beforeAll(async () => {
  repository = await createRepository(process.cwd());
});

/** Every id in a value, in reading order. */
function idsIn(value: unknown, out: string[] = []) {
  if (value === null || typeof value !== "object") return out;
  if (!Array.isArray(value) && typeof (value as { id?: unknown }).id === "string") out.push((value as { id: string }).id);
  for (const child of Object.values(value)) idsIn(child, out);
  return out;
}

/** Puts a section's slides back together: lists end to end, everything else from the one slide that has it. */
function rejoin(section: Section, slides: ReturnType<typeof buildLessonSlides>) {
  const joined: Record<string, unknown> = {};
  for (const slide of slides.filter(({ sectionId }) => sectionId === section.id)) {
    for (const [key, value] of Object.entries(slide.section.content)) {
      if (!(key in joined)) joined[key] = value;
      else if (Array.isArray(joined[key]) && Array.isArray(value)) joined[key] = [...(joined[key] as unknown[]), ...value];
      else throw new Error(`${section.id}: ${key} is on two slides`);
    }
  }
  return joined;
}

/** An empty list draws nothing, so a slide need not carry it. */
const shown = (content: object) => Object.fromEntries(Object.entries(content).filter(([, value]) => !Array.isArray(value) || value.length));

describe("paged lessons", () => {
  const check = (sections: readonly Section[]) => {
    const slides = buildLessonSlides(sections);
    expect(new Set(slides.map(({ id }) => id)).size).toBe(slides.length);
    for (const section of sections) {
      expect(stableJson(shown(rejoin(section, slides)))).toBe(stableJson(shown(section.content)));
      expect(findSlideForSection(slides, section.id)?.id).toBe(section.id);
    }
    return slides;
  };

  it("lose, repeat and reorder nothing, in every lesson with and without hidden parts", () => {
    for (const lesson of lessons) {
      check(lesson.sections);
      check(withoutHiddenContent(lesson).sections);
    }
  });

  it("lose nothing in lists of any length", async () => {
    const list = fc.array(fc.record({ id: fc.uuid() }), { maxLength: 30 });
    const content = fc.record({ entries: list, lines: list, comprehension_questions: list, exercises: list, points: list, activities: list, practice_characters: list, notes: list, intro: fc.string() }, { requiredKeys: [] });
    const type = fc.constantFrom("vocabulary", "text", "phonetics", "grammar", "exercise", "classroom_activity", "character_writing", "summary", "other");
    await fc.assert(fc.property(fc.array(fc.record({ type, content }), { maxLength: 6 }), (parts) => {
      check(parts.map((part, index) => ({ ...part, id: `s${index}`, order: index, title: {}, source: {} }) as unknown as Section));
    }), { numRuns: 500 });
  });

  it("open the slide that holds the record a link names, for every record in the book", () => {
    for (const lesson of lessons) {
      const slides = buildLessonSlides(lesson.sections);
      for (const section of lesson.sections) {
        for (const id of idsIn(section.content)) {
          const found = findSlideForFragment(slides, `#source-${encodeURIComponent(id)}`);
          expect([id, found && idsIn(found.section.content).includes(id)]).toEqual([id, true]);
        }
      }
    }
  });

  it("survive any fragment", async () => {
    const slides = buildLessonSlides(lessons[0].sections);
    await fc.assert(fc.property(fc.string(), (fragment) => {
      expect(() => findSlideForFragment(slides, fragment)).not.toThrow();
    }));
  });
});

describe("hidden parts", () => {
  it("take out what is listed and touch nothing else, and doing it twice changes nothing", () => {
    for (const lesson of lessons) {
      const before = stableJson(lesson);
      const shown = withoutHiddenContent(lesson);
      expect(stableJson(lesson)).toBe(before);
      expect(stableJson(withoutHiddenContent({ ...shown, sections: shown.sections.filter(({ id }) => !Object.hasOwn(HIDDEN_ACTIVITIES, id)) }).sections))
        .toBe(stableJson(shown.sections.filter(({ id }) => !Object.hasOwn(HIDDEN_ACTIVITIES, id))));
      const [all, kept] = [idsIn(lesson.sections), new Set(idsIn(shown.sections))];
      for (const id of Object.keys(HIDDEN_EXERCISES)) expect(kept.has(id)).toBe(false);
      const gone = all.filter((id) => !kept.has(id));
      for (const id of gone) {
        const hiddenExercise = Object.keys(HIDDEN_EXERCISES).some((exercise) => idsIn(findRecord(lesson.sections, exercise)).includes(id));
        const hiddenActivity = lesson.sections.some((section) => Object.hasOwn(HIDDEN_ACTIVITIES, section.id) && idsIn(section).includes(id));
        expect([id, hiddenExercise || hiddenActivity]).toEqual([id, true]);
      }
    }
  });

  it("name only records that exist", () => {
    const known = new Set(lessons.flatMap((lesson) => idsIn(lesson.sections)));
    for (const id of [...Object.keys(HIDDEN_EXERCISES), ...Object.keys(HIDDEN_ACTIVITIES)]) expect([id, known.has(id)]).toEqual([id, true]);
  });
});

describe("source records", () => {
  it("are found by id exactly as a search through the lesson finds them, for every id in the book", async () => {
    for (const lesson of lessons) {
      for (const id of new Set(idsIn(lesson.sections))) {
        expect(await repository.getItem(id)).toEqual(findRecord(lesson, id));
      }
    }
  });

  it("cannot be changed by whoever reads them", async () => {
    const lesson = await repository.getLesson(1);
    const frozen = (value: unknown): boolean => value === null || typeof value !== "object" || (Object.isFrozen(value) && Object.values(value).every(frozen));
    expect(frozen(lesson)).toBe(true);
  });
});

describe("translations", () => {
  it("replace only the texts they name, and keep the shape of the source", async () => {
    const json = fc.jsonValue({ maxDepth: 3 });
    await fc.assert(fc.property(json, fc.dictionary(fc.constantFrom("/a", "/0", "/a/0", "/b/title", ""), fc.string()), (source, strings) => {
      const result = applyOverlay(source, strings);
      const shape = (value: unknown): unknown => typeof value === "string" ? "text" : Array.isArray(value) ? value.map(shape)
        : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, child]) => [key, shape(child)])) : value;
      expect(shape(result)).toEqual(shape(source));
      expect(applyOverlay(source, {})).toEqual(source);
    }));
  });

  it("never change Chinese or pinyin in any lesson", async () => {
    const printed = (value: unknown, out: string[] = []): string[] => {
      if (value === null || typeof value !== "object") return out;
      for (const [key, child] of Object.entries(value)) {
        if (typeof child === "string" && /^(?:id|hanzi|zh|pinyin|.*_zh|.*_pinyin)$/.test(key)) out.push(`${key}:${child}`);
        else printed(child, out);
      }
      return out;
    };
    for (const lesson of lessons) {
      const translated = await repository.getLesson(lesson.lesson_number, "id");
      const english = await repository.getLesson(lesson.lesson_number);
      expect(printed(translated)).toEqual(printed(english));
    }
  });
});

describe("search", () => {
  type Hit = { id: string; hanzi: string; source_occurrences: { id: string }[] };
  let words: { id: string; hanzi: string; pinyin: string; lesson_number: number }[];
  beforeAll(async () => {
    words = (await repository.index("vocabulary")) as never;
  });

  it("finds every word of the book by its Hanzi, its pinyin and its pinyin without marks", async () => {
    const missed: string[] = [];
    for (const word of words) {
      const bare = word.pinyin?.normalize("NFD").replace(/[\u0300\u0301\u0304\u030c]/gu, "").normalize("NFC");
      for (const query of [word.hanzi, word.pinyin, bare]) {
        if (!query) continue;
        const hits = (await repository.search("vocabulary", query, word.lesson_number, 50)) as unknown as Hit[];
        if (!hits.some((hit) => hit.source_occurrences.some(({ id }) => id === word.id))) missed.push(`${word.id} ${query}`);
      }
    }
    expect(missed).toEqual([]);
  }, 60_000);

  it("groups repeats without losing or doubling one, within the limit", async () => {
    await fc.assert(fc.asyncProperty(fc.constantFrom("你", "a", "shi", "是", "to", "e"), fc.integer({ min: 1, max: 50 }), fc.constantFrom("en", "id"), async (query, limit, locale) => {
      const hits = (await repository.search("vocabulary", query, undefined, limit, "all", false, locale as never)) as unknown as Hit[];
      expect(hits.length).toBeLessThanOrEqual(limit);
      const occurrences = hits.flatMap((hit) => hit.source_occurrences.map(({ id }) => id));
      expect(new Set(occurrences).size).toBe(occurrences.length);
      for (const hit of hits) expect(hit.source_occurrences[0].id).toBe(hit.id);
      const everything = (await repository.search("all", query, undefined, limit, "all", false, locale as never)) as unknown as Hit[];
      expect(everything.length).toBeLessThanOrEqual(limit);
    }), { numRuns: 60 });
  }, 60_000);

  it("takes any text as a query", async () => {
    await fc.assert(fc.asyncProperty(fc.string({ maxLength: 20 }), fc.boolean(), async (query, whole) => {
      await expect(repository.search("all", query, undefined, 5, "all", whole)).resolves.toBeDefined();
    }), { numRuns: 60 });
  }, 60_000);
});

describe("lessons to explore on Home", () => {
  it("are the nearest others, in order, without the current one", () => {
    for (let count = 0; count <= 20; count++) {
      const list = Array.from({ length: count }, (_, index) => index);
      for (let current = -1; current <= count; current++) {
        for (let size = 0; size <= 5; size++) {
          const shown = exploreWindow(list, current, size);
          const valid = current >= 0 && current < count && size >= 1;
          expect(shown.length).toBe(valid ? Math.min(size, count - 1) : 0);
          expect(shown).not.toContain(current);
          expect(shown).toEqual([...new Set(shown)].sort((a, b) => a - b));
          if (valid) for (let ahead = 1; ahead <= size && current + ahead < count; ahead++) expect(shown).toContain(current + ahead);
        }
      }
    }
  });
});
