import { object, text, type SourceObject } from "@/lib/corpus/content";
import type { Section } from "@/lib/corpus/lesson.generated";

export const VOCAB_SLIDE_SIZE = 5;
export const DIALOGUE_SLIDE_SIZE = 2;
export const QUESTION_SLIDE_SIZE = 3;
export const ACTIVITY_SLIDE_SIZE = 2;
export const PRACTICE_CHAR_SLIDE_SIZE = 8;

export type LessonSlide = {
  /** DOM id of the slide element; matches `section.id` for part 0 so section anchors resolve directly. */
  id: string;
  sectionId: string;
  sectionOrder: number;
  partIndex: number;
  partCount: number;
  /** Shallow copy of the canonical section whose `content` holds only this slide's slice. */
  section: Section;
  /** Parent section audio metadata, preserved on continuation slides for listening sections. */
  sectionAudio?: SourceObject;
  /** Fragment IDs (with and without `source-` prefix) located on this slide. */
  anchorIds: string[];
};

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  if (items.length <= size) return [items.slice()];
  const groups: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    groups.push(items.slice(index, index + size));
  }
  return groups;
}

function omitKeys(source: SourceObject, keys: readonly string[]): SourceObject {
  const blocked = new Set(keys);
  return Object.fromEntries(Object.entries(source).filter(([key]) => !blocked.has(key)));
}

function collectAnchorIds(value: unknown, target: Set<string>) {
  if (Array.isArray(value)) {
    for (const item of value) collectAnchorIds(item, target);
    return;
  }
  if (value === null || typeof value !== "object") return;
  const record = value as SourceObject;
  const id = text(record.id);
  if (id) {
    target.add(id);
    target.add(`source-${id}`);
  }
  for (const child of Object.values(record)) collectAnchorIds(child, target);
}

function makeContentSlices(section: Section): SourceObject[] {
  const content = object(section.content);
  switch (section.type) {
    case "vocabulary": {
      const entries = Array.isArray(content.entries) ? content.entries : [];
      if (entries.length <= VOCAB_SLIDE_SIZE) return [content];
      const base = omitKeys(content, ["entries"]);
      return chunkArray(entries, VOCAB_SLIDE_SIZE).map((chunk, index) =>
        index === 0 ? { ...base, entries: chunk } : { entries: chunk },
      );
    }
    case "text": {
      const lines = Array.isArray(content.lines) ? content.lines : [];
      const questions = Array.isArray(content.comprehension_questions)
        ? content.comprehension_questions
        : [];
      const lineChunks = lines.length ? chunkArray(lines, DIALOGUE_SLIDE_SIZE) : [];
      const questionChunks = questions.length
        ? chunkArray(questions, QUESTION_SLIDE_SIZE)
        : [];
      if (lineChunks.length <= 1 && questionChunks.length === 0) return [content];
      if (lineChunks.length === 0 && questionChunks.length <= 1) return [content];
      const base = omitKeys(content, ["lines", "comprehension_questions"]);
      const slices: SourceObject[] = [];
      lineChunks.forEach((chunk, index) => {
        slices.push(index === 0 ? { ...base, lines: chunk } : { lines: chunk });
      });
      questionChunks.forEach((chunk, index) => {
        const needsBase = slices.length === 0 && index === 0;
        slices.push(
          needsBase
            ? { ...base, comprehension_questions: chunk }
            : { comprehension_questions: chunk },
        );
      });
      return slices.length ? slices : [content];
    }
    case "phonetics": {
      const exercises = Array.isArray(content.exercises) ? content.exercises : [];
      if (exercises.length > 1) {
        const base = omitKeys(content, ["exercises"]);
        return exercises.map((exercise, index) =>
          index === 0 ? { ...base, exercises: [exercise] } : { exercises: [exercise] },
        );
      }
      const listKey = (["notes", "rules"] as const).find(
        (key) => Array.isArray(content[key]) && (content[key] as unknown[]).length > 2,
      );
      if (listKey) {
        const items = content[listKey] as unknown[];
        const base = omitKeys(content, [listKey]);
        return chunkArray(items, 2).map((chunk, index) =>
          index === 0 ? { ...base, [listKey]: chunk } : { [listKey]: chunk },
        );
      }
      return [content];
    }
    case "grammar": {
      const points = Array.isArray(content.points) ? content.points : [];
      if (points.length <= 1) return [content];
      const base = omitKeys(content, ["points"]);
      return points.map((point, index) =>
        index === 0 ? { ...base, points: [point] } : { points: [point] },
      );
    }
    case "exercise": {
      const exercises = Array.isArray(content.exercises) ? content.exercises : [];
      if (exercises.length <= 1) return [content];
      const base = omitKeys(content, ["exercises"]);
      return exercises.map((exercise, index) =>
        index === 0 ? { ...base, exercises: [exercise] } : { exercises: [exercise] },
      );
    }
    case "classroom_activity": {
      const listKey = (["activities", "drills"] as const).find(
        (key) => Array.isArray(content[key]) && (content[key] as unknown[]).length > ACTIVITY_SLIDE_SIZE,
      );
      if (listKey) {
        const items = content[listKey] as unknown[];
        const base = omitKeys(content, [listKey]);
        return chunkArray(items, ACTIVITY_SLIDE_SIZE).map((chunk, index) =>
          index === 0 ? { ...base, [listKey]: chunk } : { [listKey]: chunk },
        );
      }
      return [content];
    }
    case "character_writing": {
      const practice = Array.isArray(content.practice_characters)
        ? content.practice_characters
        : [];
      if (!practice.length) return [content];
      const rest = omitKeys(content, ["practice_characters"]);
      const hasContext = Object.keys(rest).length > 0;
      if (!hasContext && practice.length <= PRACTICE_CHAR_SLIDE_SIZE) return [content];
      const slices: SourceObject[] = [];
      if (hasContext) slices.push(rest);
      for (const chunk of chunkArray(practice, PRACTICE_CHAR_SLIDE_SIZE)) {
        slices.push({ practice_characters: chunk });
      }
      return slices;
    }
    case "summary":
    case "other": {
      const listKey = (["expressions", "items", "notes"] as const).find(
        (key) => Array.isArray(content[key]) && (content[key] as unknown[]).length > 4,
      );
      if (listKey) {
        const items = content[listKey] as unknown[];
        const base = omitKeys(content, [listKey]);
        return chunkArray(items, 3).map((chunk, index) =>
          index === 0 ? { ...base, [listKey]: chunk } : { [listKey]: chunk },
        );
      }
      return [content];
    }
    default:
      return [content];
  }
}

/** Splits canonical sections into paged slides in exact source order without dropping, merging, or reordering items. */
export function buildLessonSlides(sections: readonly Section[]): LessonSlide[] {
  const slides: LessonSlide[] = [];
  for (const section of sections) {
    const contentSlices = makeContentSlices(section);
    const parentAudio =
      section.content &&
      typeof section.content.audio === "object" &&
      section.content.audio !== null &&
      !Array.isArray(section.content.audio)
        ? (section.content.audio as SourceObject)
        : undefined;
    contentSlices.forEach((content, partIndex) => {
      const id = partIndex === 0 ? section.id : `${section.id}--${partIndex + 1}`;
      const anchors = new Set<string>([id]);
      if (partIndex === 0) anchors.add(section.id);
      collectAnchorIds(content, anchors);
      slides.push({
        id,
        sectionId: section.id,
        sectionOrder: section.order,
        partIndex,
        partCount: contentSlices.length,
        section: { ...section, content },
        sectionAudio: parentAudio,
        anchorIds: [...anchors],
      });
    });
  }
  return slides;
}

/** Finds the slide whose DOM id or contained source record matches the given URL fragment. */
export function findSlideForFragment(
  slides: readonly LessonSlide[],
  rawFragment: string,
): LessonSlide | undefined {
  const cleaned = rawFragment.startsWith("#") ? rawFragment.slice(1) : rawFragment;
  if (!cleaned) return undefined;
  let id = cleaned;
  try {
    id = decodeURIComponent(cleaned);
  } catch {
    // Keep raw fragment if malformed.
  }
  return (
    slides.find((slide) => slide.id === id || slide.anchorIds.includes(id)) ??
    slides.find((slide) => slide.sectionId === id)
  );
}

export function findSlideForSection(
  slides: readonly LessonSlide[],
  sectionId: string,
): LessonSlide | undefined {
  return slides.find((slide) => slide.sectionId === sectionId && slide.partIndex === 0);
}
