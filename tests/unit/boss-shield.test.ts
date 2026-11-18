import { describe, expect, it } from "vitest";
import { BOSS_SHIELD_VIEWBOX, bossShieldInner } from "@/components/express/world/art/boss-shield/parts";

const count = (markup: string, needle: string) => markup.split(needle).length - 1;

describe("boss shield art", () => {
  it("draws one segment per question and cracks the first `cracked` ones", () => {
    for (const [total, cracked] of [[12, 0], [12, 5], [12, 12], [6, 3]] as const) {
      const markup = bossShieldInner(total, cracked);
      expect(count(markup, 'data-part="segment"'), `${total}/${cracked}`).toBe(total);
      expect(count(markup, 'data-state="cracked"')).toBe(cracked);
      expect(count(markup, 'data-state="intact"')).toBe(total - cracked);
      expect(count(markup, 'data-part="fissure"')).toBe(cracked);
    }
    expect(BOSS_SHIELD_VIEWBOX).toBe("0 0 320 320");
  });

  it("marks at most one fresh segment, and only a cracked one", () => {
    expect(count(bossShieldInner(12, 5, 4), "data-fresh")).toBe(1);
    expect(count(bossShieldInner(12, 5, null), "data-fresh")).toBe(0);
    expect(count(bossShieldInner(12, 5, 9), "data-fresh")).toBe(0);
  });

  it("carries no answer data, ids or inline style, and uses only the palette", () => {
    const markup = bossShieldInner(12, 7, 6);
    expect(markup).not.toMatch(/\sid=|style=|filter|correct|wrong/);
    const colours = new Set([...markup.matchAll(/#[0-9a-fA-F]{6}/g)].map((m) => m[0].toLowerCase()));
    expect([...colours].sort()).toEqual(["#4a5470", "#b4872a", "#e3b54f", "#f4f4f0", "#ffd27a"]);
  });

  it("looks the same for the same crack count: nothing but the count and the fresh index can change it", () => {
    expect(bossShieldInner(12, 4, null)).toBe(bossShieldInner(12, 4));
  });
});
