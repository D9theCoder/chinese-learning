/**
 * Express Learn addresses, shared by the page (/express/…), its API
 * (/api/corpus/express/…) and the browser fetches that connect them.
 * Safe to import from client and server code.
 */

export const expressBranches = ["lessons", "words", "grammar", "topics", "flagged"] as const;

/** Whether `/express/<path>` is a screen the page renders. */
export function isExpressPagePath(path: string[]): boolean {
  if (!path.length) return true;
  if (path.length > 3 || !(expressBranches as readonly string[]).includes(path[0])) return false;
  if (path[0] === "flagged") return path.length === 1;
  if (path[0] === "lessons") return path.length === 1 || (path.length === 2 && /^[1-9]\d?$/.test(path[1]));
  return !(path[0] === "words" && path.length === 2);
}

/** One readable resource of the Express API. */
export type ExpressResource =
  | { kind: "overview" }
  | { kind: "lessons" }
  | { kind: "lessonDetail"; lessonNumber: number }
  | { kind: "words" }
  | { kind: "grammar" }
  | { kind: "grammarIndex" }
  | { kind: "grammarDetail"; category: string; id: string }
  | { kind: "courseTopics"; course: string }
  | { kind: "topicEntries"; course: string; topic: string };

/** Reads API path segments; null when no resource lives there. */
export function parseExpressResource(path: string[]): ExpressResource | null {
  if (!path.length) return { kind: "overview" };
  const [branch, first, second] = path;
  if (branch === "lessons" && path.length === 1) return { kind: "lessons" };
  if (branch === "lessons" && path.length === 2 && /^[1-9]\d?$/.test(first))
    return { kind: "lessonDetail", lessonNumber: Number(first) };
  if (branch === "words" && path.length === 1) return { kind: "words" };
  if (branch === "grammar" && path.length === 1) return { kind: "grammar" };
  if (branch === "grammar-index" && path.length === 1) return { kind: "grammarIndex" };
  if (branch === "grammar" && path.length === 3) return { kind: "grammarDetail", category: first, id: second };
  if (branch === "topics" && path.length === 2) return { kind: "courseTopics", course: first };
  if (branch === "topics" && path.length === 3) return { kind: "topicEntries", course: first, topic: second };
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
    case "grammar": path = "/grammar"; break;
    case "grammarIndex": path = "/grammar-index"; break;
    case "grammarDetail": path = `/grammar/${segment(resource.category)}/${segment(resource.id)}`; break;
    case "courseTopics": path = `/topics/${segment(resource.course)}`; break;
    case "topicEntries": path = `/topics/${segment(resource.course)}/${segment(resource.topic)}`; break;
  }
  return params ? `${base}${path}?${params}` : `${base}${path}`;
}
