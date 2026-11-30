import type { Object3D } from "three";
import type { BossPose } from "@/lib/express/world/boss-pose";

/** A boss on the duel and boss screens: its fierce and calm paintings, swapped by the pose. */
export type BossRig = {
  root: Object3D;
  pose: BossPose;
  /** Where the root rests; the bob and sway are added to it. */
  restY: number;
  restYaw: number;
  faces: { fierce: Object3D; friendly: Object3D };
};

/** Shows the pose's face. */
export function setBossPose(rig: BossRig, pose: BossPose) {
  rig.pose = pose;
  rig.faces.fierce.visible = pose.face === "fierce";
  rig.faces.friendly.visible = pose.face === "friendly";
}

/**
 * The boss's idle life at a moment of the stage's clock: a bob and a sway,
 * slow and small once redeemed. A held clock holds the picture.
 */
export function animateBoss(rig: BossRig, time: number) {
  const calm = rig.pose.face === "friendly";
  rig.root.position.y = rig.restY + (calm ? 0.04 + Math.sin(time * 1.1) * 0.035 : 0.06 + Math.sin(time * 1.6) * 0.06);
  rig.root.rotation.y = rig.restYaw + Math.sin(time * 0.7) * (calm ? 0.06 : 0.12);
}
