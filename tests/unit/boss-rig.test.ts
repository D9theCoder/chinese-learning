import { describe, expect, it } from "vitest";
import { BoxGeometry, Group, Mesh, MeshToonMaterial } from "three";
import { animateBoss, rigBoss, setBossPose } from "@/components/express/world/stage/boss-rig";
import { bossPose } from "@/lib/express/world/boss-pose";

/** A stand-in for the boss GLB: the nodes and materials the rig looks for. */
function fakeBoss() {
  const geometry = new BoxGeometry();
  const ember = new MeshToonMaterial({ name: "ember" });
  const core = new MeshToonMaterial({ name: "ember_core" });
  const root = new Group();
  const node = (name: string, material = new MeshToonMaterial({ name: "boss_gold" })) => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    root.add(mesh);
    return mesh;
  };
  node("body", new MeshToonMaterial({ name: "boss_cinnabar" }));
  const fierce = node("face_fierce", ember);
  const friendly = node("face_friendly", new MeshToonMaterial({ name: "face_ink" }));
  const flame = node("inner_flame", core);
  const ropeL = node("rope_l");
  const ropeR = node("rope_r");
  const bellL = node("bell_l");
  const bellR = node("bell_r");
  return { root, ember, core, fierce, friendly, flame, ropeL, ropeR, bellL, bellR };
}

describe("boss rig", () => {
  it("shows only the fierce face while the boss stands, arms raised", () => {
    const boss = fakeBoss();
    const disposables: { dispose(): void }[] = [];
    const rig = rigBoss(boss.root, bossPose({ phase: "rest", total: 0, answered: 0, defeated: false }), disposables);
    expect(boss.fierce.visible).toBe(true);
    expect(boss.friendly.visible).toBe(false);
    expect(boss.ropeL.rotation.z).toBe(0);
    expect(boss.ropeR.rotation.z).toBe(0);
    expect(rig.ember).not.toBeNull();
    expect(rig.core).not.toBeNull();
  });

  it("gives the clone its own glow materials, so other scenes sharing the model keep theirs", () => {
    const boss = fakeBoss();
    const disposables: { dispose(): void }[] = [];
    const rig = rigBoss(boss.root, bossPose({ phase: "rest", total: 0, answered: 0, defeated: false }), disposables);
    expect(boss.fierce.material).toBe(rig.ember);
    expect(rig.ember).not.toBe(boss.ember);
    expect(boss.flame.material).toBe(rig.core);
    expect(rig.core).not.toBe(boss.core);
    expect(disposables).toHaveLength(2);
  });

  it("redeems a beaten boss: the friendly face, arms lowered toward the body, a calmer core", () => {
    const boss = fakeBoss();
    const rig = rigBoss(boss.root, bossPose({ phase: "rest", total: 0, answered: 0, defeated: false }), []);
    const fierceGlow = rig.core!.emissiveIntensity;
    setBossPose(rig, bossPose({ phase: "rest", total: 0, answered: 0, defeated: true }));
    expect(boss.fierce.visible).toBe(false);
    expect(boss.friendly.visible).toBe(true);
    // The left arm (+x) swings clockwise and the right one counter-clockwise, both down toward the body.
    expect(boss.ropeL.rotation.z).toBeLessThan(0);
    expect(boss.ropeR.rotation.z).toBeGreaterThan(0);
    expect(rig.core!.emissiveIntensity).toBeLessThan(fierceGlow);
  });

  it("holds the picture when the clock is held, and bobs around where the boss rests", () => {
    const boss = fakeBoss();
    boss.root.position.y = 2;
    const rig = rigBoss(boss.root, bossPose({ phase: "rest", total: 0, answered: 0, defeated: false }), []);
    animateBoss(rig, 3.2);
    const first = { y: boss.root.position.y, bell: boss.bellL.rotation.z, glow: rig.ember!.emissiveIntensity };
    animateBoss(rig, 3.2);
    expect({ y: boss.root.position.y, bell: boss.bellL.rotation.z, glow: rig.ember!.emissiveIntensity }).toEqual(first);
    expect(Math.abs(boss.root.position.y - 2)).toBeLessThan(0.2);
  });
});
