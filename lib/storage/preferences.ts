"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./db.client";

/** Every preference this app stores on the device, with the value it holds. */
type PreferenceValues = {
  pinyin: boolean;
  meanings: boolean;
  fontSize: "regular" | "large";
  "quiz-setup": string;
};
export type PreferenceId = keyof PreferenceValues;

/** Keys a backup may carry. "outline" is a retired writing toggle that older backups still contain. */
export const backupPreferenceIds = ["pinyin", "meanings", "fontSize", "quiz-setup", "outline"] as const;

export function savePreference<K extends PreferenceId>(id: K, value: PreferenceValues[K]) {
  return db.preferences.put({ id, value });
}

export async function readPreference<K extends PreferenceId>(id: K): Promise<PreferenceValues[K] | undefined> {
  return (await db.preferences.get(id))?.value as PreferenceValues[K] | undefined;
}

export type ReadingPreferences = { pinyin: boolean; meanings: boolean; fontSize: PreferenceValues["fontSize"] };

/** Reading preferences with their defaults; undefined while loading. */
export function useReadingPreferences(): ReadingPreferences | undefined {
  const rows = useLiveQuery(() => db.preferences.toArray());
  if (!rows) return undefined;
  const value = (id: PreferenceId) => rows.find((row) => row.id === id)?.value;
  return {
    pinyin: value("pinyin") !== false,
    meanings: value("meanings") !== false,
    fontSize: value("fontSize") === "large" ? "large" : "regular",
  };
}

/** Classes that apply reading preferences to a study surface. */
export function readingClasses(preferences: ReadingPreferences | undefined) {
  return [
    preferences?.pinyin === false ? "hide-pinyin" : "",
    preferences?.meanings === false ? "hide-meanings" : "",
    preferences?.fontSize === "large" ? "font-large" : "",
  ]
    .filter(Boolean)
    .join(" ");
}
