/** Recent search terms on this device: a per-viewer convenience, so browser
 * storage is enough and every access tolerates storage being unavailable. */
const key = "ez-chinese:recent-searches";
const limit = 8;

export function readRecentSearches(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, limit) : [];
  } catch {
    return [];
  }
}

export function rememberSearch(term: string): string[] {
  const value = term.trim();
  if (!value) return readRecentSearches();
  const next = [value, ...readRecentSearches().filter((item) => item !== value)].slice(0, limit);
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Storage blocked: the list simply is not kept.
  }
  return next;
}

export function clearRecentSearches() {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Nothing to clear when storage is blocked.
  }
}
