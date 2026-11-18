import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PLANET_SOURCES } from "../../scripts/planet-sources.mjs";

const root = process.cwd();
const manifest = JSON.parse(readFileSync(resolve(root, "public/planets/planets.json"), "utf8")) as Record<string, { file: string; source: string; size: number }>;

describe("planet WebP exports", () => {
  it("has a WebP for every drawn planet, recorded in the manifest", () => {
    expect(Object.keys(manifest)).toEqual(PLANET_SOURCES.map((source) => source.id));
    for (const source of PLANET_SOURCES) {
      const entry = manifest[source.id];
      expect(entry.file).toBe(`${source.id}.webp`);
      const path = resolve(root, "public/planets", entry.file);
      expect(existsSync(path), path).toBe(true);
      // RIFF....WEBP: a real WebP, and small enough for the star chart.
      const bytes = readFileSync(path);
      expect(bytes.subarray(0, 4).toString("ascii")).toBe("RIFF");
      expect(bytes.subarray(8, 12).toString("ascii")).toBe("WEBP");
      expect(bytes.length).toBeLessThan(80_000);
    }
  });

  it("matches the drawings (run npm run planets:export after changing a planet)", async () => {
    for (const source of PLANET_SOURCES) {
      const parts = await import(/* @vite-ignore */ source.module.replace("../", "../../"));
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${parts[source.viewBox]}" width="${manifest[source.id].size}" height="${manifest[source.id].size}">${parts[source.inner]("p")}</svg>`;
      expect(createHash("sha256").update(svg).digest("hex").slice(0, 16), source.id).toBe(manifest[source.id].source);
    }
  });
});
