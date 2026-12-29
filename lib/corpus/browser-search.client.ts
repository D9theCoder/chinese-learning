"use client";
import { useEffect, useState } from "react";
import type { Language } from "@/lib/i18n";
import { cachedSource, onSourceCacheCleared } from "@/lib/storage/source-cache";
import { prepareEntry, searchBooks, searchPrepared, type BookDocuments, type IndexEntry, type PreparedEntry, type SearchRequest } from "./search-index";
import { SEARCH_KINDS } from "./search-options";
import { corpusUrl } from "./urls";

export type BrowserSearch = {
  revision: string;
  search: (request: SearchRequest) => IndexEntry[];
};

/** Entries prepared before the browser gets a turn to handle typing. */
const SLICE = 250;
const loads = new Map<Language, Promise<BrowserSearch>>();
onSourceCacheCleared(() => loads.clear());

async function load(language: Language): Promise<BrowserSearch> {
  const response = await cachedSource(`${corpusUrl.searchIndex}?lang=${language}`);
  if (!response.ok) throw new Error("The search index is unavailable");
  const { data, corpus_revision: revision } = (await response.json()) as { data: BookDocuments[]; corpus_revision: string };
  const prepared = new Map<string, PreparedEntry[]>();
  for (const { bookId, documents } of data)
    for (const kind of SEARCH_KINDS) {
      const entries: PreparedEntry[] = [];
      for (let start = 0; start < documents[kind].length; start += SLICE) {
        for (const document of documents[kind].slice(start, start + SLICE)) entries.push(prepareEntry(kind, document));
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      prepared.set(`${bookId}:${kind}`, entries);
    }
  const bookIds = data.map(({ bookId }) => bookId);
  return {
    revision,
    search: (request) =>
      searchBooks(bookIds, request, (bookId, kind, query, options) =>
        searchPrepared(prepared.get(`${bookId}:${kind}`) ?? [], kind, query, options),
      ),
  };
}

/** Loads the whole search once per language, so typing no longer waits for the server. */
export function loadBrowserSearch(language: Language): Promise<BrowserSearch> {
  let pending = loads.get(language);
  if (!pending) {
    pending = load(language);
    loads.set(language, pending);
    const current = pending;
    void current.catch(() => {
      if (loads.get(language) === current) loads.delete(language);
    });
  }
  return pending;
}

/** The browser's own search, or null while it loads; the server answers until then. */
export function useBrowserSearch(language: Language): BrowserSearch | null {
  const [ready, setReady] = useState<{ language: Language; search: BrowserSearch } | null>(null);
  useEffect(() => {
    let current = true;
    loadBrowserSearch(language).then(
      (search) => { if (current) setReady({ language, search }); },
      () => { /* The server keeps answering. */ },
    );
    return () => { current = false; };
  }, [language]);
  return ready?.language === language ? ready.search : null;
}
