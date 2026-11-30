import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/express" }));

import { sceneForPath } from "@/components/express/world/stage/WorldStageHost";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { biomeFor, biomes, chartSky, globeFor, globes, groundBackdrop } from "@/components/express/world/stage/biomes";
import planetFile from "@/lib/express/world/planets.json";

describe("world stage scenes", () => {
  it("shows space only on the star chart; a planet landing stands on its ground", () => {
    expect(sceneForPath("/express")).toEqual({ kind: "ground", planetId: "hsk-1" });
    expect(sceneForPath("/express/hsk-1")).toEqual({ kind: "ground", planetId: "hsk-1" });
    expect(sceneForPath("/express/chart")).toEqual({ kind: "chart" });
  });

  it("puts a region on the planet's ground and its levels, duels and boss in its chapter's scene", () => {
    expect(sceneForPath("/express/hsk-1/r01")).toEqual({ kind: "ground", planetId: "hsk-1" });
    expect(sceneForPath("/express/hsk-1/r01/l2")).toEqual({ kind: "street", planetId: "hsk-1", chapter: "r01" });
    expect(sceneForPath("/express/hsk-1/r01/a1")).toEqual({ kind: "street", planetId: "hsk-1", chapter: "r01" });
    expect(sceneForPath("/express/hsk-1/r01/boss")).toEqual({ kind: "street", planetId: "hsk-1", chapter: "r01" });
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

  it("falls back to the planet's own ground sky, never space, without WebGL", () => {
    const backdrop = groundBackdrop(biomes["hsk-1"].ground);
    expect(backdrop.sky).toContain("linear-gradient(180deg, rgb(16 35 58 / 1) 0%, rgb(227 154 87 / 1) 82%)");
    expect(backdrop.far).toBe("rgb(31 61 58 / 1)");
    expect(backdrop.near).toMatch(/^rgb\(17 34 32 \/ 1\)$/);
  });

  it("gives every planet a globe whose maps and still are shipped", () => {
    const shipped = (url: string) => existsSync(join(process.cwd(), "public", url));
    for (const planet of planetFile.planets) {
      const look = globes[planet.id];
      expect(look, planet.id).toBeDefined();
      expect(shipped(look.map.sm), look.map.sm).toBe(true);
      if (look.map.lg) expect(shipped(look.map.lg), look.map.lg).toBe(true);
      expect(shipped(look.still), look.still).toBe(true);
      if (look.ring) expect(look.ring.outer).toBeLessThan(1.95);
    }
    expect(globeFor("unknown")).toBe(globes["hsk-1"]);
  });
});
