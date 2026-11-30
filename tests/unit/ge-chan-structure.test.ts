import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { evaluatePuppetPose, type GeChanPuppetManifest } from "@/components/express/world/stage/ge-chan-puppet";
import { GE_CHAN_PUPPET, GE_CHAN_ROOT, jointPivot, type GeChanJoint, type GeChanNode } from "@/lib/express/world/ge-chan-structure";

const manifest = JSON.parse(readFileSync(join(process.cwd(), "public/world/cast/ge-chan-puppet.json"), "utf8")) as GeChanPuppetManifest;

/** Every node, depth first: the order the renderers draw in. */
const walk = (nodes: readonly GeChanNode[]): GeChanNode[] => nodes.flatMap((node) => ("joint" in node ? [node, ...walk(node.children)] : [node]));
const all = walk(GE_CHAN_PUPPET);
const joints = all.filter((node): node is GeChanJoint => "joint" in node);

describe("Ge-chan's shared structure", () => {
  it("draws every packed part and both face decals once, back to front", () => {
    const layers = all.flatMap((node) => ("part" in node ? [node.part] : "face" in node ? [node.face] : []));
    expect(layers).toEqual(["leg_r", "leg_l", "arm_r_brush", "arm_l", "torso_skirt", "charm", "sprout_l", "sprout_r", "head_base", "eyes", "mouth", "bangs_front"]);
    expect(layers.filter((layer) => layer !== "eyes" && layer !== "mouth").sort()).toEqual(Object.keys(manifest.parts).sort());
  });

  it("moves something with every value a pose carries", () => {
    const read = [GE_CHAN_ROOT.lift, GE_CHAN_ROOT.scaleX, GE_CHAN_ROOT.scaleY, ...joints.flatMap((node) => [node.turn, ...(node.lift ? [node.lift] : [])])];
    expect([...read].sort()).toEqual(Object.keys(evaluatePuppetPose("idle", 0, false)).sort());
  });

  it("finds each joint's pivot in the packed manifest", () => {
    expect(new Set(joints.map((node) => node.joint)).size).toBe(joints.length);
    for (const node of joints) expect(jointPivot(manifest, node), node.joint).toHaveLength(2);
  });
});
