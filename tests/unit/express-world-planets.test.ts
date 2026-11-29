import { describe, expect, it } from "vitest";
import planetsFile from "@/lib/express/world/planets.json";
import catalog from "@/generated/express-catalog.json";
import { buildPlanets, deriveRegions, regionId, regionNodes, assessmentLevels } from "@/lib/express/world/planets";
import type { PlanetConfig } from "@/lib/express/world/types";

const configs = planetsFile.planets as PlanetConfig[];
const shape = (nodes: ReturnType<typeof regionNodes>) =>
  nodes.map((node) => (node.kind === "level" ? `L${node.index}` : node.kind === "assessment" ? `A${node.index}` : "BOSS")).join(" ");

describe("planet configuration", () => {
  it("publishes HSK 1 from the mounted book, previews HSK 2 to 5 and locks the rest", () => {
    const planets = buildPlanets(configs, catalog.books);
    const hsk1 = planets[0];
    expect(hsk1).toMatchObject({ id: "hsk-1", status: "published", bookIds: ["dc2-ec1"] });
    expect(hsk1.regions).toHaveLength(15);
    expect(hsk1.regions[0]).toMatchObject({ id: "hsk-1-r01", lessonId: "dc2-ec1-l01", order: 1, lessonNumber: 1 });
    expect(hsk1.regions[14]).toMatchObject({ id: "hsk-1-r15", lessonId: "dc2-ec1-l15" });
    for (const locked of planets.slice(1)) {
      expect(locked.status).toBe(locked.id === "hsk-6" ? "locked" : "preview");
      expect(locked.regions).toEqual([]);
    }
  });

  it("derives regions for a fixture second planet and book with no code change", () => {
    const fixtureBook = { id: "fx-ec2", chapters: [
      { lessonNumber: 2, lessonId: "fx-ec2-l02" }, { lessonNumber: 1, lessonId: "fx-ec2-l01" }, { lessonNumber: 3, lessonId: "fx-ec2-l03" },
    ] };
    const second: PlanetConfig = { id: "hsk-2", hskLevel: 2, title: "Fixture", status: "published", bookIds: ["fx-ec2"], artId: "planet-hsk-2" };
    const planets = buildPlanets([second, configs[0]], [...catalog.books, fixtureBook]);
    expect(planets.map((planet) => planet.id)).toEqual(["hsk-1", "hsk-2"]);
    expect(planets[1].regions.map((region) => [region.id, region.lessonId, region.order])).toEqual([
      ["hsk-2-r01", "fx-ec2-l01", 1], ["hsk-2-r02", "fx-ec2-l02", 2], ["hsk-2-r03", "fx-ec2-l03", 3],
    ]);
  });

  it("concatenates several books and rejects unmounted books and duplicates", () => {
    const books = [{ id: "a", chapters: [{ lessonNumber: 1, lessonId: "a-l01" }] }, { id: "b", chapters: [{ lessonNumber: 1, lessonId: "b-l01" }] }];
    const planet: PlanetConfig = { id: "hsk-3", hskLevel: 3, title: "T", status: "published", bookIds: ["a", "b"], artId: "x" };
    expect(deriveRegions(planet, books).map((region) => region.id)).toEqual(["hsk-3-r01", "hsk-3-r02"]);
    expect(() => deriveRegions({ ...planet, bookIds: ["missing"] }, books)).toThrow(/unmounted/u);
    expect(deriveRegions({ ...planet, status: "locked" }, books)).toEqual([]);
    expect(() => buildPlanets([planet, planet], books)).toThrow(/Duplicate/u);
    expect(regionId("hsk-1", 12)).toBe("hsk-1-r12");
  });
});

describe("region node order", () => {
  it("places an assessment after every third level and the boss last", () => {
    expect(shape(regionNodes("hsk-1-r01", 3))).toBe("L1 L2 L3 A1 BOSS");
    expect(shape(regionNodes("hsk-1-r01", 4))).toBe("L1 L2 L3 A1 L4 BOSS");
    expect(shape(regionNodes("hsk-1-r01", 5))).toBe("L1 L2 L3 A1 L4 L5 BOSS");
    // File 03's printed six-level example keeps the second assessment before the boss.
    expect(shape(regionNodes("hsk-1-r01", 6))).toBe("L1 L2 L3 A1 L4 L5 L6 A2 BOSS");
    expect(shape(regionNodes("hsk-1-r01", 7))).toBe("L1 L2 L3 A1 L4 L5 L6 A2 L7 BOSS");
    expect(regionNodes("hsk-1-r01", 5).map((node) => node.id)).toEqual([
      "hsk-1-r01-l1", "hsk-1-r01-l2", "hsk-1-r01-l3", "hsk-1-r01-a1", "hsk-1-r01-l4", "hsk-1-r01-l5", "hsk-1-r01-boss",
    ]);
    expect(() => regionNodes("x", 0)).toThrow();
  });
  it("names the levels an assessment covers", () => {
    expect(assessmentLevels(3)).toEqual([1, 2, 3]);
    expect(assessmentLevels(6)).toEqual([4, 5, 6]);
  });
});
