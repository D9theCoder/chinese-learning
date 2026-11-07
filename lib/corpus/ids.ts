/**
 * The canonical ID grammar of the textbook with lesson routes. Every record ID
 * starts with the book prefix; lesson records continue with `-lNN-`.
 */
export const lessonBookId = "dc2-ec1";

const prefix = lessonBookId;
const canonical = new RegExp(`^${prefix}-[a-z0-9-]+$`);
const lessonNumberPattern = new RegExp(`^${prefix}-l(\\d{2})(?:-|$)`);

/** Shapes accepted by the corpus record routes. */
export const recordIdPatterns = {
  item: new RegExp(`^${prefix}-l\\d{2}-[a-z0-9]{1,30}$`),
  section: new RegExp(`^${prefix}-l\\d{2}-s\\d{2}$`),
  exercise: new RegExp(`^${prefix}-l\\d{2}-(?:ex|pe)\\d{2}$`),
  appendix: new RegExp(`^${prefix}-app-[a-z0-9-]{1,60}$`),
};

export function isCanonicalId(value: string) {
  return canonical.test(value);
}

/** The lesson a lesson, section or item ID belongs to, or null for other IDs. */
export function lessonNumberOf(id: string): number | null {
  const match = lessonNumberPattern.exec(id);
  return match ? Number(match[1]) : null;
}

/** The lesson page scrolled to one record in its source view. */
export function lessonSourceHref(lessonNumber: number, recordId: string) {
  return `/lessons/${lessonNumber}?view=source#source-${encodeURIComponent(recordId)}`;
}

/** Lesson numbers as they appear in routes and query strings: 1–99, no leading zero. */
export function parseLessonNumber(value: string | null | undefined): number | null {
  return value && /^[1-9]\d?$/.test(value) ? Number(value) : null;
}

export function lessonIdFor(lessonNumber: number) {
  return `${prefix}-l${String(lessonNumber).padStart(2, "0")}`;
}
