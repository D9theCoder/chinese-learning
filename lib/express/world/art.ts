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

/** Ge-chan's puppet; its manifest names the two pictures (a unit test keeps them equal). */
export const geChanArt = {
  manifest: "/world/cast/ge-chan-puppet.json",
  image: "/world/cast/ge-chan-puppet.webp",
  faceAtlas: "/world/models/ge-chan-face-atlas.png",
} as const;

/** The files a screen paints with: a chapter's trail, a world's map or a lesson's backdrop. */
export function screenArt(screen: { kind: "map" | "trail" | "lesson"; planetId: string; chapter?: string }): string[] {
  const { kind, planetId, chapter } = screen;
  if (!paintedPlanets.has(planetId)) return [];
  const shared = sharedArt(planetId);
  if (kind === "lesson") return chapter ? [backdropArt(planetId, chapter)] : [];
  const own = kind === "map"
    ? [`${shared}/map.json`, `${shared}/map.webp`, `${shared}/water.webp`]
    : chapter ? ["atlas.json", "atlas.webp", "ground.webp"].map((file) => `${chapterArt(planetId, chapter)}/${file}`) : [];
  return own.length ? [`${shared}/atlas.json`, `${shared}/atlas.webp`, `${shared}/path.webp`, ...own, ...Object.values(geChanArt)] : [];
}
