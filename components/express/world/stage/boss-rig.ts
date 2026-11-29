import type { Material, Mesh, MeshToonMaterial, Object3D } from "three";
import type { BossPose } from "@/lib/express/world/boss-pose";
import { mergeStatic } from "./merge";

/**
 * The Gate Lantern's moving parts, found by the node and material names
 * `scripts/art/build_boss_hsk1.py` gives them. The region diorama poses it
 * now; the duel and boss screens will drive the same rig.
 */
export type BossRig = {
  root: Object3D;
  pose: BossPose;
  /** Where the root rests; the bob and sway are added to it. */
  restY: number;
  restYaw: number;
  /** The fierce face's eyes and smirk. */
  ember: MeshToonMaterial | null;
  /** The core glowing through the gallery under the roof. */
  core: MeshToonMaterial | null;
  faces: { fierce: Object3D | null; friendly: Object3D | null };
  bells: { object: Object3D; rest: number }[];
  ropes: { object: Object3D; rest: number; side: 1 | -1 }[];
};

/** How far the rope arms swing down from guarding to lowered, in radians. */
const ROPES_DOWN = 0.38;

/** The core's glow for a pose's flame (0 out, 1 flaring). */
const coreGlow = (flame: number) => 0.4 + flame * 1.6;

/**
 * Takes a clone of the boss model: gives it its own glow materials (the model
 * cache shares materials between scenes) and sets the pose. glTF has no
 * hidden flag, so the redeemed face waits here until the pose asks for it.
 */
export function rigBoss(root: Object3D, pose: BossPose, disposables: { dispose(): void }[]): BossRig {
  const rig: BossRig = {
    root,
    pose,
    restY: root.position.y,
    restYaw: root.rotation.y,
    ember: null,
    core: null,
    faces: { fierce: root.getObjectByName("face_fierce") ?? null, friendly: root.getObjectByName("face_friendly") ?? null },
    bells: [],
    ropes: [],
  };
  const owned = new Map<Material, MeshToonMaterial>();
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const material = mesh.material as MeshToonMaterial;
    if (material.name !== "ember" && material.name !== "ember_core") return;
    let own = owned.get(material);
    if (!own) {
      own = material.clone();
      owned.set(material, own);
      disposables.push(own);
      if (material.name === "ember") rig.ember = own;
      else rig.core = own;
    }
    mesh.material = own;
  });
  for (const name of ["bell_l", "bell_r"]) {
    const bell = root.getObjectByName(name);
    if (bell) rig.bells.push({ object: bell, rest: bell.rotation.z });
  }
  for (const [name, side] of [["rope_l", 1], ["rope_r", -1]] as const) {
    const rope = root.getObjectByName(name);
    if (rope) rig.ropes.push({ object: rope, rest: rope.rotation.z, side });
  }
  setBossPose(rig, pose);
  return rig;
}

/**
 * Draws the boss in few calls: what holds still against its root is joined per
 * material, and each part that swings or is swapped is joined within itself, so
 * the arms, bells and faces still move. Call it after `outline()`, so the ink
 * shells are joined too and the same meshes keep their line.
 */
export function mergeBoss(rig: BossRig, disposables: { dispose(): void }[]) {
  const parts = [...rig.bells, ...rig.ropes].map((part) => part.object);
  for (const face of [rig.faces.fierce, rig.faces.friendly]) if (face) parts.push(face);
  mergeStatic(rig.root, new Set(parts), disposables);
  for (const part of parts) mergeStatic(part, new Set(), disposables);
}

/** Shows the pose's face and sets the arms; the glow and swing follow in `animateBoss`. */
export function setBossPose(rig: BossRig, pose: BossPose) {
  rig.pose = pose;
  if (rig.faces.fierce) rig.faces.fierce.visible = pose.face === "fierce";
  if (rig.faces.friendly) rig.faces.friendly.visible = pose.face === "friendly";
  for (const rope of rig.ropes) rope.object.rotation.z = rope.rest - rope.side * (1 - pose.ropes) * ROPES_DOWN;
  if (rig.core) rig.core.emissiveIntensity = coreGlow(pose.flame);
}

/**
 * The boss's idle life at a moment of the stage's clock: a bob and a sway
 * (slow and small once redeemed), the eyes pulsing, the core flickering and
 * the bells swinging as much as the pose says. A held clock holds the picture.
 */
export function animateBoss(rig: BossRig, time: number) {
  const calm = rig.pose.face === "friendly";
  rig.root.position.y = rig.restY + (calm ? 0.04 + Math.sin(time * 1.1) * 0.035 : 0.06 + Math.sin(time * 1.6) * 0.06);
  rig.root.rotation.y = rig.restYaw + Math.sin(time * 0.7) * (calm ? 0.06 : 0.12);
  if (rig.ember) rig.ember.emissiveIntensity = 1.4 + Math.sin(time * 3.1) * 0.45;
  if (rig.core) rig.core.emissiveIntensity = coreGlow(rig.pose.flame) + Math.sin(time * (calm ? 1.3 : 4.7)) * (calm ? 0.06 : 0.2);
  rig.bells.forEach((bell, index) => {
    bell.object.rotation.z = bell.rest + Math.sin(time * 2.6 + index * Math.PI) * 0.32 * rig.pose.bells;
  });
}
