/**
 * How Ge-chan's puppet is put together, for both renderers: which part hangs on
 * which joint, where each joint turns, what draws over what, and which pose
 * value moves it. The three.js stage (`stage/ge-chan-puppet.ts`) and the
 * painted trail (`stage/painted/ge-chan.ts`) build from this and from the
 * packed manifest. No renderer here.
 */

/**
 * One moment of the puppet, in the manifest's world units: y up, turns
 * counterclockwise in radians. A renderer with y down negates both.
 */
export type GeChanPose = {
  rootY: number;
  rootScaleX: number;
  rootScaleY: number;
  bodyY: number;
  bodyRot: number;
  headY: number;
  headRot: number;
  armRRot: number;
  armLRot: number;
  sproutLRot: number;
  sproutRRot: number;
  charmRot: number;
  legRRot: number;
  legLRot: number;
};

/** The root stands on the manifest's `feet`; the pose lifts and squashes it whole. */
export const GE_CHAN_ROOT = { lift: "rootY", scaleX: "rootScaleX", scaleY: "rootScaleY" } as const;

export type GeChanJointName = "legR" | "legL" | "body" | "armR" | "armL" | "charm" | "head" | "sproutL" | "sproutR";

export type GeChanJoint = {
  joint: GeChanJointName;
  /** Where it turns, on the reference drawing: a point of the manifest, or a part's own pivot. */
  pivot: "bodyPivot" | "headPivot" | { part: string };
  turn: keyof GeChanPose;
  lift?: keyof GeChanPose;
  /** Drawn in this order, each over the one before. */
  children: readonly GeChanNode[];
};

/**
 * A part or a face decal hangs on the joint that holds it and is placed from
 * that joint's pivot: a part over its `refBbox`, the eyes over `eyeBox`, the
 * mouth over `mouthBox`.
 */
export type GeChanNode = GeChanJoint | { part: string } | { face: "eyes" | "mouth" };

const own = (joint: GeChanJointName, part: string, turn: keyof GeChanPose): GeChanJoint => ({ joint, pivot: { part }, turn, children: [{ part }] });

/** What hangs on the root, back to front. */
export const GE_CHAN_PUPPET: readonly GeChanNode[] = [
  // On the root, so the feet stay planted while the torso breathes.
  own("legR", "leg_r", "legRRot"),
  own("legL", "leg_l", "legLRot"),
  {
    joint: "body",
    pivot: "bodyPivot",
    turn: "bodyRot",
    lift: "bodyY",
    children: [
      // The arms behind the jacket, so the shoulders turn under its seam.
      own("armR", "arm_r_brush", "armRRot"),
      own("armL", "arm_l", "armLRot"),
      { part: "torso_skirt" },
      own("charm", "charm", "charmRot"),
      {
        joint: "head",
        pivot: "headPivot",
        turn: "headRot",
        lift: "headY",
        children: [
          own("sproutL", "sprout_l", "sproutLRot"),
          own("sproutR", "sprout_r", "sproutRRot"),
          { part: "head_base" },
          { face: "eyes" },
          { face: "mouth" },
          // The fringe over the face.
          { part: "bangs_front" },
        ],
      },
    ],
  },
];

type Point = readonly [number, number];
type Pivots = { bodyPivot: Point; headPivot: Point; parts: Readonly<Record<string, { pivot: Point }>> };

/** A joint's pivot on the reference drawing. */
export const jointPivot = (manifest: Pivots, { pivot }: GeChanJoint): Point =>
  typeof pivot === "string" ? manifest[pivot] : manifest.parts[pivot.part].pivot;
