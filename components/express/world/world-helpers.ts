import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { parseWorldPath, type WorldPath } from "@/lib/express/routes";
import type { NodeView, RegionProgress } from "@/lib/express/world/progress";
import { loadNodes, loadSession } from "@/lib/express/world/storage.client";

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

/**
 * The class for content that arrives after its screen opened (data read in the
 * browser): it settles in (`world-arrive`) instead of popping. Content that was
 * ready on the first render (remembered this session) shows at once.
 */
export function useArrival(ready: boolean): string | undefined {
  const [readyAtStart] = useState(ready);
  return !readyAtStart && ready ? "world-arrive" : undefined;
}

type StoredProgress = { rows: Awaited<ReturnType<typeof loadNodes>>; session: Awaited<ReturnType<typeof loadSession>> | null; unreadable?: boolean };

/**
 * A planet's saved nodes and the open session, live from IndexedDB. Never
 * served from a memory copy: progress changes inside the session (a level just
 * finished), and a stale "next stop" must not flash on the way back.
 */
export function useStoredProgress(planetId: string | null, ...deps: unknown[]): StoredProgress | undefined {
  return useLiveQuery(
    async () => {
      if (!planetId) return undefined;
      try {
        const [rows, session] = await Promise.all([loadNodes(planetId), loadSession()]);
        return { rows, session: session ?? null, unreadable: false };
      } catch {
        return { rows: [], session: null, unreadable: true };
      }
    },
    [planetId, ...deps],
  );
}
