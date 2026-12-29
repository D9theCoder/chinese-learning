import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { artForPath } from "@/components/express/world/stage/WorldStageHost";
import { geChanArt } from "@/lib/express/world/art";

describe("art loaded ahead", () => {
  it("names files that exist, for every kind of painted screen", () => {
    const paths = ["/express", "/express/hsk-1", "/express/hsk-1/r06", "/express/hsk-1/r06/l1", "/express/hsk-1/r06/boss", "/express/hsk-3/r01"];
    for (const path of paths) {
      const art = artForPath(path);
      expect(art.length, path).toBeGreaterThan(0);
      expect(art.filter((url) => !existsSync(`public${url}`)), path).toEqual([]);
    }
    expect(artForPath("/express/hsk-1/r06").some((url) => url.includes("/r06/"))).toBe(true);
    for (const path of ["/express/chart", "/express/words", "/lessons", null]) expect(artForPath(path), String(path)).toEqual([]);
  });

  it("knows the pictures Ge-chan's manifest and the sheets name", () => {
    const manifest = JSON.parse(readFileSync(`public${geChanArt.manifest}`, "utf8"));
    expect([manifest.image, manifest.faceAtlas]).toEqual([geChanArt.image, geChanArt.faceAtlas]);
    const art = [...artForPath("/express/hsk-1"), ...artForPath("/express/hsk-1/r06")];
    for (const sheet of art.filter((url) => /(?:atlas|map)\.json$/.test(url))) {
      const image = JSON.parse(readFileSync(`public${sheet}`, "utf8")).meta.image as string;
      expect(art).toContain(sheet.replace(/[^/]+$/, image));
    }
  });
});
