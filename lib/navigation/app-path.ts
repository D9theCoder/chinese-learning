/**
 * Shared envelope for a same-origin app path taken from untrusted input.
 *
 * Study destinations and return links both need to reject anything that could
 * leave the app or smuggle in a malformed target before they apply their own
 * route allowlists. Only the checks that are truly identical live here; the
 * traversal, per-segment and allowlist rules differ per caller and stay in
 * `study-destination.ts` / `return-context.ts`.
 */

const MAX_LENGTH = 4096;

/** Bounded length, one leading slash, no protocol-relative target, no raw
 * backslash or control character, and a value that decodes cleanly. */
export function isAppPathCandidate(value: string): boolean {
  if (value.length === 0 || value.length > MAX_LENGTH) return false;
  if (!value.startsWith("/") || value.startsWith("//")) return false;
  if (/[\\\u0000-\u001f\u007f]/u.test(value)) return false;
  try {
    decodeURIComponent(value);
  } catch {
    return false;
  }
  return true;
}
