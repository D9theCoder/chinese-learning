/**
 * The canonical ID grammar of the textbooks with lesson routes. Every record ID
 * starts with its book's ID; lesson records continue with `-lNN-`. Browser code
 * reads this list, so it repeats the manifest's books in manifest order (a unit
 * test keeps the two equal).
 */
export const lessonBookIds = ["dc2-ec1", "hsk2-course", "hsk3-course"] as const;
export type LessonBookId = (typeof lessonBookIds)[number];

/** The first book. It owns the plain `/lessons/7` addresses, the quiz bank and the published Express planet. */
export const lessonBookId: LessonBookId = lessonBookIds[0];

const books = lessonBookIds.join("|");
const canonical = new RegExp(`^(${books})-[a-z0-9-]+$`);
const lessonIdPattern = new RegExp(`^((?:${books})-l(\\d{2}))(?:-|$)`);

/** Shape accepted by the corpus record route: a lesson, section, exercise or item ID. */
export const itemIdPattern = new RegExp(`^(?:${books})-l\\d{2}-[a-z0-9]{1,30}$`);

export function isCanonicalId(value: string) {
  return canonical.test(value);
}

/** The book a canonical ID belongs to, or null for other IDs. */
export function bookIdOf(id: string): LessonBookId | null {
  return (canonical.exec(id)?.[1] as LessonBookId | undefined) ?? null;
}

/** The lesson a lesson, section or item ID belongs to, or null for other IDs. */
export function lessonIdOf(id: string): string | null {
  return lessonIdPattern.exec(id)?.[1] ?? null;
}

/** Like `lessonIdOf`, but only the number, which repeats between books. */
export function lessonNumberOf(id: string): number | null {
  const match = lessonIdPattern.exec(id);
  return match ? Number(match[2]) : null;
}

export function lessonIdFor(lessonNumber: number, bookId: string = lessonBookId) {
  return `${bookId}-l${String(lessonNumber).padStart(2, "0")}`;
}

/** Sorts lessons of every book: book order first, then lesson number. */
export function lessonRank(id: string): number {
  const book = bookIdOf(id);
  const number = lessonNumberOf(id);
  return book === null || number === null
    ? Number.MAX_SAFE_INTEGER
    : lessonBookIds.indexOf(book) * 100 + number;
}

/** The lesson page of a lesson, section or item ID: `/lessons/7` for the first book, `/lessons/hsk2-course-l07` for the others. */
export function lessonPath(id: string) {
  const lessonId = lessonIdOf(id);
  if (!lessonId) return "/lessons";
  return `/lessons/${bookIdOf(lessonId) === lessonBookId ? lessonNumberOf(lessonId) : lessonId}`;
}

/** The lesson page scrolled to one record in its source view. */
export function lessonSourceHref(recordId: string) {
  return `${lessonPath(recordId)}?view=source#source-${encodeURIComponent(recordId)}`;
}

/** Lesson numbers as they appear in routes and query strings: 1–99, no leading zero. */
export function parseLessonNumber(value: string | null | undefined): number | null {
  return value && /^[1-9]\d?$/.test(value) ? Number(value) : null;
}

/** Reads the lesson part of `/lessons/<slug>` or `?lesson=<slug>`; each lesson has exactly one slug. */
export function parseLessonSlug(value: string | null | undefined): string | null {
  const number = parseLessonNumber(value);
  if (number !== null) return lessonIdFor(number);
  return value && lessonIdOf(value) === value && bookIdOf(value) !== lessonBookId ? value : null;
}
