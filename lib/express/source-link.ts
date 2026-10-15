import type { Locator } from "./types";

/** Existing lesson routes belong to dc2-ec1. Never misroute a later book. */
export function sourceLink(locator: Pick<Locator, "bookId" | "lessonNumber" | "sectionId">) {
  return locator.bookId === "dc2-ec1"
    ? `/lessons/${locator.lessonNumber}?view=source#${encodeURIComponent(locator.sectionId)}`
    : null;
}
