import { describe, expect, it } from "vitest";
import { BOSS_SHADOW_VIEWBOX, bossShadowInner, type BossShadowState } from "@/components/express/world/art/boss-shadow/parts";

const ids = (markup: string) => [...markup.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const refs = (markup: string) => [...markup.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);
const count = (markup: string, part: string) => markup.split(`data-part="${part}"`).length - 1;

describe("HSK 1 boss shadow art", () => {
  it("has the named parts the motion and tests rely on", () => {
    const markup = bossShadowInner("one");
    for (const part of ["sway", "rim", "dark", "ember", "ribs", "caps", "talisman", "face", "eyes", "brows", "mouth", "mouth-fire"]) {
      expect(markup, part).toContain(`data-part="${part}"`);
    }
    expect(BOSS_SHADOW_VIEWBOX).toBe("0 0 240 240");
  });

  it("draws arms and tassel in both the edge and the dark pass (deliberate)", () => {
    const markup = bossShadowInner("one");
    for (const part of ["arm-left", "arm-right", "tassel"]) expect(count(markup, part), part).toBe(2);
  });

  it("is not the boss: it never carries the boss's marker", () => {
    expect(bossShadowInner("one")).not.toContain("data-boss-art");
  });

  it("prefixes its ids, resolves every reference and shares nothing between instances", () => {
    const markup = bossShadowInner("one");
    expect(markup).not.toMatch(/\bP-/);
    expect(ids(markup).sort()).toEqual(["one-body", "one-ember", "one-smoke"]);
    for (const ref of refs(markup)) expect(ids(markup)).toContain(ref);
    const other = new Set(ids(bossShadowInner("two")));
    for (const id of ids(markup)) expect(other.has(id)).toBe(false);
    expect(markup).not.toContain("filter");
  });

  describe.each(["idle", "defeated", "triumphant"] as BossShadowState[])("%s state", (state) => {
    const markup = bossShadowInner("one", state);
    it("has one face equal to the state", () => {
      expect(markup.match(/data-face="[a-z]+"/g)).toEqual([`data-face="${state}"`]);
    });
    it("shows the mouth fire except when defeated", () => {
      expect(markup.includes('data-part="mouth-fire"')).toBe(state !== "defeated");
    });
    it("uses only the palette colours (no blue or purple)", () => {
      const colours = new Set([...markup.matchAll(/#[0-9a-fA-F]{6}/g)].map((m) => m[0].toLowerCase()));
      const allowed = ["#0b1120", "#141c2e", "#26304a", "#4a5470", "#b8b4ab", "#c8423b", "#e2665e", "#ffd27a"];
      for (const colour of colours) expect(allowed, colour).toContain(colour);
    });
  });
});
