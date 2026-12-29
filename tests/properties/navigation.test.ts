import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { lessonIdFor, lessonNumberOf, parseLessonNumber } from "@/lib/corpus/ids";
import { parseSearchParams } from "@/lib/corpus/search-params";
import { maxSearchLimit, searchLanguages, searchMatches, searchScopes } from "@/lib/corpus/search-options";
import {
  expressUrl, isWorldScreenPath, parseExpressResource, parseWorldPath, resolveExpressEntry, worldHref, worldScreenScript,
  type ExpressResource, type WorldPath,
} from "@/lib/express/routes";
import { isSafeReturnPath, readReturnPath, writingHref } from "@/lib/navigation/return-context";
import { isStudyPath, resumeStudyHref } from "@/lib/navigation/study-destination";

const screenPattern = new RegExp(/if\(\/(.*)\/\.test/.exec(worldScreenScript)![1]);
const segments = (href: string) => href.split("/").slice(2);
const upTo = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
/** Paths built from the pieces that matter to a router, so most of them nearly parse. */
const path = fc.array(fc.constantFrom(
  "express", "lessons", "review", "writing", "chart", "hsk-1", "hsk-99", "hsk-0", "r01", "r1", "r10", "r010", "r100", "r999", "l1", "a3", "boss",
  ".", "..", "%2e%2e", "%2f", "%5c", "\\", "", "//", "?return=/", "?a=1&return=x", "#x", "\u0000", "evil.com", "@", "%", "%zz", "学",
), { maxLength: 7 }).map((parts) => `/${parts.join("/")}`);

describe("world addresses", () => {
  it("reads back every address it writes: all 99 levels and 999 regions, each kind", () => {
    const targets: WorldPath[] = upTo(99).flatMap((level) => [
      { kind: "planet", planetId: `hsk-${level}` },
      { kind: "level", planetId: "hsk-1", order: 7, index: level },
      { kind: "assessment", planetId: "hsk-1", order: 7, index: level },
    ]);
    for (const order of upTo(999)) targets.push({ kind: "region", planetId: "hsk-3", order }, { kind: "boss", planetId: "hsk-3", order });
    for (const target of targets) {
      expect(parseWorldPath(segments(worldHref(target)))).toEqual(target);
      expect([isWorldScreenPath(worldHref(target)), screenPattern.test(worldHref(target))]).toEqual([true, true]);
    }
  });

  it("marks before paint exactly the paths the app calls world screens", async () => {
    await fc.assert(fc.property(fc.oneof(path, fc.webPath(), path.map((value) => `/express${value}`)), (value) => {
      expect(screenPattern.test(value)).toBe(isWorldScreenPath(value));
    }), { numRuns: 20_000 });
  });

  it("gives a parsed address one spelling only", async () => {
    await fc.assert(fc.property(fc.array(fc.constantFrom("hsk-1", "hsk-01", "r01", "r1", "r001", "r010", "r10", "l1", "l01", "a2", "boss"), { maxLength: 4 }), (parts) => {
      const parsed = parseWorldPath(parts);
      if (parsed) expect(worldHref(parsed)).toBe(`/express/${parts.join("/")}`);
    }));
  });

  it("reads back every API address it writes", async () => {
    const name = fc.string({ minLength: 1 }).filter((value) => value.isWellFormed());
    const resource: fc.Arbitrary<ExpressResource> = fc.oneof(
      fc.constantFrom("overview", "words", "worldWords", "grammar", "grammarIndex", "worldGrammar", "planets").map((kind) => ({ kind }) as ExpressResource),
      fc.record({ kind: fc.constant("grammarDetail" as const), category: name, id: name }),
      fc.record({ kind: fc.constant("region" as const), planetId: fc.integer({ min: 1, max: 99 }).map((level) => `hsk-${level}`), order: fc.integer({ min: 1, max: 999 }) }),
    );
    await fc.assert(fc.property(resource, (value) => {
      const parts = expressUrl(value).replace("/api/corpus/express", "").split("/").slice(1).map(decodeURIComponent);
      expect(parseExpressResource(parts)).toEqual(value);
    }));
  });

  it("sends an old lesson bookmark to a real screen, whatever its item says", async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 99 }), fc.option(fc.string()), (lesson, item) => {
      const entry = resolveExpressEntry(["lessons", String(lesson)], item, "hsk-1");
      if (entry.kind !== "redirect") throw new Error("no redirect");
      const url = new URL(entry.href, "https://app.invalid");
      expect(url.origin).toBe("https://app.invalid");
      expect(isWorldScreenPath(url.pathname) || url.pathname === `/lessons/${lesson}`).toBe(true);
    }));
  });
});

describe("links from outside", () => {
  /** Where a browser would really go. */
  const lands = (value: string) => new URL(value, "https://app.invalid");

  it("never returns to another site, out of the study pages, or into a chain of returns", async () => {
    await fc.assert(fc.property(fc.oneof(path, fc.string().map((value) => `/lessons/${value}`), fc.webUrl(), fc.string()), (value) => {
      if (!isSafeReturnPath(value)) return;
      const url = lands(value);
      expect(url.origin).toBe("https://app.invalid");
      expect(url.pathname).toMatch(/^\/(?:vocabulary|review|express|lessons)(?:\/|$)/);
      expect(url.searchParams.has("return")).toBe(false);
    }), { numRuns: 20_000 });
  });

  it("never resumes at another site or an unknown screen", async () => {
    await fc.assert(fc.property(fc.oneof(path, fc.webUrl(), fc.string()), (value) => {
      if (!isStudyPath(value)) return;
      expect(lands(value).origin).toBe("https://app.invalid");
      expect(lands(value).pathname).toMatch(/^\/(?:lessons\/\d+|express(?:\/[\w-]+)*|writing|review)$/);
      expect(isStudyPath(resumeStudyHref(value))).toBe(true);
    }), { numRuns: 20_000 });
  });

  it("carries a return address to writing practice unchanged", async () => {
    await fc.assert(fc.property(path, fc.constantFrom("好", "学"), (value, character) => {
      const params = lands(writingHref(character, { returnTo: value })).searchParams;
      expect(params.get("character")).toBe(character);
      expect(readReturnPath(params)).toBe(isSafeReturnPath(value) ? value : null);
    }));
  });
});

describe("numbers and search settings from the address bar", () => {
  it("reads back every lesson number and id", async () => {
    for (const lesson of upTo(99)) {
      expect(parseLessonNumber(String(lesson))).toBe(lesson);
      expect(lessonNumberOf(lessonIdFor(lesson))).toBe(lesson);
    }
    await fc.assert(fc.property(fc.string(), (value) => {
      const lesson = parseLessonNumber(value);
      if (lesson !== null) expect(String(lesson)).toBe(value);
    }));
  });

  it("either refuses a search or returns settings inside their limits", async () => {
    const value = fc.oneof(fc.constantFrom("all", "vocabulary", "hanzi", "whole", "contains", "1", "50", "51", "0", "99", "1e1", "-1", " 5"), fc.string());
    await fc.assert(fc.property(fc.dictionary(fc.constantFrom("kind", "language", "match", "q", "lesson", "limit"), value), (query) => {
      let parsed;
      try {
        parsed = parseSearchParams(new URLSearchParams(query));
      } catch {
        return;
      }
      expect(searchScopes).toContain(parsed.kind);
      expect(searchLanguages).toContain(parsed.language);
      expect(searchMatches).toContain(query.match ?? "contains");
      expect(parsed.limit).toBeGreaterThanOrEqual(1);
      expect(parsed.limit).toBeLessThanOrEqual(maxSearchLimit);
      expect(parsed.query.length).toBeLessThanOrEqual(100);
    }), { numRuns: 5000 });
  });
});
