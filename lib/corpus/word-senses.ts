import type { SourceObject } from "./content";

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const label = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

/** One sense as the source prints it: part of speech, then its meaning. */
function senseLabel(entry: SourceObject) {
  const meaning = label(record(entry.definitions).en);
  if (!meaning) return null;
  const parts = list(entry.part_of_speech).filter((part): part is string => typeof part === "string");
  return parts.length ? `${parts.join(", ")} ${meaning}` : meaning;
}

/** Search presents one row per word. The source can list the same word more
 * than once with different senses (工作 as a noun in one lesson and a verb in
 * another); the repository keeps those records apart, and this joins them for
 * display so a search does not look like it returned duplicates. Every sense,
 * part of speech and source occurrence is kept; nothing is invented. */
export function mergeWordSenses<T extends SourceObject>(entries: T[]): T[] {
  const words = new Map<string, T[]>();
  for (const entry of entries) {
    const hanzi = label(entry.hanzi);
    const key = hanzi ? `${hanzi}\u0000${label(entry.pinyin) ?? ""}` : `id:${String(entry.id)}`;
    words.set(key, [...(words.get(key) ?? []), entry]);
  }
  return [...words.values()].map((senses) => {
    if (senses.length === 1) return senses[0];
    const [first] = senses;
    const meanings = [...new Set(senses.map(senseLabel).filter((sense): sense is string => sense !== null))];
    const unique = (field: string) => [...new Set(senses.flatMap((sense) => list(sense[field]).map((item) => JSON.stringify(item))))].map((item) => JSON.parse(item) as unknown);
    return {
      ...first,
      definitions: meanings.length ? { ...record(first.definitions), en: meanings.join("; ") } : first.definitions,
      part_of_speech: unique("part_of_speech"),
      measure_words: unique("measure_words"),
      source_occurrences: senses.flatMap((sense) => list(sense.source_occurrences)),
    } as T;
  });
}
