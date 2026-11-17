import { seededRandom, shuffle } from "@/lib/random";
import { isListeningItem, type RegionContent, type RegionItem } from "./items";
import { assessmentLevels, assessmentNodeId, bossNodeId } from "./planets";
import { ASSESSMENT_PAPER_SIZE, BOSS_MIN_HANDWRITING, BOSS_MIN_LISTENING, BOSS_PAPER_SIZE } from "./rules";

/** The items of one assessment or boss attempt. Store it with the attempt so a
 * resume shows the same paper even if the authored pool is edited meanwhile. */
export type Paper = {
  kind: "assessment" | "boss";
  nodeId: string;
  seed: string;
  /** Hash of the pool the paper was drawn from; a mismatch means the content changed since. */
  contentRevision: string;
  itemIds: string[];
};

/** Short stable hash of a region's scored pool (FNV-1a over its JSON). */
export function contentRevision(region: Pick<RegionContent, "id" | "pool">): string {
  const text = JSON.stringify([region.id, region.pool]);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/** Takes up to `count` unused items, cycling through `levels` so every level
 * is represented before any level is repeated. */
function takeBalanced(candidates: readonly RegionItem[], levels: readonly number[], used: Set<string>, count: number): RegionItem[] {
  const picked: RegionItem[] = [];
  let progress = true;
  while (picked.length < count && progress) {
    progress = false;
    for (const level of levels) {
      if (picked.length >= count) break;
      const next = candidates.find((item) => !used.has(item.id) && item.levels.includes(level));
      if (next) { used.add(next.id); picked.push(next); progress = true; }
    }
  }
  return picked;
}

function build(region: RegionContent, kind: Paper["kind"], nodeId: string, seed: string, eligible: readonly RegionItem[], levels: readonly number[], size: number): Paper {
  if (eligible.length < size) throw new Error(`${nodeId}: ${eligible.length} items available, ${size} needed`);
  const random = seededRandom(`${region.id}|${nodeId}|${seed}`);
  const pool = shuffle(eligible, random);
  const used = new Set<string>();
  const chosen: RegionItem[] = [];
  const take = (items: RegionItem[]) => { for (const item of items) if (!used.has(item.id)) { used.add(item.id); chosen.push(item); } };
  if (kind === "boss") {
    take(pool.filter((item) => item.type === "handwriting").slice(0, BOSS_MIN_HANDWRITING));
    take(pool.filter(isListeningItem).slice(0, BOSS_MIN_LISTENING));
  }
  chosen.push(...takeBalanced(pool, levels, used, size - chosen.length));
  chosen.push(...pool.filter((item) => !used.has(item.id)).slice(0, size - chosen.length));
  return {
    kind, nodeId, seed, contentRevision: contentRevision(region),
    itemIds: shuffle(chosen, random).map((item) => item.id),
  };
}

/** A boss paper: the whole pool, balanced across the region's levels, with at
 * least one handwriting and two listening items, in seeded order. A retry uses
 * a new seed and so a new paper. */
export function bossPaper(region: RegionContent, seed: string): Paper {
  const levels = region.levels.map((level) => level.index);
  return build(region, "boss", bossNodeId(region.id), seed, region.pool, levels, BOSS_PAPER_SIZE);
}

/** The assessment after level `afterLevel`: items from the three levels before it. */
export function assessmentPaper(region: RegionContent, afterLevel: number, seed: string): Paper {
  const levels = assessmentLevels(afterLevel);
  const eligible = region.pool.filter((item) => item.levels.some((level) => levels.includes(level)));
  const index = Math.ceil(afterLevel / 3);
  return build(region, "assessment", assessmentNodeId(region.id, index), seed, eligible, levels, ASSESSMENT_PAPER_SIZE);
}

/** Resolves a stored paper against the current pool. Null when an item has
 * been removed or the content changed since the paper was drawn, so the caller
 * can restart the attempt rather than show a different paper. */
export function resolvePaper(region: RegionContent, paper: Paper): RegionItem[] | null {
  if (paper.contentRevision !== contentRevision(region)) return null;
  const byId = new Map(region.pool.map((item) => [item.id, item]));
  const items = paper.itemIds.map((id) => byId.get(id));
  return items.every((item): item is RegionItem => Boolean(item)) ? (items as RegionItem[]) : null;
}
