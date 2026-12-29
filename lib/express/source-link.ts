import type { Locator } from "./types";
import { lessonIdOf, lessonSourceHref } from "@/lib/corpus/ids";

/** The textbook place of one entry, or null for a book without lesson routes. */
export function sourceLink(locator: Pick<Locator, "itemId">) {
  return lessonIdOf(locator.itemId) ? lessonSourceHref(locator.itemId) : null;
}
