import { describe, expect, it } from "vitest";
import { LANTERN_STAR_VIEWBOX, lanternStarInner, type LanternStarState } from "@/components/express/world/art/lantern-star/parts";

const parts = (markup: string) => [...markup.matchAll(/data-part="([^"]+)"/g)].map((m) => m[1]);

describe("Lantern star", () => {
  it("has the parts of each state", () => {
    expect(parts(lanternStarInner("dim", "one"))).toEqual(["star", "core"]);
    expect(parts(lanternStarInner("current", "one"))).toEqual(["star", "outer-ring", "core", "ring"]);
    expect(parts(lanternStarInner("lit", "one"))).toEqual(["star", "halo", "fittings", "core", "flame", "ribs", "ring"]);
    expect(LANTERN_STAR_VIEWBOX).toBe("0 0 44 44");
  });

  it.each(["dim", "current"] as LanternStarState[])("%s needs no ids, gradients or filters", (state) => {
    expect(lanternStarInner(state, "one")).not.toMatch(/\sid="|Gradient|filter|url\(/);
  });

  it("gives the lit halo one prefixed id and no filter", () => {
    const lit = lanternStarInner("lit", "one");
    expect([...lit.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])).toEqual(["one-halo"]);
    expect([...lit.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1])).toEqual(["one-halo"]);
    expect(lit).not.toMatch(/\bP-|filter/);
    const other = lanternStarInner("lit", "two");
    expect(other).toContain('id="two-halo"');
    expect(other).not.toContain("one-halo");
  });

  it.each(["dim", "current", "lit"] as LanternStarState[])("%s keeps opacity in fill and stroke so the flicker multiplies", (state) => {
    expect(lanternStarInner(state, "one")).not.toMatch(/\sopacity="/);
  });

  it("uses only the palette colours", () => {
    const colours = new Set(
      (["dim", "current", "lit"] as const).flatMap((state) => [...lanternStarInner(state, "one").matchAll(/#[0-9a-fA-F]{6}/g)].map((m) => m[0].toLowerCase())),
    );
    expect([...colours].sort()).toEqual(["#4a5470", "#b4872a", "#b8b4ab", "#e3b54f", "#f4f4f0", "#ffd27a"]);
  });
});
