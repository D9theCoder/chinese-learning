import grammarAssignments from "./curation/grammar.json";
import type { GrammarCategory } from "./types";
import { bookIdOf, lessonBookId } from "@/lib/corpus/ids";

const categoryById = new Map<string, GrammarCategory>(
  (grammarAssignments as { pointId: string; category: GrammarCategory }[]).map((item) => [item.pointId, item.category]),
);

/** The Express Learn grammar detail for a corpus grammar point, if it is curated. */
export function grammarDetailHref(pointId: string, bookId = bookIdOf(pointId) ?? lessonBookId) {
  const category = categoryById.get(pointId);
  return category ? `/express/grammar/${category}/${pointId}?book=${encodeURIComponent(bookId)}` : null;
}
