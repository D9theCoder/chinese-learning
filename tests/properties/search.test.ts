// @vitest-environment jsdom
import "fake-indexeddb/auto";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { loadBrowserSearch } from "@/lib/corpus/browser-search.client";
import { lessonBookIds, lessonIdFor } from "@/lib/corpus/ids";
import { createLibrary, type CorpusLibrary } from "@/lib/corpus/library";
import { createRepository } from "@/lib/corpus/repository";
import { searchLanguages, searchScopes } from "@/lib/corpus/search-options";
import type { Language } from "@/lib/i18n";

let library: CorpusLibrary;
beforeAll(async () => {
  library = createLibrary(await Promise.all(lessonBookIds.map((id) => createRepository(process.cwd(), "r", id))));
  // The browser gets what the index route sends, through JSON.
  vi.stubGlobal("fetch", async (url: string) => {
    const locale = new URL(url, "http://app.test").searchParams.get("lang") as Language;
    return new Response(JSON.stringify(await library.envelope(await library.searchDocuments(locale), {})));
  });
}, 60_000);
afterAll(() => vi.unstubAllGlobals());

describe("search on this device", () => {
  it("finds exactly what the server finds, in the same order", async () => {
    const words = (await library.index("vocabulary")).flatMap(({ hanzi, pinyin }) => [hanzi, pinyin]).filter((value): value is string => typeof value === "string");
    const part = fc.tuple(fc.constantFrom(...words), fc.nat(6), fc.integer({ min: 1, max: 8 })).map(([word, from, size]) => word.slice(from, from + size));
    const query = fc.oneof(part, fc.constantFrom("", "to", "ni3 hao3", "nihao", "xi'an", "lü", "(", "saya", "a", "Q", "zzzz"), fc.string({ maxLength: 5 }));
    const lesson = fc.option(fc.tuple(fc.constantFrom(...lessonBookIds), fc.integer({ min: 1, max: 20 })).map(([book, number]) => lessonIdFor(number, book)), { nil: undefined });
    await fc.assert(
      fc.asyncProperty(
        fc.record({ query, scope: fc.constantFrom(...searchScopes), language: fc.constantFrom(...searchLanguages), wholeWord: fc.boolean(), limit: fc.integer({ min: 1, max: 50 }), lessonId: lesson }),
        fc.constantFrom<Language>("en", "id"),
        async (request, locale) => {
          const server = JSON.parse(JSON.stringify(await library.search({ ...request, locale })));
          expect((await loadBrowserSearch(locale)).search(request)).toEqual(server);
        },
      ),
      { numRuns: 150 },
    );
  }, 60_000);
});
