"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./db.client";

/** Layout of the canonical lesson reader: paged slides (default) or full scrolling page. */
export type ReaderLayout = "paged" | "full";

/** Maps legacy Learning / Original source view modes and layout values onto the two reader layouts. */
export function mapLegacyViewMode(value: unknown): ReaderLayout {
  if (value === "source" || value === "full") return "full";
  return "paged";
}

/** Every preference this app stores on the device, with the value it holds. */
type PreferenceValues = {
  pinyin: boolean;
  meanings: boolean;
  fontSize: "regular" | "large";
  readerLayout: ReaderLayout;
  "quiz-setup": string;
};
export type PreferenceId = keyof PreferenceValues;

/** Keys a backup may carry. "outline" is a retired writing toggle that older backups still contain. */
export const backupPreferenceIds = ["pinyin", "meanings", "fontSize", "readerLayout", "quiz-setup", "outline"] as const;

export function savePreference<K extends PreferenceId>(id: K, value: PreferenceValues[K]) {
  return db.preferences.put({ id, value });
}

export async function readPreference<K extends PreferenceId>(id: K): Promise<PreferenceValues[K] | undefined> {
  return (await db.preferences.get(id))?.value as PreferenceValues[K] | undefined;
}

export type ReadingPreferences = {
  pinyin: boolean;
  meanings: boolean;
  fontSize: PreferenceValues["fontSize"];
  readerLayout: ReaderLayout;
};

/** Reading preferences with their defaults; undefined while loading. */
export function useReadingPreferences(): ReadingPreferences | undefined {
  const rows = useLiveQuery(() => db.preferences.toArray());
  if (!rows) return undefined;
  const value = (id: string) => rows.find((row) => String(row.id) === id)?.value;
  return {
    pinyin: value("pinyin") !== false,
    meanings: value("meanings") !== false,
    fontSize: value("fontSize") === "large" ? "large" : "regular",
    readerLayout: mapLegacyViewMode(value("readerLayout") ?? value("viewMode") ?? value("lessonView")),
  };
}

/** Classes that apply reading preferences to a study surface. */
export function readingClasses(preferences: Omit<ReadingPreferences, "readerLayout"> | undefined) {
  return [
    preferences?.pinyin === false ? "hide-pinyin" : "",
    preferences?.meanings === false ? "hide-meanings" : "",
    preferences?.fontSize === "large" ? "font-large" : "",
  ]
    .filter(Boolean)
    .join(" ");
}
