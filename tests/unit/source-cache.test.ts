// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { cachedSource, clearSourceCache, sourceCache } from "@/lib/storage/source-cache";

const url = "/api/corpus/search?q=study";
const key = `${url}&lang=en`;
const envelope = (revision = "revision-a", express = "curation-a") => new Response(JSON.stringify({ corpus_revision: revision, express_revision: express, data: [{ hanzi: "学习" }] }));
beforeEach(async () => { await clearSourceCache(); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("disposable persistent source cache", () => {
  it("does not resurrect fallback content cleared by another tab while fetching", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(envelope())));
    await cachedSource(url);
    await sourceCache.responses.update(key, { release: "older" });
    let reject!: (error: Error) => void;
    const fetcher = vi.fn(() => new Promise<Response>((_, fail) => { reject = fail; }));
    vi.stubGlobal("fetch", fetcher);
    const request = cachedSource(url);
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    // Another tab changes persistent state without this module's in-memory generation.
    await sourceCache.transaction("rw", sourceCache.responses, sourceCache.metadata, async () => {
      await sourceCache.responses.clear();
      const previous = await sourceCache.metadata.get("generation");
      await sourceCache.metadata.put({ id: "generation", generation: (previous?.generation ?? 0) + 1 });
    });
    const rejected = expect(request).rejects.toThrow("offline");
    reject(new TypeError("offline"));
    await rejected;
  });

  it("reuses successful content across database reopen without another fetch", async () => {
    const fetcher = vi.fn().mockImplementation(() => Promise.resolve(envelope()));
    vi.stubGlobal("fetch", fetcher);
    await cachedSource(url);
    sourceCache.close();
    await sourceCache.open();
    expect((await (await cachedSource(url)).json()).data).toEqual([{ hanzi: "学习" }]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("deduplicates concurrent requests without sharing consumed response bodies", async () => {
    let resolve!: (response: Response) => void;
    const fetcher = vi.fn(() => new Promise<Response>((done) => { resolve = done; }));
    vi.stubGlobal("fetch", fetcher);
    const first = cachedSource(url);
    const second = cachedSource(url);
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    resolve(envelope());
    const [a, b] = await Promise.all([first, second]);
    expect(await a.json()).toEqual(await b.json());
  });
  it("revalidates stale content, purges old revisions, and lets refresh bypass fresh content", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(envelope())));
    await cachedSource(url);
    await sourceCache.responses.update(key, { savedAt: Date.now() - 6 * 60 * 1000 });
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(envelope("revision-b"))));
    await cachedSource("/api/corpus/search?q=hello");
    expect(await sourceCache.responses.get(key)).toBeUndefined();
    const fetcher = vi.fn().mockImplementation(() => Promise.resolve(envelope("revision-c")));
    vi.stubGlobal("fetch", fetcher);
    await cachedSource("/api/corpus/search?q=hello", { refresh: true });
    expect((await sourceCache.responses.toArray()).map((row) => row.revision)).toEqual(["revision-c"]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("serves retained content on network failure but never expired content or forced retry", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(envelope())));
    await cachedSource(url);
    await sourceCache.responses.update(key, { savedAt: Date.now() - 6 * 60 * 1000 });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect((await (await cachedSource(url)).json()).data[0].hanzi).toBe("学习");
    await expect(cachedSource(url, { refresh: true })).rejects.toThrow("offline");
    await sourceCache.responses.update(key, { savedAt: Date.now() - 8 * 24 * 60 * 60 * 1000 });
    await expect(cachedSource(url)).rejects.toThrow("offline");
  });
  it("shows a saved copy at once and refreshes it behind the screen", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(envelope())));
    await cachedSource(url);
    const savedAt = Date.now() - 6 * 60 * 1000;
    await sourceCache.responses.update(key, { savedAt });
    let resolve!: (response: Response) => void;
    const fetcher = vi.fn(() => new Promise<Response>((done) => { resolve = done; }));
    vi.stubGlobal("fetch", fetcher);
    expect((await (await cachedSource(url)).json()).corpus_revision).toBe("revision-a");
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    resolve(envelope("revision-b"));
    await waitFor(async () => expect((await sourceCache.responses.get(key))?.revision).toBe("revision-b"));
    expect((await (await cachedSource(url)).json()).corpus_revision).toBe("revision-b");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("waits for the server when another release saved the copy, but still has it offline", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(envelope())));
    await cachedSource(url);
    await sourceCache.responses.update(key, { release: "older" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect((await (await cachedSource(url)).json()).corpus_revision).toBe("revision-a");
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(envelope("revision-b"))));
    expect((await (await cachedSource(url)).json()).corpus_revision).toBe("revision-b");
  });
  it("does not mask authentication failures or persist errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(envelope())));
    await cachedSource(url);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("forbidden", { status: 403 })));
    await expect(cachedSource(url, { refresh: true })).rejects.toThrow("signing in");
    expect(await sourceCache.responses.count()).toBe(0);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 })));
    expect((await cachedSource(url)).status).toBe(503);
    expect(await sourceCache.responses.count()).toBe(0);
  });
  it("keeps clear effective when an older request completes afterward", async () => {
    let resolve!: (response: Response) => void;
    const fetcher = vi.fn(() => new Promise<Response>((done) => { resolve = done; }));
    vi.stubGlobal("fetch", fetcher);
    const request = cachedSource(url);
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
    await clearSourceCache();
    resolve(envelope());
    await request;
    expect(await sourceCache.responses.count()).toBe(0);
  });
  it("bounds persistent entries by recency", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(envelope())));
    await cachedSource(url);
    const template = (await sourceCache.responses.toArray())[0];
    await sourceCache.responses.bulkPut(Array.from({ length: 100 }, (_, i) => ({ ...template, url: `/api/corpus/search?q=${i}&lang=en`, accessedAt: i })));
    await cachedSource("/api/corpus/search?q=new");
    expect(await sourceCache.responses.count()).toBe(100);
    expect(await sourceCache.responses.get("/api/corpus/search?q=0&lang=en")).toBeUndefined();
    expect(await sourceCache.responses.get("/api/corpus/search?q=new&lang=en")).toBeDefined();
  });
  it("serves an oversized update without retaining either it or the obsolete cached response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(envelope())));
    await cachedSource(url);
    const updated = { corpus_revision: "revision-b", data: "x".repeat(10 * 1024 * 1024) };
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(new Response(JSON.stringify(updated)))));
    expect(await (await cachedSource(url, { refresh: true })).json()).toEqual(updated);
    expect(await sourceCache.responses.count()).toBe(0);
  });
});
