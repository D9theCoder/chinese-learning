/**
 * Contextual return destinations for character practice.
 *
 * A return destination is a same-origin app path carried as one query value
 * (`/writing?character=…&return=…`). Only known app routes are accepted.
 * Absolute, protocol-relative, backslash, control-character, traversal, and
 * nested (a `return` parameter inside the destination) values are rejected, so
 * a crafted link cannot leave the app or build an unbounded chain of returns.
 */

const EXACT_ROUTES = ["/vocabulary", "/review", "/express", "/lessons"] as const;
const ROUTE_PREFIXES = ["/lessons/", "/express/"] as const;
const MAX_LENGTH = 4096;

function decodeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function splitTarget(value: string): { path: string; query: string } {
  const cut = value.search(/[?#]/u);
  if (cut === -1) return { path: value, query: "" };
  return { path: value.slice(0, cut), query: value.slice(cut + 1).split("#")[0] };
}

export function isSafeReturnPath(value: string): boolean {
  if (value.length === 0 || value.length > MAX_LENGTH) return false;
  if (!value.startsWith("/") || value.startsWith("//")) return false;
  if (/[\\\u0000-\u001f\u007f]/u.test(value)) return false;
  const { path, query } = splitTarget(value);
  const segments = path.split("/").map(decodeSegment);
  if (segments.some((segment) => segment === null || segment === ".." || /[\\/\u0000-\u001f\u007f]/u.test(segment))) return false;
  try { decodeURIComponent(value); } catch { return false; }
  if (new URLSearchParams(query).has("return")) return false;
  if (EXACT_ROUTES.some((route) => path === route)) return true;
  return ROUTE_PREFIXES.some((prefix) => path.startsWith(prefix));
}

/** Accessible label for the contextual Back action, derived from its origin. */
export function returnLabel(path: string): string {
  if (path.startsWith("/lessons")) return "Back to lesson";
  if (path.startsWith("/express")) return "Back to Express Learn";
  if (path.startsWith("/review")) return "Back to review";
  return "Back to source search";
}

/** Builds a practice link that carries a validated return destination. */
export function writingHref(
  character: string,
  options: { sourceId?: string; returnTo?: string } = {},
): string {
  const params = new URLSearchParams({ character });
  if (options.sourceId) params.set("source", options.sourceId);
  if (options.returnTo && isSafeReturnPath(options.returnTo)) {
    params.set("return", options.returnTo);
  }
  return `/writing?${params}`;
}

/** Reads a return destination from search params, dropping unsafe values. */
export function readReturnPath(params: URLSearchParams): string | null {
  const value = params.get("return");
  return value && isSafeReturnPath(value) ? value : null;
}
