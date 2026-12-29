import { realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";

/** Caches a pending load per key, evicting failures so a repaired source can load. */
export function memoize<K, V>(cache: Map<K, Promise<V>>, key: K, load: () => Promise<V>) {
  let pending = cache.get(key);
  if (!pending) {
    pending = load().catch((error: unknown) => {
      cache.delete(key);
      throw error;
    });
    cache.set(key, pending);
  }
  return pending;
}

/** Resolves a corpus-relative path under an already realpath'd root, rejecting
 * absolute paths and anything that resolves outside it. */
export async function resolveInsideRoot(
  root: string,
  path: string,
  outsideMessage: string,
) {
  if (isAbsolute(path)) throw new Error("Corpus paths must be relative");
  const resolved = await realpath(resolve(root, path));
  const rel = relative(root, resolved);
  if (rel.startsWith("..") || isAbsolute(rel)) throw new Error(outsideMessage);
  return resolved;
}
