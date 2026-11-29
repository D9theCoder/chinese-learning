import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/express" }));

import { sceneForPath } from "@/components/express/world/stage/WorldStageHost";
import { catenaryOffset, lanternSwing } from "@/components/express/world/stage/street";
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

  it("drives living street lantern and catenary motion deterministically and holds still at rest", () => {
    expect(lanternSwing(4.2, 0.3, -6.2, false, 0)).toEqual({ rx: 0, rz: 0, dz: 0 });
    expect(catenaryOffset(4.2, 0, -6.2, false)).toBe(0);

    // Rope endpoints stay pinned to the posts at |u| = 1.
    expect(catenaryOffset(3.5, -1, -6.2, true)).toBe(0);
    expect(catenaryOffset(3.5, 1, -6.2, true)).toBe(0);

    const a = lanternSwing(2.5, 0.42, -3.2, true, 0);
    const b = lanternSwing(2.5, 0.42, -3.2, true, 0);
    expect(a).toEqual(b);

    const later = lanternSwing(4.0, 0.42, -3.2, true, 0);
    expect(later).not.toEqual(a);
    expect(Math.abs(a.rz)).toBeLessThan(0.2);
    expect(Math.abs(a.rx)).toBeLessThan(0.1);
    expect(Math.abs(a.dz)).toBeLessThan(0.08);
  });
});
