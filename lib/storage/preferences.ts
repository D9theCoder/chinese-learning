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
  /** Pinyin tone colours; on by default. */
  toneColors: boolean;
  /** Lesson links reopen the last section studied; on by default. */
  resumeLessons: boolean;
  /** Characters to finish each day. */
  writingGoal: WritingGoal;
  /** The daily fun fact on Home and Express Learn; on by default. */
  funFact: boolean;
  /** Play a word when its sheet opens; off by default. */
  autoPlayWord: boolean;
  /** Confetti and icon gestures; the OS reduced-motion setting always wins. */
  celebrations: Celebrations;
  /** Synthesised sound effects in the Express world player; on by default. */
  soundEffects: boolean;
  /** ISO time before which Ge-chan's fun fact stays away; per device, not backed up. An older local date string counts as already past. */
  funFactSeen: string;
};
export type PreferenceId = keyof PreferenceValues;
export const writingGoals = [3, 5, 10] as const;
export type WritingGoal = (typeof writingGoals)[number];
export const celebrationLevels = ["full", "subtle", "off"] as const;
export type Celebrations = (typeof celebrationLevels)[number];

/** Keys a backup carries; any other stored row stays on its device. "outline" is a
 * retired writing toggle that older backups still contain, and "viewMode" and
 * "lessonView" are what `readerLayout` was saved as before. */
export const backupPreferenceIds = [
  "pinyin",
  "meanings",
  "fontSize",
  "readerLayout",
  "viewMode",
  "lessonView",
  "quiz-setup",
  "outline",
  "toneColors",
  "resumeLessons",
  "writingGoal",
  "funFact",
  "autoPlayWord",
  "celebrations",
  "soundEffects",
] as const;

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

/** Every app preference with its default applied; a stored value of the wrong
 * shape (an old or hand-edited backup) falls back to the default. */
export type AppPreferences = ReadingPreferences & {
  toneColors: boolean;
  resumeLessons: boolean;
  writingGoal: WritingGoal;
  funFact: boolean;
  autoPlayWord: boolean;
  celebrations: Celebrations;
  soundEffects: boolean;
};

export function resolvePreferences(read: (id: string) => unknown): AppPreferences {
  const goal = read("writingGoal");
  const celebrations = read("celebrations");
  return {
    pinyin: read("pinyin") !== false,
    meanings: read("meanings") !== false,
    fontSize: read("fontSize") === "large" ? "large" : "regular",
    readerLayout: mapLegacyViewMode(read("readerLayout") ?? read("viewMode") ?? read("lessonView")),
    toneColors: read("toneColors") !== false,
    resumeLessons: read("resumeLessons") !== false,
    writingGoal: writingGoals.find((value) => value === goal) ?? 5,
    funFact: read("funFact") !== false,
    autoPlayWord: read("autoPlayWord") === true,
    celebrations: celebrationLevels.find((value) => value === celebrations) ?? "full",
    soundEffects: read("soundEffects") !== false,
  };
}

/** All preferences with defaults; undefined while loading. */
export function useAppPreferences(): AppPreferences | undefined {
  const rows = useLiveQuery(async () => {
    try {
      return await db.preferences.toArray();
    } catch {
      return [];
    }
  });
  if (!rows) return undefined;
  return resolvePreferences((id) => rows.find((row) => String(row.id) === id)?.value);
}

/** Reading preferences with their defaults; undefined while loading. */
export function useReadingPreferences(): ReadingPreferences | undefined {
  const rows = useLiveQuery(() => db.preferences.toArray());
  if (!rows) return undefined;
  const { pinyin, meanings, fontSize, readerLayout } = resolvePreferences(
    (id) => rows.find((row) => String(row.id) === id)?.value,
  );
  return { pinyin, meanings, fontSize, readerLayout };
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
