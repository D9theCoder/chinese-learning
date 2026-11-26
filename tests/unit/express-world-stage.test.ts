import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/express" }));

import { sceneForPath } from "@/components/express/world/stage/WorldStageHost";
import { biomeFor, biomes, chartSky } from "@/components/express/world/stage/biomes";
import planetFile from "@/lib/express/world/planets.json";

describe("world stage scenes", () => {
  it("shows space only in orbit: the landing and the star chart", () => {
    expect(sceneForPath("/express")).toEqual({ kind: "orbit", planetId: "hsk-1" });
    expect(sceneForPath("/express/hsk-1")).toEqual({ kind: "orbit", planetId: "hsk-1" });
    expect(sceneForPath("/express/chart")).toEqual({ kind: "chart" });
  });

  it("puts a region and its levels on the planet's ground", () => {
    expect(sceneForPath("/express/hsk-1/r01")).toEqual({ kind: "ground", planetId: "hsk-1" });
    expect(sceneForPath("/express/hsk-1/r01/l2")).toEqual({ kind: "ground", planetId: "hsk-1" });
    expect(sceneForPath("/express/hsk-1/r01/a1")).toEqual({ kind: "ground", planetId: "hsk-1" });
    expect(sceneForPath("/express/hsk-1/r01/boss")).toEqual({ kind: "ground", planetId: "hsk-1" });
  });

  it("leaves the paper pages and other areas without a sky", () => {
    expect(sceneForPath("/express/words")).toBeNull();
    expect(sceneForPath("/express/grammar")).toBeNull();
    expect(sceneForPath("/express/flagged")).toBeNull();
    expect(sceneForPath("/learn")).toBeNull();
    expect(sceneForPath(null)).toBeNull();
  });

  it("gives every planet its own sky, and the chart its own plate", () => {
    for (const planet of planetFile.planets) expect(biomes[planet.id]).toBeDefined();
    expect(biomeFor("unknown")).toBe(biomes["hsk-1"]);
    expect(chartSky.plate?.landscape).toMatch(/^\/world\/sky\/.+\.webp$/);
  });
});
