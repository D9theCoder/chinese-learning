import type { BookShape, Planet, PlanetConfig, RegionRef, WorldNode } from "./types";

/** An assessment follows every third level (G4). */
export const LEVELS_PER_ASSESSMENT = 3;

const pad = (value: number) => String(value).padStart(2, "0");

/** The URL and file segment of a region: order 3 -> `r03`. */
export const regionKey = (order: number) => `r${pad(order)}`;
/** `hsk-1` + 3 -> `hsk-1-r03`. */
export const regionId = (planetId: string, order: number) => `${planetId}-${regionKey(order)}`;
export const levelNodeId = (region: string, index: number) => `${region}-l${index}`;
export const assessmentNodeId = (region: string, index: number) => `${region}-a${index}`;
export const bossNodeId = (region: string) => `${region}-boss`;

/** Regions of one planet: its books' lessons in canonical order. A locked
 * planet has no regions even if books were listed. An unmounted book on a
 * published planet is a configuration error. */
export function deriveRegions(planet: PlanetConfig, books: readonly BookShape[]): RegionRef[] {
  if (planet.status !== "published") return [];
  const regions: RegionRef[] = [];
  for (const bookId of planet.bookIds) {
    const book = books.find((item) => item.id === bookId);
    if (!book) throw new Error(`Planet ${planet.id} references unmounted book ${bookId}`);
    for (const chapter of [...book.chapters].sort((a, b) => a.lessonNumber - b.lessonNumber)) {
      const order = regions.length + 1;
      regions.push({
        id: regionId(planet.id, order), planetId: planet.id, bookId,
        lessonId: chapter.lessonId, lessonNumber: chapter.lessonNumber, order,
      });
    }
  }
  return regions;
}

/** All planets in HSK order, each with its derived regions. */
export function buildPlanets(configs: readonly PlanetConfig[], books: readonly BookShape[]): Planet[] {
  const ids = new Set<string>();
  for (const config of configs) {
    if (ids.has(config.id)) throw new Error(`Duplicate planet ${config.id}`);
    ids.add(config.id);
  }
  return [...configs].sort((a, b) => a.hskLevel - b.hskLevel).map((config) => ({
    id: config.id, hskLevel: config.hskLevel, title: config.title, status: config.status,
    bookIds: [...config.bookIds], artId: config.artId, regions: deriveRegions(config, books),
  }));
}

/** The ordered path of a region with `levelCount` levels: an assessment after
 * every third level, then the boss. 5 levels read `L1 L2 L3 A1 L4 L5 BOSS` and
 * 6 read `L1 L2 L3 A1 L4 L5 L6 A2 BOSS`, as file 03 prints them. */
export function regionNodes(region: string, levelCount: number): WorldNode[] {
  if (!Number.isInteger(levelCount) || levelCount < 1) throw new Error("A region needs at least one level");
  const nodes: WorldNode[] = [];
  for (let index = 1; index <= levelCount; index++) {
    nodes.push({ kind: "level", id: levelNodeId(region, index), index });
    if (index % LEVELS_PER_ASSESSMENT === 0) {
      const assessment = index / LEVELS_PER_ASSESSMENT;
      nodes.push({ kind: "assessment", id: assessmentNodeId(region, assessment), afterLevel: index, index: assessment });
    }
  }
  nodes.push({ kind: "boss", id: bossNodeId(region) });
  return nodes;
}

/** The levels an assessment draws from: the (up to) three levels before it. */
export function assessmentLevels(afterLevel: number): number[] {
  return Array.from({ length: LEVELS_PER_ASSESSMENT }, (_, offset) => afterLevel - LEVELS_PER_ASSESSMENT + 1 + offset)
    .filter((level) => level >= 1);
}
