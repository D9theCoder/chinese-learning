/**
 * Where everything on a painted trail stands, in the trail's own CSS px (x
 * right, y down, a thing's point is where it touches the ground). Pure and free
 * of PixiJS, so it can be tested; `layer.ts` only draws what is planned here.
 */
import type { DioramaStop } from "../planet-anchors";
import { samplePath, SQUASH } from "./path";

export type Point = { x: number; y: number };
export type Box = { x0: number; y0: number; x1: number; y1: number };

/** A sprite sheet frame in CSS px: size, anchor as fractions, lantern lights from the anchor. */
export type Frame = { w: number; h: number; ax: number; ay: number; lights?: readonly (readonly [number, number])[] };
export type Frames = Readonly<Record<string, Frame | undefined>>;

export type Placed = { name: string; x: number; y: number; scale: number };
/** `flat` things lie on the ground (under everything standing). */
export type Prop = Placed & { flat: boolean };
export type Patch = { x: number; y: number; rx: number; ry: number; tone: "deep" | "moss" | "dusk" };

export type BossPlan = {
  index: number;
  /** The middle of the platform's top, where the boss stands. */
  x: number;
  y: number;
  platformScale: number;
  bossScale: number;
  /** The four lantern posts of the arena. */
  arena: Placed[];
};

export type TrailPlan = {
  width: number;
  height: number;
  floor: number;
  /** How far down the ground is dressed: past the floor, so a taller window finds it unchanged. */
  reach: number;
  points: Point[];
  /** Pads under every stop but the boss. */
  pads: (Point & { index: number; scale: number })[];
  /** The lantern post beside each pad. */
  posts: (Placed & { index: number })[];
  boss: BossPlan | null;
  /** Where Ge-chan's feet are on each stop. */
  stands: Point[];
  gate: Placed | null;
  props: Prop[];
  patches: Patch[];
  /** The path's control points; stop `i` is control point `i + lead`. */
  path: Point[];
  lead: number;
};

export type PlanInput = {
  regionKey: string;
  desktop: boolean;
  width: number;
  /** The trail's laid-out height. */
  height: number;
  /** The bottom of what can be seen: the trail's height or the scroller's, whichever is more. */
  floor: number;
  points: readonly Point[];
  stops: readonly DioramaStop[];
  frames: Frames;
};

export const PAD_SCALE = 1.04;
/** Ge-chan's drawn half width and height, and how high a hop lifts her. */
export const GE_CHAN = { half: 34, height: 100, lift: 52 };

/** A seeded random stream (mulberry32 over a string hash): stable per region. */
export function seededRandom(seed: string) {
  let a = 2166136261;
  for (let i = 0; i < seed.length; i++) a = Math.imul(a ^ seed.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The rectangle a sprite covers when it stands at (x, y). */
export function spriteBox(frame: Frame, x: number, y: number, scale: number): Box {
  const w = frame.w * scale;
  const h = frame.h * scale;
  return { x0: x - w * frame.ax, y0: y - h * frame.ay, x1: x + w * (1 - frame.ax), y1: y + h * (1 - frame.ay) };
}

/** 0 at the top of the view (far), 1 at its bottom (near). */
export const depthAt = (y: number, floor: number) => Math.min(1, Math.max(0, y / Math.max(1, floor)));

export const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/* ---- What must stay clear -------------------------------------------------- */

const around = (p: Point, half: number, up: number, down: number): Box => ({ x0: p.x - half, y0: p.y - up, x1: p.x + half, y1: p.y + down });

export const padBox = (p: Point) => around(p, 40, 23, 36);
export const geChanBox = (p: Point) => around(p, GE_CHAN.half, GE_CHAN.height, 6);

/** The HTML plaque beside a stop (`Trail.tsx`), sized generously for longer languages. */
export function plaqueBox(p: Point, side: DioramaStop["label"]["phone"], boss: boolean): Box | null {
  if (side === "none") return null;
  if (boss) {
    const x0 = side === "left" ? p.x - 184 : p.x + 58;
    return side === "below" ? around(p, 66, -68, 150) : { x0, y0: p.y - 64, x1: x0 + 126, y1: p.y + 64 };
  }
  if (side === "below") return { x0: p.x - 70, y0: p.y + 26, x1: p.x + 70, y1: p.y + 68 };
  const x0 = side === "left" ? p.x - 188 : p.x + 44;
  return { x0, y0: p.y - 28, x1: x0 + 144, y1: p.y + 28 };
}

/* ---- Boss arena ------------------------------------------------------------ */

/** The arena's four posts, from the platform's middle. */
const ARENA = [
  [-60, -30],
  [-84, 4],
  [52, -30],
  [62, 32],
] as const;

function planBoss(index: number, point: Point, desktop: boolean): BossPlan {
  const bossScale = desktop ? 1.06 : 1;
  // The boss's link is centred on his body; his feet and platform are below it.
  const x = point.x;
  const y = point.y + (desktop ? 80 : 72);
  return { index, x, y, platformScale: desktop ? 0.86 : 0.76, bossScale, arena: ARENA.map(([dx, dy]) => ({ name: "post_lit", x: x + dx, y: y + dy, scale: 0.9 })) };
}

/* ---- Landmark and path ----------------------------------------------------- */

/**
 * Hand-composed landmarks, per region and layout: the gate's spot from the
 * first stop. Each list is tried in order until one stays clear of the stops.
 */
type Spot = { dx: number; dy: number; scale: number };
type Landmark = { name: string; through: boolean; phone: Spot[]; desktop: Spot[] };
const LANDMARKS: Record<string, Landmark> = {
  // The Hello Gate stands where the road comes into town, below the first stop.
  "hsk-1-r01": {
    name: "gate",
    through: true,
    // Only a strip of ground lies below the first stop: small enough to show whole.
    phone: [
      { dx: -204, dy: 58, scale: 0.56 },
      { dx: -210, dy: 58, scale: 0.5 },
      { dx: -214, dy: 58, scale: 0.44 },
    ],
    desktop: [
      { dx: 292, dy: 146, scale: 1.04 },
      { dx: 318, dy: 92, scale: 0.86 },
      { dx: 336, dy: 56, scale: 0.7 },
      { dx: -300, dy: 60, scale: 0.7 },
    ],
  },
};

/**
 * Every other chapter's own landmark (packed under the same frame name) stands
 * beside the road, not over it: `dx` is measured toward the roomier side.
 */
const CHAPTER_LANDMARK: Landmark = {
  name: "gate",
  through: false,
  phone: [
    { dx: 190, dy: 52, scale: 0.62 },
    { dx: 204, dy: 40, scale: 0.52 },
    { dx: 214, dy: 20, scale: 0.44 },
    { dx: -150, dy: 56, scale: 0.46 },
  ],
  desktop: [
    { dx: 288, dy: 104, scale: 1.02 },
    { dx: 318, dy: 60, scale: 0.84 },
    { dx: -300, dy: 64, scale: 0.82 },
    { dx: 340, dy: 40, scale: 0.66 },
  ],
};

const landmarkFor = (input: PlanInput) => LANDMARKS[input.regionKey] ?? CHAPTER_LANDMARK;

/** Half the road's width, as far as a landmark has to stand off it. */
const ROAD_CLEAR = 18;

/** Whether the straight road between two stops runs under the box. */
function onRoad(box: Box, points: readonly Point[]): boolean {
  return points.slice(1).some((to, index) => {
    const from = points[index]!;
    return Array.from({ length: 17 }, (_, step) => step / 16).some((part) => {
      const x = from.x + (to.x - from.x) * part;
      const y = from.y + (to.y - from.y) * part;
      return x > box.x0 - ROAD_CLEAR && x < box.x1 + ROAD_CLEAR && y > box.y0 && y < box.y1;
    });
  });
}

function planGate(input: PlanInput, keep: readonly Box[]): Placed | null {
  const landmark = landmarkFor(input);
  const first = input.points[0];
  const frame = input.frames[landmark.name];
  if (!first || !frame) return null;
  const toward = landmark.through || first.x < input.width / 2 ? 1 : -1;
  const spots = input.desktop ? landmark.desktop : landmark.phone;
  // Where there is little ground below, the gate climbs to keep its feet in view.
  const placed = (x: number, dy: number, scale: number) => ({ name: landmark.name, x, y: Math.min(first.y + dy, input.floor - 8), scale });
  // The frame's corners are empty: only its middle must stay off the stops.
  const solidOf = (box: Box) => ({ x0: box.x0 + 4, y0: box.y0 + 3, x1: box.x1 - 4, y1: box.y1 });
  const clear = (box: Box) => !keep.some((other) => overlaps(solidOf(box), other));
  // A chapter's landmark is what tells it apart, so it is always shown whole.
  const whole = (box: Box) => landmark.through || (box.x0 >= 0 && box.x1 <= input.width);
  for (const spot of spots) {
    const gate = placed(first.x + toward * spot.dx, spot.dy, spot.scale);
    const box = spriteBox(frame, gate.x, gate.y, gate.scale);
    if (whole(box) && clear(box)) return gate;
  }
  if (landmark.through) return null;
  // No composed spot fits this trail's bends: take the clear one nearest the first
  // choice, shrinking only when nothing fits.
  const wanted = first.x + toward * spots[0]!.dx;
  const columns = Array.from({ length: Math.floor(input.width / 8) + 1 }, (_, i) => i * 8).sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted));
  for (const size of [1, 0.8, 0.65, 0.5]) {
    for (const dy of [...spots.map((spot) => spot.dy), -40, -110]) {
      for (const x of columns) {
        const gate = placed(x, dy, spots[0]!.scale * size);
        const box = spriteBox(frame, gate.x, gate.y, gate.scale);
        if (whole(box) && clear(box) && !onRoad(solidOf(box), input.points)) return gate;
      }
    }
  }
  return null;
}

/** The path: in through the gate (or from below), over every stop, up to the boss's platform. */
function planPath(points: readonly Point[], boss: BossPlan | null, gate: Placed | null, floor: number, through: boolean): { path: Point[]; lead: number } {
  const first = points[0];
  if (!first) return { path: [], lead: 0 };
  // A landmark beside the road: the way comes up from the other side of it.
  const from = gate && !through && gate.x < first.x ? 1 : -1;
  const entry: Point[] = gate && through
    ? [
        { x: gate.x + 40 * gate.scale, y: Math.max(floor, gate.y) + 110 },
        // Through the opening; where the gate's foot is out of sight, the way still shows between its pillars.
        { x: gate.x + 4 * gate.scale, y: Math.min(gate.y - 4 * gate.scale, floor - 10) },
        { x: (gate.x + first.x) / 2, y: first.y + Math.max(14, (gate.y - first.y) * 0.42) },
      ]
    : [
        { x: first.x + from * 70, y: Math.max(floor, first.y) + 130 },
        { x: first.x + from * 34, y: first.y + 76 },
      ];
  const stops = points.map((point, index) =>
    // The way ends at the front of the platform, not under the boss.
    boss && index === boss.index ? { x: boss.x - 4, y: boss.y + 44 * boss.platformScale } : { x: point.x, y: point.y },
  );
  return { path: [...entry, ...stops], lead: entry.length };
}

/** Where a stop's lantern post may stand, from the pad, on the side away from its plaque. */
const POST_SPOTS = [
  [56, 5],
  [60, -20],
  [74, 8],
  [52, 22],
] as const;

/** The post beside a pad: the first spot whose foot is off the path and off the plaques. */
function planPost(point: Point, right: boolean, keep: readonly Box[], samples: readonly Point[]): Placed {
  const spots = POST_SPOTS.map(([dx, dy]) => ({ x: point.x + (right ? dx : -dx - 5), y: point.y + dy }));
  const clear = spots.find(
    (spot) =>
      !samples.some((p) => Math.hypot(p.x - spot.x, (p.y - spot.y) / SQUASH) < 30) &&
      !keep.some((box) => overlaps({ x0: spot.x - 6, y0: spot.y - 58, x1: spot.x + 18, y1: spot.y }, box)),
  );
  return { name: "post_lit", ...(clear ?? spots[0]), scale: 0.92 };
}

/* ---- Scenery --------------------------------------------------------------- */

type Kind = {
  name: string;
  /** Footprint radius on the ground. */
  radius: number;
  /** How far from the path its foot keeps. */
  clear: number;
  scale: readonly [number, number];
  /** The share of the frame's width that is empty air at each side. */
  air?: number;
  flat?: boolean;
};

/**
 * Every scenery frame the sheet may hold; a name it lacks is skipped. Painted
 * light comes from the upper left, so nothing is ever mirrored.
 */
const HOUSES: Kind[] = [
  { name: "house", radius: 52, clear: 84, scale: [0.9, 1.04], air: 0.05 },
  { name: "house2", radius: 52, clear: 84, scale: [0.9, 1.04], air: 0.05 },
  { name: "stall", radius: 36, clear: 70, scale: [0.9, 1.05], air: 0.06 },
];
const TREES: Kind[] = [
  { name: "willow", radius: 34, clear: 66, scale: [0.72, 1.16], air: 0.13 },
  { name: "bamboo", radius: 22, clear: 60, scale: [0.82, 1.14], air: 0.14 },
];
const SMALL: Kind[] = [
  { name: "bush", radius: 16, clear: 44, scale: [0.8, 1.15], air: 0.08 },
  { name: "rock", radius: 14, clear: 42, scale: [0.75, 1.1], air: 0.06 },
  { name: "barrels", radius: 18, clear: 54, scale: [0.9, 1.05] },
  { name: "fence", radius: 28, clear: 52, scale: [0.95, 1.05] },
  { name: "stone_lantern", radius: 12, clear: 48, scale: [0.9, 1.05] },
];
const FLAT: Kind[] = [
  { name: "pond", radius: 70, clear: 84, scale: [0.9, 1.1], flat: true },
  { name: "tuft", radius: 10, clear: 30, scale: [0.8, 1.2], flat: true },
  { name: "flowers", radius: 12, clear: 30, scale: [0.8, 1.15], flat: true },
  { name: "pebbles", radius: 10, clear: 28, scale: [0.8, 1.2], flat: true },
];

type Standing = { x: number; y: number; r: number };

function planScenery(input: PlanInput, reach: number, keep: readonly Box[], path: readonly Point[], seeds: Standing[]): Prop[] {
  const { width, desktop, frames } = input;
  const random = seededRandom(`${input.regionKey}:${desktop ? "d" : "p"}`);
  const samples = samplePath(path, 12);
  const placed: Standing[] = [...seeds];
  const props: Prop[] = [];
  const shrink = desktop ? 1 : 0.82;
  const between = (from: number, to: number) => from + random() * (to - from);

  const tryPlace = (kind: Kind, x: number, y: number): boolean => {
    const frame = frames[kind.name];
    if (!frame) return false;
    const scale = between(...kind.scale) * shrink * (0.86 + 0.2 * depthAt(y, reach));
    const radius = kind.radius * scale;
    const box = spriteBox(frame, x, y, scale);
    const air = (box.x1 - box.x0) * (kind.air ?? 0);
    const solid = { x0: box.x0 + air, y0: box.y0 + 3, x1: box.x1 - air, y1: box.y1 - 2 };
    // The top of the trail is as far as the view goes: nothing standing is cut off there.
    if (!kind.flat && box.y0 < 8) return false;
    // Hanging off a side is welcome; mostly out of sight is wasted.
    const seen = Math.min(width, solid.x1) - Math.max(0, solid.x0);
    if (seen < (solid.x1 - solid.x0) * 0.34) return false;
    if (keep.some((other) => overlaps(solid, other))) return false;
    const clear = kind.clear * shrink;
    if (samples.some((p) => Math.hypot(p.x - x, (p.y - y) / SQUASH) < clear)) return false;
    // Nothing it raises may hang over the path either.
    if (!kind.flat && samples.some((p) => p.x > solid.x0 - 18 && p.x < solid.x1 + 18 && p.y > solid.y0 - 8 && p.y < solid.y1 + 14)) return false;
    if (placed.some((other) => Math.hypot(other.x - x, (other.y - y) / SQUASH) < other.r + radius)) return false;
    placed.push({ x, y, r: radius });
    props.push({ name: kind.name, x, y, scale, flat: Boolean(kind.flat) });
    return true;
  };

  /** Jittered grid cells over the whole ground, in a seeded order. */
  const cells = (stepX: number, stepY: number): Point[] => {
    const out: Point[] = [];
    for (let gy = -10; gy < reach; gy += stepY) {
      for (let gx = -70; gx < width + 90; gx += stepX) out.push({ x: gx + between(-0.4, 0.4) * stepX, y: gy + between(-0.4, 0.4) * stepY });
    }
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  const fill = (kinds: Kind[], stepX: number, stepY: number, limit: number, after?: (at: Point) => void) => {
    const here = kinds.filter((kind) => frames[kind.name]);
    if (!here.length) return;
    let count = 0;
    for (const cell of cells(stepX, stepY)) {
      if (count >= limit) break;
      if (!tryPlace(here[Math.floor(random() * here.length)], cell.x, cell.y)) continue;
      count++;
      after?.(cell);
    }
  };

  /** A tree behind a house and small things at its door, so homes read as lived in. */
  const garden = (at: Point) => {
    const tree = TREES.filter((kind) => frames[kind.name]);
    const side = random() < 0.5 ? -1 : 1;
    if (tree.length) {
      const pick = tree[Math.floor(random() * tree.length)];
      if (!tryPlace(pick, at.x + side * between(76, 100) * shrink, at.y - between(8, 36))) tryPlace(pick, at.x - side * between(76, 100) * shrink, at.y - between(8, 36));
    }
    const small = SMALL.filter((kind) => frames[kind.name]);
    for (let i = 0; i < 3 && small.length; i++) tryPlace(small[Math.floor(random() * small.length)], at.x + between(-90, 90) * shrink, at.y + between(6, 34));
  };

  // Caps grow with the ground dressed, so it is as dense on any trail.
  const area = Math.max(1, (width * reach) / (desktop ? 720_000 : 270_000));
  fill(HOUSES, desktop ? 118 : 58, desktop ? 96 : 62, Math.round((desktop ? 8 : 5) * area), garden);
  fill(TREES, desktop ? 84 : 52, desktop ? 72 : 56, Math.round((desktop ? 9 : 7) * area));
  fill(SMALL, 56, 48, Math.round((desktop ? 28 : 12) * area));
  fill(FLAT, 60, 52, Math.round((desktop ? 44 : 22) * area));
  return props;
}

/** Soft blotches of darker and mossier ground, so the tile does not repeat to the eye. */
function planPatches(input: PlanInput, reach: number): Patch[] {
  const random = seededRandom(`${input.regionKey}:ground`);
  const tones: Patch["tone"][] = ["deep", "moss", "dusk"];
  const out: Patch[] = [];
  for (let y = -80; y < reach + 100; y += 170) {
    for (let x = -60; x < input.width + 160; x += 230) {
      const rx = 80 + random() * 110;
      out.push({ x: x + (random() - 0.5) * 150, y: y + (random() - 0.5) * 120, rx, ry: rx * (0.45 + random() * 0.2), tone: tones[Math.floor(random() * tones.length)] });
    }
  }
  return out;
}

/* ---- The plan -------------------------------------------------------------- */

export function planTrail(input: PlanInput): TrailPlan {
  const { desktop, frames, stops } = input;
  const points = input.points.map((point) => ({ x: point.x, y: point.y }));
  const bossIndex = stops.findIndex((stop) => stop.kind === "boss");
  const boss = bossIndex >= 0 && points[bossIndex] ? planBoss(bossIndex, points[bossIndex], desktop) : null;
  const sideOf = (stop: DioramaStop) => (desktop ? stop.label.desktop : stop.label.phone);

  const pads: TrailPlan["pads"] = [];
  points.forEach((point, index) => {
    if (stops[index] && stops[index].kind !== "boss") pads.push({ index, x: point.x, y: point.y, scale: PAD_SCALE });
  });

  // On the boss's stop she waits at his side, at the front of the platform; on the
  // wide screen lower, under the plaque that sits to his left.
  const beside = boss && { x: boss.x - (desktop ? 70 : 72), y: boss.y + (desktop ? 62 : 32) };
  const stands = points.map((point, index) => (beside && boss && index === boss.index ? beside : point));

  // Everything the scenery must never cover.
  const keep: Box[] = [];
  points.forEach((point, index) => {
    const stop = stops[index];
    const isBoss = stop?.kind === "boss";
    if (!isBoss) keep.push(padBox(point), geChanBox(point));
    const plaque = stop ? plaqueBox(point, sideOf(stop), isBoss) : null;
    if (plaque) keep.push(plaque);
    // Mid-hop she rises over the gap between two stops.
    const next = points[index + 1];
    if (next && stops[index + 1]?.kind !== "boss") keep.push(geChanBox({ x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 - GE_CHAN.lift }));
  });
  if (boss) {
    const platform = frames.platform;
    if (platform) keep.push(spriteBox(platform, boss.x, boss.y, boss.platformScale));
    keep.push({ x0: boss.x - 70, y0: boss.y - 180, x1: boss.x + 70, y1: boss.y + 8 }, geChanBox(stands[boss.index]));
  }
  // The landmark is composed by hand and keeps one spot whatever the progress, so it
  // answers to the stops and not to the plaques, which move as levels are done (and lie over the canvas anyway).
  const solid = points.flatMap((point, index) => (stops[index]?.kind === "boss" ? [] : [padBox(point), geChanBox(point)]));
  const gate = planGate(input, solid);
  const { path, lead } = planPath(points, boss, gate, input.floor, landmarkFor(input).through);
  const samples = samplePath(path, 12);
  // Opposite the plaque; the lamp hangs to the post's right.
  const posts: TrailPlan["posts"] = pads.map(({ index }) => ({ index, ...planPost(points[index], sideOf(stops[index]) === "left", keep, samples) }));

  // Posts and arena lamps are things scenery stands clear of; so is the gate.
  const post = frames.post_lit;
  const seeds: Standing[] = [];
  for (const item of [...posts, ...(boss?.arena ?? [])]) {
    seeds.push({ x: item.x, y: item.y, r: 12 });
    if (post) keep.push(spriteBox(post, item.x, item.y, item.scale));
  }
  const gateFrame = gate && frames[gate.name];
  if (gate && gateFrame) {
    keep.push(spriteBox(gateFrame, gate.x, gate.y, gate.scale));
    seeds.push({ x: gate.x, y: gate.y, r: gateFrame.w * gate.scale * 0.4 });
  }

  // Seeded over a fixed depth below the trail, whatever the window shows of it.
  const reach = Math.max(input.height + 360, input.floor);

  return {
    reach,
    width: input.width,
    height: input.height,
    floor: input.floor,
    points,
    pads,
    posts,
    boss,
    stands,
    gate,
    props: planScenery(input, reach, keep, path, seeds),
    patches: planPatches(input, reach),
    path,
    lead,
  };
}
