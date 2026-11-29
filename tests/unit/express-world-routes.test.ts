import { beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
/** Region 15 stands in for a region that has no authored content yet, so the test keeps working as regions are authored. */
vi.mock("@/lib/express/world/content.server", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/express/world/content.server")>();
  return { ...original, readRegionContent: (planetId: string, order: number) => (order === 15 ? Promise.resolve(null) : original.readRegionContent(planetId, order)) };
});
import { loadCatalog } from "@/lib/express/catalog.server";
import { createExpressService, ExpressRequestError } from "@/lib/express/projection.server";
import { createRepository } from "@/lib/corpus/repository";
import { expressUrl, isExpressPagePath, isWorldPlayerPath, parseExpressResource, parseWorldPath, resolveExpressEntry, worldHref, type WorldPath } from "@/lib/express/routes";

describe("world page paths", () => {
  const cases: [string[], WorldPath | null][] = [
    [["hsk-1"], { kind: "planet", planetId: "hsk-1" }],
    [["hsk-1", "r01"], { kind: "region", planetId: "hsk-1", order: 1 }],
    [["hsk-1", "r15"], { kind: "region", planetId: "hsk-1", order: 15 }],
    [["hsk-1", "r01", "l2"], { kind: "level", planetId: "hsk-1", order: 1, index: 2 }],
    [["hsk-1", "r01", "a1"], { kind: "assessment", planetId: "hsk-1", order: 1, index: 1 }],
    [["hsk-1", "r01", "boss"], { kind: "boss", planetId: "hsk-1", order: 1 }],
    [["hsk-12", "r120", "l9"], { kind: "level", planetId: "hsk-12", order: 120, index: 9 }],
    [["hsk-1", "r1"], null],
    [["hsk-1", "r00"], null],
    [["hsk-1", "r001"], null],
    [["hsk-1", "r01", "l0"], null],
    [["hsk-1", "r01", "x2"], null],
    [["hsk-1", "r01", "boss", "x"], null],
    [["hsk-0"], null],
    [["words"], null],
    [["lessons", "4"], null],
    [[], null],
  ];
  it.each(cases)("parses %j", (path, expected) => {
    expect(parseWorldPath(path)).toEqual(expected);
    if (expected) expect(worldHref(expected).split("/").slice(2)).toEqual(path);
  });
  it("accepts only active paper Express branches in isExpressPagePath", () => {
    expect(isExpressPagePath(["hsk-1", "r01"])).toBe(false);
    expect(isExpressPagePath(["lessons", "4"])).toBe(false);
    expect(isExpressPagePath([])).toBe(false);
    expect(isExpressPagePath(["words"])).toBe(true);
    expect(isExpressPagePath(["words", "dc2-ec1", "4"])).toBe(true);
    expect(isExpressPagePath(["grammar"])).toBe(true);
    expect(isExpressPagePath(["grammar", "sentence", "dc2-ec1-l04-g01"])).toBe(true);
    expect(isExpressPagePath(["flagged"])).toBe(true);
  });
  it("resolves /express to the first published planet and redirects retired /express/lessons bookmarks", () => {
    expect(resolveExpressEntry([], null, "hsk-1")).toEqual({ kind: "map", planetId: "hsk-1" });
    expect(resolveExpressEntry(["lessons"], null, "hsk-1")).toEqual({ kind: "redirect", href: "/express" });
    expect(resolveExpressEntry(["lessons", "4"], null, "hsk-1")).toEqual({ kind: "redirect", href: "/express/hsk-1/r04" });
    expect(resolveExpressEntry(["lessons", "15"], null, "hsk-1")).toEqual({ kind: "redirect", href: "/express/hsk-1/r15" });
    expect(resolveExpressEntry(["lessons", "4"], "dc2-ec1-l04-ex02", "hsk-1")).toEqual({
      kind: "redirect",
      href: "/lessons/4?practice=dc2-ec1-l04-ex02#source-dc2-ec1-l04-ex02",
    });
    expect(resolveExpressEntry(["lessons", "4"], "../evil", "hsk-1")).toEqual({
      kind: "redirect",
      href: "/express/hsk-1/r04",
    });
    for (const path of [["words"], ["grammar"], ["flagged"], ["hsk-1"], ["hsk-1", "r01", "l1"], ["lessons", "x"], ["nope"]]) {
      expect(resolveExpressEntry(path, null, "hsk-1")).toEqual({ kind: "page" });
    }
  });
  it("recognises player routes without claiming planet or region screens", () => {
    expect(isWorldPlayerPath(["hsk-1"])).toBe(false);
    expect(isWorldPlayerPath(["hsk-1", "r01"])).toBe(false);
    expect(isWorldPlayerPath(["hsk-1", "r01", "l1"])).toBe(true);
    expect(isWorldPlayerPath(["hsk-1", "r01", "a1"])).toBe(true);
    expect(isWorldPlayerPath(["hsk-1", "r01", "boss"])).toBe(true);
    expect(isWorldPlayerPath(["lessons", "1"])).toBe(false);
  });
});

describe("world API resources", () => {
  it("parses and builds the planets and region addresses", () => {
    expect(parseExpressResource(["planets"])).toEqual({ kind: "planets" });
    expect(parseExpressResource(["regions", "hsk-1", "r03"])).toEqual({ kind: "region", planetId: "hsk-1", order: 3 });
    expect(parseExpressResource(["regions", "hsk-1", "3"])).toBeNull();
    expect(parseExpressResource(["regions", "hsk-1", "r01", "l1"])).toBeNull();
    expect(parseExpressResource(["regions", "words", "r01"])).toBeNull();
    expect(expressUrl({ kind: "planets" })).toBe("/api/corpus/express/planets");
    expect(expressUrl({ kind: "region", planetId: "hsk-1", order: 3 })).toBe("/api/corpus/express/regions/hsk-1/r03");
    expect(parseExpressResource(expressUrl({ kind: "region", planetId: "hsk-2", order: 12 }).replace("/api/corpus/express/", "").split("/"))).toEqual({ kind: "region", planetId: "hsk-2", order: 12 });
  });
});

describe("region resource", () => {
  let service: Awaited<ReturnType<typeof createExpressService>>;
  beforeAll(async () => {
    const catalog = await loadCatalog(process.cwd(), process.cwd(), "generated/express-catalog.json");
    service = await createExpressService({ catalog, curation: async () => ({}), repository: (bookId) => createRepository(process.cwd(), catalog.corpus_revision, bookId) });
  });
  const status = (promise: Promise<unknown>) => promise.then(() => 0, (error) => (error instanceof ExpressRequestError ? error.status : -1));

  it("lists planets with derived regions", async () => {
    const planets = await service.planets();
    expect(planets.map((planet) => [planet.id, planet.status, planet.regions.length])).toEqual([
      ["hsk-1", "published", 15], ["hsk-2", "preview", 0], ["hsk-3", "preview", 0], ["hsk-4", "preview", 0], ["hsk-5", "preview", 0], ["hsk-6", "locked", 0],
    ]);
  });

  it("returns authored region 1 joined with the book's vocabulary", async () => {
    const region = await service.region("hsk-1", 1);
    expect(region.status).toBe("authored");
    expect(region.region).toMatchObject({ id: "hsk-1-r01", lessonId: "dc2-ec1-l01", title: "The Hello Gate" });
    expect(region.nodes.map((node) => node.id)).toEqual([
      "hsk-1-r01-l1", "hsk-1-r01-l2", "hsk-1-r01-l3", "hsk-1-r01-a1", "hsk-1-r01-l4", "hsk-1-r01-l5", "hsk-1-r01-boss",
    ]);
    expect(region.cast.map((member) => member.id)).toEqual(["ge-chan", "xiao-deng", "a-zhu"]);
    expect(region.words["dc2-ec1-l01-v001"]).toMatchObject({ hanzi: "你", pinyin: "nǐ", meaning: "you (singular)", audio: "device-voice" });
    expect(region.words["dc2-ec1-l01-v001"].sourceHref).toContain("dc2-ec1-l01-v001");
    expect(Object.keys(region.words).sort()).toHaveLength(10);
    // Every meaning quoted by an item matches what the book says.
    for (const item of region.content!.pool) {
      if (item.type === "meaning-choice") expect(item.answer).toBe(region.words[item.wordId].meaning);
      if (item.type === "reverse-choice") expect(item.answer).toBe(region.words[item.wordId].hanzi);
    }
  });

  it("shows a region without authored content as coming soon", async () => {
    const region = await service.region("hsk-1", 15);
    expect(region).toMatchObject({ status: "coming-soon", content: null, nodes: [], words: {} });
    expect(region.region).toMatchObject({ id: "hsk-1-r15", lessonId: "dc2-ec1-l15", title: null });
  });

  it("refuses locked, unknown and out-of-range addresses", async () => {
    expect(await status(service.region("hsk-2", 1))).toBe(403);
    expect(await status(service.region("hsk-9", 1))).toBe(404);
    expect(await status(service.region("hsk-1", 16))).toBe(404);
    expect(await status(service.region("hsk-1", 0))).toBe(404);
  });
});
