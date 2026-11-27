import type { Mesh, ShaderMaterial } from "three";
import { describe, expect, it } from "vitest";
import { CARD_BURN_SECONDS, createBossEffects } from "@/components/express/world/stage/boss-fx3d";

const cardsOf = (effects: ReturnType<typeof createBossEffects>) => effects.group.children[0].children as Mesh[];
const burnOf = (card: Mesh) => (card.material as ShaderMaterial).uniforms.uBurn.value as number;
const visible = (effects: ReturnType<typeof createBossEffects>) => cardsOf(effects).map((card) => card.visible);

describe("boss talisman shield and reveal effects", () => {
  it("seeds a shield as it stands: burned cards gone, nothing burning", () => {
    const effects = createBossEffects();
    effects.setShield({ count: 6, cracked: 2 }, false, 0, false);
    effects.update(0, 0, true, 300);
    expect(visible(effects)).toEqual([false, false, true, true, true, true]);
    expect(effects.busy(0)).toBe(false);
    effects.dispose();
  });

  it("burns each newly left question's card from the bottom up, then drops it", () => {
    const effects = createBossEffects();
    effects.setShield({ count: 4, cracked: 0 }, false, 0, false);
    effects.setShield({ count: 4, cracked: 1 }, false, 1000, false);
    expect(effects.busy(1000)).toBe(true);
    effects.update(1000 + CARD_BURN_SECONDS * 500, 1, true, 300);
    expect(cardsOf(effects)[0].visible).toBe(true);
    expect(burnOf(cardsOf(effects)[0])).toBeCloseTo(0.5, 1);
    effects.update(1000 + CARD_BURN_SECONDS * 1000 + 50, 1, true, 300);
    expect(cardsOf(effects)[0].visible).toBe(false);
    effects.dispose();
  });

  it("shows the settled picture without motion: a left card is simply gone", () => {
    const effects = createBossEffects();
    effects.setShield({ count: 3, cracked: 0 }, false, 0, true);
    effects.setShield({ count: 3, cracked: 1 }, false, 100, false);
    effects.update(110, 0, false, 300);
    expect(visible(effects)).toEqual([false, true, true]);
    expect(cardsOf(effects).every((card) => burnOf(card) === 0)).toBe(true);
    effects.dispose();
  });

  it("stands the whole shield again on a retry, forming it anew", () => {
    const effects = createBossEffects();
    effects.setShield({ count: 3, cracked: 3 }, false, 0, false);
    effects.setShield({ count: 3, cracked: 0 }, false, 5000, false);
    expect(effects.busy(5000)).toBe(true);
    effects.update(9000, 0, true, 300);
    expect(visible(effects)).toEqual([true, true, true]);
    effects.dispose();
  });

  it("plays a reveal beat once, and not at all without motion", () => {
    const effects = createBossEffects();
    effects.react("hit", 0);
    expect(effects.reaction(200, true)).toMatchObject({ kind: "hit" });
    expect(effects.reaction(200, false)).toBeNull();
    expect(effects.reaction(1000, true)).toBeNull();
    effects.react("miss", 2000);
    expect(effects.reaction(2100, true)?.kind).toBe("miss");
    effects.stopReaction();
    expect(effects.reaction(2100, true)).toBeNull();
    effects.dispose();
  });

  it("builds the shadow duel's cards in its ink-violet", () => {
    const effects = createBossEffects();
    effects.setShield({ count: 2, cracked: 0 }, true, 0, false);
    const paper = (cardsOf(effects)[0].material as ShaderMaterial).uniforms.uPaper.value;
    expect(paper.getHexString()).toBe("4a4270");
    effects.dispose();
  });
});
