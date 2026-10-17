import { describe, expect, it } from "vitest";
import { practiceEntries, resolvePractice } from "@/lib/express/practice";
import type { LearningEntry } from "@/lib/express/types";

function entry(id: string, hanzi: string): LearningEntry {
  return { locator: { itemId: id } as LearningEntry["locator"], record: { id, hanzi }, group: "", source: {}, verification: {}, sourceHref: null, english: { text: "study", provenance: "source" }, aids: {} };
}
describe("bounded source-reference practice", () => {
  it("keeps source order, deduplicates IDs, excludes empty prompts and caps the set at ten", () => {
    const entries = Array.from({ length: 15 }, (_, i) => entry(`dc2-ec1-l04-v${i}`, "学"));
    expect(practiceEntries([entries[0], entries[0], entry("empty", ""), ...entries.slice(1)], 50).map((item) => item.locator.itemId)).toEqual(entries.slice(0, 10).map((item) => item.locator.itemId));
    expect(practiceEntries(entries, 5)).toHaveLength(5);
  });
  it("resolves saved canonical IDs only against matching corpus and curation revisions", () => {
    const item = entry("dc2-ec1-l04-v003", "学习");
    const session = { id: "/express/words/dc2-ec1/4", entryIds: [item.locator.itemId], revision: "a", expressRevision: "b", answers: [] as ("again" | "recalled")[], revealed: false, updatedAt: new Date().toISOString() };
    expect(resolvePractice(session, [item], "a", "b")).toEqual([item]);
    expect(resolvePractice(session, [item], "changed", "b")).toBeNull();
    expect(resolvePractice(session, [item], "a", "changed")).toBeNull();
    expect(resolvePractice(session, [], "a", "b")).toBeNull();
  });
});
