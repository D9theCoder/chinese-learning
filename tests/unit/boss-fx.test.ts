import { describe, expect, it } from "vitest";
import { BOSS_FX_VIEWBOX, bossFxInner, type BossFxKind } from "@/components/express/world/art/boss-fx/parts";

const has = (markup: string, part: string) => markup.includes(`data-part="${part}"`);

describe("boss effect art", () => {
  it("has the parts each kind needs and nothing else", () => {
    const hit = bossFxInner("hit");
    const partial = bossFxInner("partial");
    const miss = bossFxInner("miss");
    for (const part of ["slash", "ring", "burst", "sparks"]) expect(has(hit, part), `hit ${part}`).toBe(true);
    for (const part of ["slash", "burst", "sparks"]) expect(has(partial, part), `partial ${part}`).toBe(true);
    expect(has(partial, "ring")).toBe(false);
    for (const part of ["swish", "swish-trail"]) expect(has(miss, part), `miss ${part}`).toBe(true);
    for (const part of ["slash", "burst", "ring", "sparks"]) expect(has(miss, part)).toBe(false);
    expect(BOSS_FX_VIEWBOX).toBe("0 0 320 320");
  });

  it("carries no ids or inline style and uses only the palette", () => {
    const colours = new Set<string>();
    for (const kind of ["hit", "partial", "miss"] as BossFxKind[]) {
      const markup = bossFxInner(kind);
      expect(markup).not.toMatch(/\sid=|style=|filter/);
      for (const match of markup.matchAll(/#[0-9a-fA-F]{6}/g)) colours.add(match[0].toLowerCase());
    }
    expect([...colours].sort()).toEqual(["#141c2e", "#b8b4ab", "#e3b54f", "#f4f4f0", "#ffd27a"]);
  });
});
