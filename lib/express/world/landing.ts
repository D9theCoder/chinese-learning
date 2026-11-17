import type { WorldNodeRecord, WorldSession } from "@/lib/storage/db.client";
import { worldHref, type WorldPath } from "@/lib/express/routes";
import type { PlanetRegionSummary } from "@/lib/express/types";
import { indexNodes, regionProgress, type RegionProgress } from "./progress";

/** How a region's star is drawn: lit once its boss is beaten, the one to continue, or not started. */
export type StarState = "lit" | "current" | "dim";

export type LandingRegion = {
  order: number;
  id: string;
  title: string;
  hook: string | null;
  href: string;
  state: StarState;
  /** Null when the region has no authored levels yet. */
  progress: RegionProgress | null;
};

/** Where Continue goes and what it says: a level, an assessment (shadow duel), a boss, or the region. */
export type ContinueTarget = {
  href: string;
  /** `start` on the learner's first visit to the planet; otherwise `continue`. */
  verb: "start" | "continue";
  regionTitle: string;
  step: { kind: "level"; index: number } | { kind: "assessment"; index: number } | { kind: "boss" } | { kind: "region" };
};

export type Landing = {
  regions: LandingRegion[];
  litCount: number;
  total: number;
  current: LandingRegion | null;
  target: ContinueTarget | null;
};

/** The route node a path names, for a saved session. */
function stepOf(path: WorldPath): ContinueTarget["step"] {
  switch (path.kind) {
    case "level": return { kind: "level", index: path.index };
    case "assessment": return { kind: "assessment", index: path.index };
    case "boss": return { kind: "boss" };
    default: return { kind: "region" };
  }
}

/**
 * The landing's whole state from the planet's region summaries and the stored
 * node rows: each region's star, the region to continue (a saved session wins,
 * then the most recently touched unfinished region, then the first unfinished
 * one) and what Continue opens. `parseNodeId` turns a stored node id into a path.
 */
export function buildLanding(
  planetId: string,
  summaries: readonly PlanetRegionSummary[],
  rows: readonly WorldNodeRecord[],
  session: Pick<WorldSession, "nodeId"> | null | undefined,
  parseNodeId: (nodeId: string) => WorldPath | null,
): Landing {
  const records = indexNodes(rows);
  const ordered = [...summaries].sort((a, b) => a.order - b.order);
  const regions: LandingRegion[] = ordered.map((summary) => ({
    order: summary.order,
    id: summary.id,
    title: summary.title ?? "",
    hook: summary.hook,
    href: worldHref({ kind: "region", planetId, order: summary.order }),
    state: "dim",
    progress: summary.levelCount > 0 ? regionProgress(summary.id, summary.levelCount, records) : null,
  }));
  for (const region of regions) if (region.progress?.cleared) region.state = "lit";

  const sessionPath = session ? parseNodeId(session.nodeId) : null;
  const sessionRegion = sessionPath && sessionPath.planetId === planetId && "order" in sessionPath
    ? regions.find((region) => region.order === sessionPath.order && region.state !== "lit")
    : undefined;
  const touched = [...rows]
    .filter((row) => row.planetId === planetId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((row) => regions.find((region) => region.id === row.regionId && region.state !== "lit"))
    .find(Boolean);
  const current = sessionRegion ?? touched ?? regions.find((region) => region.state !== "lit") ?? null;
  if (current) current.state = "current";

  const started = rows.some((row) => row.planetId === planetId && row.attempts > 0);
  let target: ContinueTarget | null = null;
  if (current) {
    const verb = started ? "continue" : "start";
    if (sessionRegion && sessionPath) {
      target = { href: worldHref(sessionPath), verb: "continue", regionTitle: current.title, step: stepOf(sessionPath) };
    } else if (current.progress) {
      const pending = current.progress.nodes.find((view) => view.node.kind === "level" && !("done" in view && view.done));
      const path: WorldPath = pending && pending.node.kind === "level"
        ? { kind: "level", planetId, order: current.order, index: pending.node.index }
        : { kind: "boss", planetId, order: current.order };
      target = { href: worldHref(path), verb, regionTitle: current.title, step: stepOf(path) };
    } else {
      target = { href: current.href, verb, regionTitle: current.title, step: { kind: "region" } };
    }
  }
  return { regions, litCount: regions.filter((region) => region.state === "lit").length, total: regions.length, current, target };
}

/* ---- The constellation ------------------------------------------------- */

export type StarPoint = { x: number; y: number };

/** Phone: the route climbs a tall scrolling column. `x` is a percent of the width, `y` is px from the top; region 1 is lowest. */
export const PHONE_STAR_STEP = 76;
export const PHONE_STAR_TOP = 112;
export const PHONE_STAR_BOTTOM = 330;

export function phoneConstellation(count: number): { points: StarPoint[]; height: number } {
  const points = Array.from({ length: count }, (_, index) => ({
    x: round(50 + 29 * Math.sin(index * 0.92 + 0.5)),
    y: PHONE_STAR_TOP + (count - 1 - index) * PHONE_STAR_STEP,
  }));
  return { points, height: PHONE_STAR_TOP + Math.max(count - 1, 0) * PHONE_STAR_STEP + PHONE_STAR_BOTTOM };
}

/** Desktop: the route climbs diagonally across the area. Both axes are percents of the area. */
export function desktopConstellation(count: number): StarPoint[] {
  return Array.from({ length: count }, (_, index) => {
    const t = count > 1 ? index / (count - 1) : 0;
    return {
      x: round(21 + 71 * t),
      y: round(76 - 62 * t + 5 * Math.sin(index * 1.1 + 1)),
    };
  });
}

/** A smooth SVG path through the points (Catmull-Rom as cubic Beziers), in the points' own units. */
export function routePath(points: readonly StarPoint[], from = 0, to = points.length - 1): string {
  if (points.length < 2 || to <= from) return "";
  const segments = [`M${points[from].x} ${points[from].y}`];
  for (let i = from; i < to; i++) {
    const p0 = points[Math.max(i - 1, 0)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(i + 2, points.length - 1)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    segments.push(`C${round(c1.x)} ${round(c1.y)} ${round(c2.x)} ${round(c2.y)} ${p2.x} ${p2.y}`);
  }
  return segments.join(" ");
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}
