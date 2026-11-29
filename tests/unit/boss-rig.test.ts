import { describe, expect, it } from "vitest";
import { BoxGeometry, Group, Mesh, MeshToonMaterial, type Object3D } from "three";
import { animateBoss, mergeBoss, rigBoss, setBossPose } from "@/components/express/world/stage/boss-rig";
import { outline } from "@/components/express/world/stage/kit";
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

/** The GLB's shape: each node a group of one mesh per material. */
function groupedBoss() {
  const geometry = new BoxGeometry();
  const materials = new Map<string, MeshToonMaterial>();
  const material = (name: string) => materials.get(name) ?? materials.set(name, new MeshToonMaterial({ name })).get(name)!;
  const root = new Group();
  const node = (name: string, names: string[]) => {
    const group = new Group();
    group.name = name;
    names.forEach((materialName, index) => {
      const mesh = new Mesh(geometry, material(materialName));
      mesh.name = `${name}_${index + 1}`;
      group.add(mesh);
    });
    root.add(group);
  };
  node("body", ["boss_cinnabar", "boss_gold"]);
  node("crown", ["boss_gold", "boss_cinnabar"]);
  node("face_fierce", ["boss_brow_dark", "ember"]);
  node("face_friendly", ["face_ink", "face_ink"]);
  for (const name of ["bell_l", "bell_r", "rope_l", "rope_r"]) node(name, ["boss_gold", "boss_gold"]);
  return root;
}

const meshesIn = (root: Object3D) => {
  const meshes: Mesh[] = [];
  root.traverse((object) => {
    if ((object as Mesh).isMesh) meshes.push(object as Mesh);
  });
  return meshes;
};
const triangles = (root: Object3D) => meshesIn(root).reduce((sum, mesh) => sum + mesh.geometry.index!.count / 3, 0);

describe("merged boss", () => {
  const rest = bossPose({ phase: "rest", total: 0, answered: 0, defeated: false });

  it("draws each still material once and keeps every moving part to itself", () => {
    const root = groupedBoss();
    const rig = rigBoss(root, rest, []);
    outline(root, 0.004);
    const before = { meshes: meshesIn(root).length, triangles: triangles(root) };
    const disposables: { dispose(): void }[] = [];
    mergeBoss(rig, disposables);
    expect(meshesIn(root).length).toBeLessThan(before.meshes);
    expect(triangles(root)).toBe(before.triangles);
    // Two materials and the ink for the body and crown together.
    expect(root.children.filter((child) => (child as Mesh).isMesh)).toHaveLength(3);
    // A bell is its own gold and ink, still under its own node.
    for (const { object } of [...rig.bells, ...rig.ropes]) {
      expect(object.parent).toBe(root);
      expect(meshesIn(object)).toHaveLength(2);
    }
    expect(disposables.length).toBeGreaterThan(0);
  });

  it("still swaps faces and lowers the arms once joined", () => {
    const root = groupedBoss();
    const rig = rigBoss(root, rest, []);
    mergeBoss(rig, []);
    setBossPose(rig, bossPose({ phase: "rest", total: 0, answered: 0, defeated: true }));
    expect(rig.faces.fierce!.visible).toBe(false);
    expect(rig.faces.friendly!.visible).toBe(true);
    expect(meshesIn(rig.faces.friendly!)).toHaveLength(1);
    expect(rig.ropes[0].object.rotation.z).toBeLessThan(0);
    animateBoss(rig, 0.6);
    expect(rig.bells[0].object.parent).toBe(root);
  });
});
