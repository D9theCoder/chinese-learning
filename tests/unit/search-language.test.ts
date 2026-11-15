// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { detectSearchLanguage, searchableAsYouType } from "@/lib/corpus/search-language";
import { grammarDetailHref } from "@/lib/express/grammar-href";
import { clearRecentSearches, readRecentSearches, rememberSearch } from "@/lib/storage/recent-searches";

describe("search language detection", () => {
  it("searches Hanzi for Han characters, pinyin for tones, and everything for plain letters", () => {
    expect(detectSearchLanguage("学习")).toBe("hanzi");
    expect(detectSearchLanguage("xuéxí")).toBe("pinyin");
    expect(detectSearchLanguage("xue2xi2")).toBe("pinyin");
    expect(detectSearchLanguage("lü")).toBe("pinyin");
    expect(detectSearchLanguage("yue")).toBe("all");
    expect(detectSearchLanguage("study")).toBe("all");
  });

  it("starts searching as you type from one Han character or two letters", () => {
    expect(searchableAsYouType("你")).toBe(true);
    expect(searchableAsYouType("n")).toBe(false);
    expect(searchableAsYouType(" ni ")).toBe(true);
    expect(searchableAsYouType("1")).toBe(false);
  });
});

describe("grammar detail links", () => {
  it("links curated grammar points into Express Learn and nothing else", () => {
    expect(grammarDetailHref("dc2-ec1-l04-g03")).toMatch(/^\/express\/grammar\/(word|phrase|sentence)\/dc2-ec1-l04-g03\?book=dc2-ec1$/);
    expect(grammarDetailHref("dc2-ec1-l99-g99")).toBeNull();
  });
});

describe("recent searches", () => {
  it("keeps the last eight distinct terms, newest first, and clears", () => {
    clearRecentSearches();
    for (const term of ["a", "b", "c", "d", "e", "f", "g", "h", "i", "b"]) rememberSearch(term);
    expect(readRecentSearches()).toEqual(["b", "i", "h", "g", "f", "e", "d", "c"]);
    clearRecentSearches();
    expect(readRecentSearches()).toEqual([]);
  });
});
