import type { WorldAttempt, WorldNodeRecord } from "@/lib/storage/db.client";
import { regionNodes } from "./planets";
import type { Planet, WorldNode } from "./types";
import { passesBoss } from "./scoring";
import { bestStars, starsOf, type Stars } from "./stars";

/** Where a node lives; enough to key a progress row. */
export type NodeAddress = { id: string; planetId: string; regionId: string };

/** G2: a published planet is fully open, with no order to follow; a locked one cannot be entered. */
export const isPlanetOpen = (planet: Pick<Planet, "status">) => planet.status === "published";

/** Level done (G6 of the plan): the learner reached the last step. Replays keep it done and keep the best stars. */
export function markLevelDone(previous: WorldNodeRecord | undefined, node: NodeAddress, now: string, earned: Stars = 1): WorldNodeRecord {
  return { id: node.id, planetId: node.planetId, regionId: node.regionId, kind: "level", done: true, stars: bestStars(previous?.stars, earned), attempts: (previous?.attempts ?? 0) + 1, updatedAt: now };
}

/** Folds a finished paper into its node: attempts count up and only the best score is kept (G4). */
export function recordAttempt(previous: WorldNodeRecord | undefined, attempt: Pick<WorldAttempt, "nodeId" | "planetId" | "regionId" | "kind" | "score" | "finishedAt">): WorldNodeRecord {
  return {
    id: attempt.nodeId, planetId: attempt.planetId, regionId: attempt.regionId, kind: attempt.kind,
    bestScore: Math.max(previous?.bestScore ?? 0, attempt.score),
    attempts: (previous?.attempts ?? 0) + 1,
    updatedAt: attempt.finishedAt,
  };
}

/** G5: "cleared" at the pass mark, "not-defeated" after a failed try, "untried" before the first. */
export type BossStatus = "untried" | "not-defeated" | "cleared";
export function bossStatus(record: WorldNodeRecord | undefined): BossStatus {
  if (!record?.attempts) return "untried";
  return passesBoss(record.bestScore ?? 0) ? "cleared" : "not-defeated";
}

export type NodeView =
  | { node: Extract<WorldNode, { kind: "level" }>; done: boolean; stars: 0 | Stars }
  | { node: Extract<WorldNode, { kind: "assessment" }>; bestScore: number | null }
  | { node: Extract<WorldNode, { kind: "boss" }>; status: BossStatus; bestScore: number | null };

export type RegionProgress = {
  nodes: NodeView[];
  levelsDone: number;
  levelsTotal: number;
  boss: BossStatus;
  /** G5: the region is cleared when its boss best score is at the pass mark. Assessments never count. */
  cleared: boolean;
};

/** Progress of one region from its level count and the stored node rows. */
export function regionProgress(regionId: string, levelCount: number, records: ReadonlyMap<string, WorldNodeRecord>): RegionProgress {
  const nodes: NodeView[] = regionNodes(regionId, levelCount).map((node): NodeView => {
    const record = records.get(node.id);
    if (node.kind === "level") return { node, done: record?.done === true, stars: starsOf(record) };
    if (node.kind === "assessment") return { node, bestScore: record?.attempts ? record.bestScore ?? 0 : null };
    return { node, status: bossStatus(record), bestScore: record?.attempts ? record.bestScore ?? 0 : null };
  });
  const levels = nodes.filter((view): view is Extract<NodeView, { node: { kind: "level" } }> => view.node.kind === "level");
  const boss = nodes.find((view): view is Extract<NodeView, { node: { kind: "boss" } }> => view.node.kind === "boss");
  const status = boss?.status ?? "untried";
  return { nodes, levelsDone: levels.filter((view) => view.done).length, levelsTotal: levels.length, boss: status, cleared: status === "cleared" };
}

/** A planet is complete when every one of its regions is cleared. A planet with no regions is not complete. */
export function planetComplete(clearedRegions: readonly boolean[]): boolean {
  return clearedRegions.length > 0 && clearedRegions.every(Boolean);
}

/** Index rows by node id. */
export const indexNodes = (rows: readonly WorldNodeRecord[]) => new Map(rows.map((row) => [row.id, row]));
