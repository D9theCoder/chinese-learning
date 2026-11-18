/**
 * Express Learn addresses, shared by the page (/express/…), its API
 * (/api/corpus/express/…) and the browser fetches that connect them.
 * Safe to import from client and server code.
 */
import { regionKey } from "./world/planets";

export const expressBranches = ["lessons", "words", "grammar", "flagged"] as const;

/** Whether `/express/<path>` is a screen the page renders. */
export function isExpressPagePath(path: string[]): boolean {
  if (!path.length) return true;
  if (path.length > 3 || !(expressBranches as readonly string[]).includes(path[0])) return false;
  if (path[0] === "flagged") return path.length === 1;
  if (path[0] === "lessons") return path.length === 1 || (path.length === 2 && /^[1-9]\d?$/.test(path[1]));
  return !(path[0] === "words" && path.length === 2);
}

/** Whether `/express/<path>` renders one of the Express world player screens
 * (level, assessment, or boss). Planet and region hub screens stay separate. */
export function isWorldPlayerPath(path: string[]): boolean {
  const world = parseWorldPath(path);
  return world?.kind === "level" || world?.kind === "assessment" || world?.kind === "boss";
}

/** A screen of the Express world (`/express/hsk-1/r01/l2`). Parsed here so the
 * planet and region ids carry no hard-coded values; not yet rendered by the
 * page, whose branches above are unchanged. */
export type WorldPath =
  | { kind: "planet"; planetId: string }
  | { kind: "region"; planetId: string; order: number }
  | { kind: "level"; planetId: string; order: number; index: number }
  | { kind: "assessment"; planetId: string; order: number; index: number }
  | { kind: "boss"; planetId: string; order: number };

const planetSegment = /^hsk-[1-9]\d?$/;
const regionSegment = /^r(\d{2,3})$/;
const nodeSegment = /^([la])([1-9]\d?)$/;

/** Reads the segments after `/express`; null when they are not a world screen. */
export function parseWorldPath(path: string[]): WorldPath | null {
  const [planetId, region, node] = path;
  if (!planetId || !planetSegment.test(planetId) || path.length > 3) return null;
  if (path.length === 1) return { kind: "planet", planetId };
  const match = regionSegment.exec(region);
  const order = match ? Number(match[1]) : 0;
  if (!match || order < 1 || region !== regionKey(order)) return null;
  if (path.length === 2) return { kind: "region", planetId, order };
  if (node === "boss") return { kind: "boss", planetId, order };
  const nodeMatch = nodeSegment.exec(node);
  if (!nodeMatch) return null;
  const index = Number(nodeMatch[2]);
  return nodeMatch[1] === "l" ? { kind: "level", planetId, order, index } : { kind: "assessment", planetId, order, index };
}

/**
 * Whether `pathname` (a full URL path such as `/express/hsk-1/r02`) is an
 * Express world screen: the landing (`/express`, when the world is on), a
 * planet, a region or a level, assessment or boss. Word list, Grammar and the
 * other paper pages are not world screens. Used by the app shell to hide
 * everything but the main navigation; mirrors the branches of the express page.
 */
export function isWorldScreenPath(pathname: string | null, version: "world" | "legacy"): boolean {
  if (!pathname) return false;
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] !== "express") return false;
  const path = segments.slice(1);
  if (!path.length) return version === "world";
  return isStarChartPath(path) ? version === "world" : parseWorldPath(path) !== null;
}

/** The star chart (`/express/chart`): the travel screen between planets. */
export function isStarChartPath(path: string[]): boolean {
  return path.length === 1 && path[0] === "chart";
}

/** Inverse of `parseWorldPath`: the page address of a world screen. */
export function worldHref(target: WorldPath): string {
  const base = `/express/${target.planetId}`;
  switch (target.kind) {
    case "planet": return base;
    case "region": return `${base}/${regionKey(target.order)}`;
    case "level": return `${base}/${regionKey(target.order)}/l${target.index}`;
    case "assessment": return `${base}/${regionKey(target.order)}/a${target.index}`;
    case "boss": return `${base}/${regionKey(target.order)}/boss`;
  }
}

/** One readable resource of the Express API. */
export type ExpressResource =
  | { kind: "overview" }
  | { kind: "lessons" }
  | { kind: "lessonDetail"; lessonNumber: number }
  | { kind: "words" }
  | { kind: "worldWords" }
  | { kind: "grammar" }
  | { kind: "grammarIndex" }
  | { kind: "worldGrammar" }
  | { kind: "grammarDetail"; category: string; id: string }
  | { kind: "planets" }
  | { kind: "region"; planetId: string; order: number };

/** Reads API path segments; null when no resource lives there. */
export function parseExpressResource(path: string[]): ExpressResource | null {
  if (!path.length) return { kind: "overview" };
  const [branch, first, second] = path;
  if (branch === "lessons" && path.length === 1) return { kind: "lessons" };
  if (branch === "lessons" && path.length === 2 && /^[1-9]\d?$/.test(first))
    return { kind: "lessonDetail", lessonNumber: Number(first) };
  if (branch === "words" && path.length === 1) return { kind: "words" };
  if (branch === "world-words" && path.length === 1) return { kind: "worldWords" };
  if (branch === "grammar" && path.length === 1) return { kind: "grammar" };
  if (branch === "grammar-index" && path.length === 1) return { kind: "grammarIndex" };
  if (branch === "world-grammar" && path.length === 1) return { kind: "worldGrammar" };
  if (branch === "grammar" && path.length === 3) return { kind: "grammarDetail", category: first, id: second };
  if (branch === "planets" && path.length === 1) return { kind: "planets" };
  if (branch === "regions" && path.length === 3) {
    const world = parseWorldPath([first, second]);
    if (world?.kind === "region") return { kind: "region", planetId: world.planetId, order: world.order };
  }
  return null;
}

const segment = encodeURIComponent;

/** Inverse of `parseExpressResource`, with optional query parameters. */
export function expressUrl(resource: ExpressResource, params?: URLSearchParams): string {
  const base = "/api/corpus/express";
  let path = "";
  switch (resource.kind) {
    case "overview": break;
    case "lessons": path = "/lessons"; break;
    case "lessonDetail": path = `/lessons/${resource.lessonNumber}`; break;
    case "words": path = "/words"; break;
    case "worldWords": path = "/world-words"; break;
    case "grammar": path = "/grammar"; break;
    case "grammarIndex": path = "/grammar-index"; break;
    case "worldGrammar": path = "/world-grammar"; break;
    case "grammarDetail": path = `/grammar/${segment(resource.category)}/${segment(resource.id)}`; break;
    case "planets": path = "/planets"; break;
    case "region": path = `/regions/${segment(resource.planetId)}/${regionKey(resource.order)}`; break;
  }
  return params ? `${base}${path}?${params}` : `${base}${path}`;
}

/** What `/express/<path>` does for the configured Express version
 * (`config.yaml` `express.version`).
 *
 * - `world`: `/express` shows the first published planet's map; the classic
 *   lesson list and lesson runner redirect to the matching region, except a
 *   runner link that names an `item` (the lesson reader's "Practise" link),
 *   which still opens that exercise in the classic runner.
 * - `legacy`: every path keeps its classic screen.
 *
 * World planet, region and player paths, the word list, grammar and flagged
 * material render the same in both versions and resolve to `"page"`. */
export type ExpressEntry =
  | { kind: "page" }
  | { kind: "map"; planetId: string }
  | { kind: "redirect"; href: string };

export function resolveExpressEntry(
  version: "world" | "legacy",
  path: string[],
  hasItem: boolean,
  firstPublishedPlanetId: string | null,
): ExpressEntry {
  if (version === "legacy" || !firstPublishedPlanetId) return { kind: "page" };
  if (!path.length) return { kind: "map", planetId: firstPublishedPlanetId };
  if (path[0] !== "lessons" || !isExpressPagePath(path)) return { kind: "page" };
  if (path.length === 1) return { kind: "redirect", href: "/express" };
  if (hasItem) return { kind: "page" };
  return { kind: "redirect", href: `/express/${firstPublishedPlanetId}/${regionKey(Number(path[1]))}` };
}
