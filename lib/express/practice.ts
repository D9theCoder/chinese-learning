import type { LearningEntry } from "./types";
import type { CollectionPractice } from "@/lib/storage/db.client";
import { text } from "@/lib/corpus/content";

export function practiceEntries(entries: readonly LearningEntry[], limit: number) {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.locator.itemId)) return false;
    seen.add(entry.locator.itemId);
    return Boolean(text(entry.record.hanzi) || text(entry.record.topic_zh));
  }).slice(0, Math.max(1, Math.min(10, limit)));
}

export function resolvePractice(session: CollectionPractice, entries: readonly LearningEntry[], revision: string, expressRevision: string) {
  if (session.revision !== revision || session.expressRevision !== expressRevision) return null;
  const byId = new Map(entries.map((entry) => [entry.locator.itemId, entry]));
  const resolved = session.entryIds.map((id) => byId.get(id));
  return resolved.every((entry): entry is LearningEntry => Boolean(entry)) ? resolved : null;
}
