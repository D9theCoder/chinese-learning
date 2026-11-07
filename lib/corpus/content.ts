export type SourceObject = Record<string, unknown>;

export function object(value: unknown): SourceObject {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as SourceObject)
    : {};
}
export function records(value: unknown): SourceObject[] {
  return Array.isArray(value)
    ? value.filter(
        (entry): entry is SourceObject =>
          entry !== null && typeof entry === "object" && !Array.isArray(entry),
      )
    : [];
}
export function text(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
export function normalizePinyin(value: string) {
  return value
    .toLocaleLowerCase()
    .replace(/v/gu, "ü")
    .normalize("NFD")
    .replace(/\p{M}/gu, (mark) => (mark === "\u0308" ? mark : ""))
    .normalize("NFC");
}
export function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : [];
}
/** True for exactly one Chinese character. */
export function isHanzi(value: string): boolean {
  return /^\p{Script=Han}$/u.test(value);
}

export function characters(word: string): string[] {
  return [...new Set(Array.from(word).filter(isHanzi))];
}
export function findRecord(value: unknown, id: string): SourceObject | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const match = findRecord(item, id);
      if (match) return match;
    }
  } else if (value !== null && typeof value === "object") {
    const record = object(value);
    if (record.id === id) return record;
    for (const child of Object.values(record)) {
      const match = findRecord(child, id);
      if (match) return match;
    }
  }
  return null;
}
