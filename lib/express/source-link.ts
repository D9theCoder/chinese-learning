import type { Locator } from "./types";
import { lessonBookId, lessonSourceHref } from "@/lib/corpus/ids";

/** Only one book has lesson routes. Never misroute a later book. */
export function sourceLink(locator: Pick<Locator, "bookId" | "lessonNumber" | "itemId">) {
  return locator.bookId === lessonBookId
    ? lessonSourceHref(locator.lessonNumber, locator.itemId)
    : null;
}
