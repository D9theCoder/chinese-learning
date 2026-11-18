import { parseWorldPath, type WorldPath } from "@/lib/express/routes";
import type { NodeView, RegionProgress } from "@/lib/express/world/progress";

const nodeIdPattern = /^(hsk-[1-9]\d?)-(r\d{2,3})-(.+)$/u;

export function isLevelView(view: NodeView): view is Extract<NodeView, { node: { kind: "level" } }> {
  return view.node.kind === "level";
}

export function isAssessmentView(view: NodeView): view is Extract<NodeView, { node: { kind: "assessment" } }> {
  return view.node.kind === "assessment";
}

export function isBossView(view: NodeView): view is Extract<NodeView, { node: { kind: "boss" } }> {
  return view.node.kind === "boss";
}

/** Parses a persisted node ID such as `hsk-1-r04-l2` into a WorldPath route target. */
export function parseWorldNodeId(nodeId: string): WorldPath | null {
  const match = nodeIdPattern.exec(nodeId);
  if (!match) return null;
  return parseWorldPath([match[1], match[2], match[3]]);
}

/** Splits a planet's regions into concentric orbital rings (5 sectors per orbit). */
export function orbitChunks<T>(items: readonly T[], size = 5): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/** Highest scored assessment percentage in a region, or null if none attempted. */
export function maxAssessmentScore(progress: RegionProgress): number | null {
  const scores = progress.nodes
    .filter(isAssessmentView)
    .map((view) => view.bestScore)
    .filter((score): score is number => score !== null);
  return scores.length ? Math.max(...scores) : null;
}

/** Returns the first incomplete level in a region, or the boss node when all levels are done. */
export function nextRegionTarget(progress: RegionProgress) {
  const pendingLevel = progress.nodes.filter(isLevelView).find((view) => !view.done);
  if (pendingLevel) return pendingLevel;
  const boss = progress.nodes.find(isBossView);
  return boss ?? progress.nodes[0] ?? null;
}
