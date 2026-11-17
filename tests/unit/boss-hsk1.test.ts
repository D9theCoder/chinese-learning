import { describe, expect, it } from "vitest";
import { BOSS_HSK1_VIEWBOX, bossHsk1Inner, type BossHsk1State } from "@/components/express/world/art/bosses/hsk-1/parts";

const ids = (markup: string) => [...markup.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const refs = (markup: string) => [...markup.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);

describe("HSK 1 boss art", () => {
  it("has the named parts the motion and tests rely on", () => {
    const markup = bossHsk1Inner("one");
    for (const part of ["sway", "arm-left", "arm-right", "horns", "loop", "body", "ember", "ribs", "rim-light", "talisman", "tassel", "caps", "face", "eyes", "brows", "mouth", "mouth-fire"]) {
      expect(markup, part).toContain(`data-part="${part}"`);
    }
    expect(markup.match(/data-face="idle"/g)).toHaveLength(1);
    expect(BOSS_HSK1_VIEWBOX).toBe("0 0 240 240");
  });

  it("prefixes its ids, resolves every reference and shares nothing between instances", () => {
    const markup = bossHsk1Inner("one");
    expect(markup).not.toMatch(/\bP-/);
    expect(ids(markup).sort()).toEqual(["one-body", "one-ember", "one-paper"]);
    for (const ref of refs(markup)) expect(ids(markup)).toContain(ref);
    const other = new Set(ids(bossHsk1Inner("two")));
    for (const id of ids(markup)) expect(other.has(id)).toBe(false);
    expect(markup).not.toContain("filter");
  });

  it("uses only the palette colours", () => {
    const colours = new Set([...bossHsk1Inner("one").matchAll(/#[0-9a-fA-F]{6}/g)].map((m) => m[0].toLowerCase()));
    expect([...colours].sort()).toEqual(["#141c2e", "#2a1416", "#8f2a27", "#b4872a", "#c8423b", "#e2665e", "#e3b54f", "#f4f4f0", "#ffd27a"]);
  });

  describe.each(["idle", "defeated", "triumphant"] as BossHsk1State[])("%s state", (state) => {
    const markup = bossHsk1Inner("one", state);
    it("has one face equal to the state, the same ids and resolved references", () => {
      expect(markup.match(/data-face="[a-z]+"/g)).toEqual([`data-face="${state}"`]);
      expect(ids(markup).sort()).toEqual(["one-body", "one-ember", "one-paper"]);
      for (const ref of refs(markup)) expect(ids(markup)).toContain(ref);
    });
    it("uses only the palette colours", () => {
      const colours = new Set([...markup.matchAll(/#[0-9a-fA-F]{6}/g)].map((m) => m[0].toLowerCase()));
      expect([...colours].sort()).toEqual(["#141c2e", "#2a1416", "#8f2a27", "#b4872a", "#c8423b", "#e2665e", "#e3b54f", "#f4f4f0", "#ffd27a"]);
    });
    it("shows the mouth fire except when defeated and the shade only when defeated", () => {
      expect(markup.includes('data-part="mouth-fire"')).toBe(state !== "defeated");
      expect(markup.includes('data-part="shade"')).toBe(state === "defeated");
    });
  });
});
