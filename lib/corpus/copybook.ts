import { object, records, text } from "./content";
import type { LessonCorpus } from "./lesson.generated";

const HAN = /\p{Script=Han}/u;

export type OpeningWord = { hanzi: string; pinyin: string | null; meaning: string | null };
export type CopybookLesson = {
  id: string;
  number: number;
  characters: string;
  /** The first short word the lesson teaches: what Home offers to trace when no review is due. */
  opening: OpeningWord | null;
};
export type CopybookLevel = { level: number; lessons: CopybookLesson[] };

/** The words a lesson teaches, in printed order. */
export function lessonWords(lesson: Pick<LessonCorpus, "sections">): string[] {
  return lesson.sections
    .filter((section) => section.type === "vocabulary")
    .flatMap((section) => records(section.content.entries).map((entry) => text(entry.hanzi)))
    .filter((word): word is string => Boolean(word));
}

/** Longer words are phrases; two characters are what the Home page can show large. */
const SHORT = 2;

function openingWord(lesson: Pick<LessonCorpus, "sections">): OpeningWord | null {
  for (const section of lesson.sections) {
    if (section.type !== "vocabulary") continue;
    for (const entry of records(section.content.entries)) {
      const hanzi = text(entry.hanzi);
      if (!hanzi || Array.from(hanzi).length > SHORT || !Array.from(hanzi).every((character) => HAN.test(character))) continue;
      return { hanzi, pinyin: text(entry.pinyin) ?? null, meaning: text(object(entry.definitions).en) ?? null };
    }
  }
  return null;
}

/** One book as a page of characters: each appears once, in the lesson that teaches it first. */
export function copybookLessons(lessons: readonly Pick<LessonCorpus, "id" | "lesson_number" | "sections">[]): CopybookLesson[] {
  const seen = new Set<string>();
  return lessons.map((lesson) => {
    let characters = "";
    for (const character of lessonWords(lesson).join("")) {
      if (!HAN.test(character) || seen.has(character)) continue;
      seen.add(character);
      characters += character;
    }
    return { id: lesson.id, number: lesson.lesson_number, characters, opening: openingWord(lesson) };
  });
}
