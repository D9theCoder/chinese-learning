import { describe, expect, it } from "vitest";
import { Group, Mesh } from "three";
import { animateBoss, setBossPose, type BossRig } from "@/components/express/world/stage/boss-rig";
import { bossPose } from "@/lib/express/world/boss-pose";

const standing = bossPose({ phase: "rest", total: 0, answered: 0, defeated: false });
const beaten = bossPose({ phase: "rest", total: 0, answered: 0, defeated: true });

function rig(restY = 0): BossRig {
  const root = new Group();
  root.position.y = restY;
  const fierce = new Mesh();
  const friendly = new Mesh();
  root.add(fierce, friendly);
  return { root, pose: standing, restY, restYaw: 0, faces: { fierce, friendly } };
}

describe("boss rig", () => {
  it("shows the fierce painting while the boss stands and the calm one once beaten", () => {
    const boss = rig();
    setBossPose(boss, standing);
    expect([boss.faces.fierce.visible, boss.faces.friendly.visible]).toEqual([true, false]);
    setBossPose(boss, beaten);
    expect([boss.faces.fierce.visible, boss.faces.friendly.visible]).toEqual([false, true]);
    expect(boss.pose).toBe(beaten);
  });

  it("holds the picture when the clock is held, and bobs around where the boss rests", () => {
    const boss = rig(2);
    animateBoss(boss, 3.2);
    const first = { y: boss.root.position.y, yaw: boss.root.rotation.y };
    animateBoss(boss, 3.2);
    expect({ y: boss.root.position.y, yaw: boss.root.rotation.y }).toEqual(first);
    expect(Math.abs(boss.root.position.y - 2)).toBeLessThan(0.2);
  });
});
