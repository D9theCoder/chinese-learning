/**
 * Express Learn addresses, shared by the page (/express/…), its API
 * (/api/corpus/express/…) and the browser fetches that connect them.
 * Safe to import from client and server code.
 */
import { regionKey } from "./world/planets";

export const expressBranches = ["words", "grammar", "flagged"] as const;

/** Whether `/express/<path>` is a paper-mode Express screen the page renders. */
export function isExpressPagePath(path: string[]): boolean {
  if (!path.length || path.length > 3 || !(expressBranches as readonly string[]).includes(path[0])) return false;
  if (path[0] === "flagged") return path.length === 1;
  return !(path[0] === "words" && path.length === 2);
}

/** Whether `/express/<path>` renders one of the Express world player screens
 * (level, assessment, or boss). Planet and region hub screens stay separate. */
export function isWorldPlayerPath(path: string[]): boolean {
  const world = parseWorldPath(path);
  return world?.kind === "level" || world?.kind === "assessment" || world?.kind === "boss";
}

/** A screen of the Express world (`/express/hsk-1/r01/l2`). */
export type WorldPath =
  | { kind: "planet"; planetId: string }
  | { kind: "region"; planetId: string; order: number }
  | { kind: "level"; planetId: string; order: number; index: number }
  | { kind: "assessment"; planetId: string; order: number; index: number }
  | { kind: "boss"; planetId: string; order: number };

const planetSegment = /^hsk-[1-9]\d?$/;
const regionSegment = /^r(\d{2,3})$/;
const nodeSegment = /^([la])([1-9]\d?)$/;
const legacyLessonSegment = /^[1-9]\d?$/;
const safeItemId = /^[a-z0-9-]+$/i;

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
 * Express world screen: the landing (`/express`), the star chart (`/express/chart`),
 * a planet, a region, or a level, assessment or boss. Word list, Grammar and
 * Flagged material are paper pages and keep the standard shell chrome.
 */
export function isWorldScreenPath(pathname: string | null): boolean {
  if (!pathname) return false;
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] !== "express") return false;
  const path = segments.slice(1);
  if (!path.length) return true;
  return isStarChartPath(path) || parseWorldPath(path) !== null;
}

/** `isWorldScreenPath` as one pattern, for the pre-paint script that cannot import it. */
const worldScreenPattern = /^\/*express(\/+(chart|hsk-[1-9]\d?(\/+r(0[1-9]|[1-9]\d\d?)(\/+(boss|[la][1-9]\d?))?)?))?\/*$/;

/** Inline, pre-paint: marks <html data-world> on a world screen, so its chrome and colours are
 * right on the first frame. AppShell keeps the mark current across client navigation. */
export const worldScreenScript = `if(${worldScreenPattern}.test(location.pathname))document.documentElement.setAttribute("data-world","")`;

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

/** Resolves entry behavior for `/express/<path>`:
 * - `/express` shows the first published planet's map.
 * - Retired `/express/lessons` bookmarks redirect to `/express`.
 * - Retired `/express/lessons/N?item=<id>` bookmarks redirect directly to the
 *   lesson page with that exercise open in practice mode.
 * - Retired `/express/lessons/N` bookmarks redirect to the matching world region.
 * - All other paths fall through to world/paper route handling. */
export type ExpressEntry =
  | { kind: "page" }
  | { kind: "map"; planetId: string }
  | { kind: "redirect"; href: string };

export function resolveExpressEntry(
  path: string[],
  itemId: string | null,
  firstPublishedPlanetId: string | null,
): ExpressEntry {
  if (!path.length) {
    return firstPublishedPlanetId ? { kind: "map", planetId: firstPublishedPlanetId } : { kind: "page" };
  }
  if (path[0] === "lessons") {
    if (path.length === 1) return { kind: "redirect", href: "/express" };
    if (path.length === 2 && legacyLessonSegment.test(path[1])) {
      const lessonNumber = Number(path[1]);
      if (itemId && safeItemId.test(itemId)) {
        const encoded = encodeURIComponent(itemId);
        return { kind: "redirect", href: `/lessons/${lessonNumber}?practice=${encoded}#source-${encoded}` };
      }
      return {
        kind: "redirect",
        href: firstPublishedPlanetId
          ? `/express/${firstPublishedPlanetId}/${regionKey(lessonNumber)}`
          : `/lessons/${lessonNumber}`,
      };
    }
  }
  return { kind: "page" };
}
