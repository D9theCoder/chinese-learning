"use client";
import Dexie, { type EntityTable } from "dexie";
import { readLanguage } from "@/lib/i18n";

/** Within this time a copy is not even checked; after it, it is shown and refreshed behind the screen. */
const FRESH_MS = 5 * 60 * 1000;
/** New code may expect other fields, so a copy saved by another release waits for the server. */
const RELEASE = process.env.NEXT_PUBLIC_APP_RELEASE ?? "";
const RETAIN_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 100;
const MAX_BYTES = 10 * 1024 * 1024;
type CachedSource = {
  url: string; body: string; revision: string; expressRevision?: string;
  savedAt: number; accessedAt: number; bytes: number;
  release?: string;
};
class SourceCache extends Dexie {
  responses!: EntityTable<CachedSource, "url">;
  metadata!: EntityTable<{ id: string; generation: number }, "id">;
  constructor() {
    // Disposable source content is deliberately outside the learner database
    // and its backup/import/migration lifecycle.
    super("chinese-learning-source-cache-v1");
    this.version(1).stores({ responses: "&url,accessedAt", metadata: "&id" });
  }
}
export const sourceCache = new SourceCache();
const pending = new Map<string, Promise<Response>>();
let generation = 0;

const clearListeners = new Set<() => void>();
/** For in-memory copies of source content: they must go when the stored ones do. */
export function onSourceCacheCleared(listener: () => void) {
  clearListeners.add(listener);
}

export async function clearSourceCache() {
  generation++;
  pending.clear();
  for (const listener of clearListeners) listener();
  await sourceCache.transaction("rw", sourceCache.responses, sourceCache.metadata, async () => {
    await sourceCache.responses.clear();
    const previous = await sourceCache.metadata.get("generation");
    await sourceCache.metadata.put({ id: "generation", generation: (previous?.generation ?? 0) + 1 });
  });
}

async function store(entry: CachedSource, expectedGeneration: number) {
  await sourceCache.transaction("rw", sourceCache.responses, sourceCache.metadata, async () => {
    if (((await sourceCache.metadata.get("generation"))?.generation ?? 0) !== expectedGeneration) return;
    const existing = await sourceCache.responses.toArray();
    const retained = existing.filter((row) => row.url !== entry.url &&
      row.revision === entry.revision &&
      !(row.expressRevision && entry.expressRevision && row.expressRevision !== entry.expressRevision) &&
      Date.now() - row.savedAt <= RETAIN_MS);
    retained.push(entry);
    retained.sort((a, b) => b.accessedAt - a.accessedAt);
    let bytes = 0;
    const keep = new Set<string>();
    for (const row of retained) {
      if (keep.size < MAX_ENTRIES && bytes + row.bytes <= MAX_BYTES) {
        keep.add(row.url); bytes += row.bytes;
      }
    }
    await sourceCache.responses.bulkDelete(existing.filter((row) => !keep.has(row.url)).map((row) => row.url));
    if (keep.has(entry.url)) await sourceCache.responses.put(entry);
  });
}

function responseFrom(entry: CachedSource) {
  return new Response(entry.body, { headers: { "Content-Type": "application/json", "X-Source-Cache": "hit" } });
}

/** Cache successful Search/Express source envelopes only, never learner APIs. */
export async function cachedSource(url: string, options: { refresh?: boolean } = {}): Promise<Response> {
  const parsed = new URL(url, window.location.origin);
  if (parsed.origin !== window.location.origin ||
      !/^\/api\/corpus\/(?:search(?:\/index)?|express(?:\/[^?#]*)?)$/u.test(parsed.pathname)) {
    throw new Error("Only Search and Express source responses can be cached");
  }
  // Responses differ by language, so the language is part of the cache key.
  parsed.searchParams.sort();
  if (!parsed.searchParams.has("lang")) parsed.searchParams.append("lang", readLanguage());
  const key = parsed.pathname + parsed.search;
  let cached: CachedSource | undefined;
  let diskGeneration = 0;
  try {
    [cached, diskGeneration] = await sourceCache.transaction("r", sourceCache.responses, sourceCache.metadata, () =>
      Promise.all([
        sourceCache.responses.get(key),
        sourceCache.metadata.get("generation").then((value) => value?.generation ?? 0),
      ]),
    );
  } catch { /* Storage denial must not prevent online study. */ }
  if (cached && Date.now() - cached.savedAt > RETAIN_MS) {
    cached = undefined;
    await sourceCache.responses.delete(key).catch(() => {});
  }
  if (!options.refresh && cached && (cached.release === RELEASE || !navigator.onLine)) {
    void sourceCache.responses.update(key, { accessedAt: Date.now() }).catch(() => {});
    if (navigator.onLine && Date.now() - cached.savedAt >= FRESH_MS)
      void request(key, { diskGeneration }).catch(() => {});
    return responseFrom(cached);
  }
  return request(key, { diskGeneration, fallback: options.refresh ? undefined : cached });
}

/** Asks the server and saves the answer; `fallback` is shown if the server cannot be reached. */
async function request(key: string, { diskGeneration, fallback }: { diskGeneration: number; fallback?: CachedSource }): Promise<Response> {
  const requestKey = `${fallback ? "" : "refresh:"}${key}`;
  let shared = pending.get(requestKey);
  if (!shared) {
    const startedGeneration = generation;
    shared = (async () => {
      let response: Response;
      try { response = await fetch(key, { cache: "no-store" }); }
      catch (error) {
        if (fallback && startedGeneration === generation && Date.now() - fallback.savedAt <= RETAIN_MS) {
          // A clear or revision invalidation in another tab also revokes this
          // request's in-memory fallback. Re-read the row before serving it.
          const saved = await sourceCache.transaction("r", sourceCache.responses, sourceCache.metadata, async () => {
            if (((await sourceCache.metadata.get("generation"))?.generation ?? 0) !== diskGeneration) return undefined;
            return sourceCache.responses.get(key);
          }).catch(() => undefined);
          if (saved && Date.now() - saved.savedAt <= RETAIN_MS) return responseFrom(saved);
        }
        throw error;
      }
      if (response.redirected || response.status === 401 || response.status === 403) {
        await clearSourceCache().catch(() => {});
        throw new Error("Private source access requires signing in again");
      }
      if (!response.ok) {
        if (response.status === 404) await sourceCache.responses.delete(key).catch(() => {});
        return response;
      }
      const body = await response.clone().text();
      const envelope = JSON.parse(body) as { corpus_revision?: unknown; express_revision?: unknown; data?: unknown };
      if (typeof envelope.corpus_revision === "string" && envelope.corpus_revision && "data" in envelope && startedGeneration === generation) {
        const bytes = new TextEncoder().encode(body).byteLength;
        await store({ url: key, body, bytes, revision: envelope.corpus_revision,
          expressRevision: typeof envelope.express_revision === "string" ? envelope.express_revision : undefined,
          savedAt: Date.now(), accessedAt: Date.now(), release: RELEASE }, diskGeneration).catch(() => {});
      }
      return response;
    })();
    pending.set(requestKey, shared);
    const current = shared;
    void current.finally(() => { if (pending.get(requestKey) === current) pending.delete(requestKey); }).catch(() => {});
  }
  // Each consumer owns its response body; cancelling one consumer does not
  // abort another consumer's shared source request.
  return (await shared).clone();
}
