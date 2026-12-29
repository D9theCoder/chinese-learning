import type { Params } from "@/lib/i18n";
import { bookIdOf, lessonNumberOf, type LessonBookId } from "@/lib/corpus/ids";

/** The HSK level each textbook is read under. A level can hold readable lessons
 * before its Express planet is published. */
const hskLevels: Record<LessonBookId, number> = {
  "dc2-ec1": 1,
  "hsk2-course": 2,
  "hsk3-course": 3,
};

export function hskLevelOf(id: string): number | null {
  const book = bookIdOf(id) ?? bookIdOf(`${id}-l01`);
  return book ? hskLevels[book] : null;
}

type Translate = (text: string, params?: Params) => string;

/** "HSK 2 · Lesson 7" for any record ID: lesson numbers repeat between books,
 * so a screen that mixes books always names the level. */
export function lessonLabel(t: Translate, id: string): string {
  const number = lessonNumberOf(id);
  const level = hskLevelOf(id);
  if (number === null || level === null) return "";
  return `${t("HSK {level}", { level })} · ${t("Lesson {number}", { number })}`;
}
