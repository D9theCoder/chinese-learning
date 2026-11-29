/**
 * Which planets wear painted art (owner, 2026-11-29: every chapter its own
 * painted look within its world), and where a chapter's files are. Client-safe
 * and free of PixiJS and three.js. The files are packed by
 * `scripts/art/h3_colab/pack_chapters.py`.
 */
export const paintedPlanets: ReadonlySet<string> = new Set(["hsk-1", "hsk-2", "hsk-3", "hsk-4", "hsk-5"]);

/** `hsk-1-r03` or `r03` -> `r03`; null for a key that names no chapter. */
export const chapterOf = (key: string) => /(?:^|-)(r\d{2,3})$/.exec(key)?.[1] ?? null;

/** What a world's chapters share: pads, lanterns, path, small scenery and the map. */
export const sharedArt = (planetId: string) => `/world/painted/${planetId}/shared`;

/** One chapter's own ground, landmark, houses, boss and backdrop. */
export const chapterArt = (planetId: string, chapter: string) => `/world/painted/${planetId}/${chapter}`;

export type BossArt = "boss" | "boss-calm" | "boss-shadow";

export const bossArt = (planetId: string, chapter: string, which: BossArt) => `${chapterArt(planetId, chapter)}/${which}.webp`;

export const backdropArt = (planetId: string, chapter: string) => `${chapterArt(planetId, chapter)}/backdrop.webp`;
