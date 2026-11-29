/**
 * What the painted trail shows for the learner's progress, and how it moves
 * from one resting picture to the next. Pure; the 3D diorama (`diorama.ts`) is
 * the behaviour this follows, down to the keys it remembers by.
 */
import type { DioramaSpec, DioramaStop } from "../planet-anchors";
import { GE_CHAN, type Frames, type Point, type TrailPlan } from "./layout";

export const HOP_SECONDS = 0.6;
const HOP_DELAY = 0.45;
export const IGNITE_SECONDS = 0.7;
/** The boss arena's lanterns light this long after a cleared region fades in. */
export const ARENA_IGNITE_DELAY = 0.8;

export const anchorKey = (regionKey: string) => `express-diorama-anchor:${regionKey}`;
export const clearedKey = (regionKey: string) => `express-diorama-cleared:${regionKey}`;

/** The colour on a pad's top. */
export function padColor(stop: DioramaStop): number {
  if (stop.state === "next") return 0xffd27a;
  if (stop.state === "done") return 0x6cc497;
  return stop.kind === "duel" ? 0x9b7bc4 : 0x8a93ad;
}

/** Everything a built scene depends on; a new `spec` object with the same signature changes nothing. */
export function signatureOf(spec: DioramaSpec, desktop: boolean, width: number, floor: number) {
  const layout = desktop ? spec.desktop : spec.phone;
  const stops = spec.stops.map((stop) => `${stop.kind}:${stop.state}:${desktop ? stop.label.desktop : stop.label.phone}`);
  const points = layout.points.map((point) => `${point.x},${point.y}`);
  return [spec.planetId, spec.regionKey, desktop ? "d" : "p", width, floor, layout.height, spec.anchor, spec.cleared, stops.join(";"), points.join(";")].join("|");
}

/** Ge-chan on her way: `t` runs from 0 to the number of hops; each whole step is one stop further. */
export type Hop = { from: number; to: number; t: number; delay: number };

/**
 * She hops over from where she stood last time, once. A rebuild for a new width
 * or layout carries a hop already under way (`carried`) onto the new pads.
 */
export function planHop(input: { previous: number | null; anchor: number; bossIndex: number; motion: boolean; carried: Hop | null }): Hop | null {
  const { previous, anchor, bossIndex, motion, carried } = input;
  if (!motion || anchor === bossIndex) return null;
  if (carried && carried.to === anchor) return { ...carried };
  if (previous === null || !Number.isInteger(previous) || previous < 0 || previous >= anchor) return null;
  return { from: previous, to: anchor, t: 0, delay: HOP_DELAY };
}

export function advanceHop(hop: Hop, dt: number): Hop {
  if (hop.delay > 0) return { ...hop, delay: hop.delay - dt };
  return { ...hop, t: Math.min(hop.to - hop.from, hop.t + dt / HOP_SECONDS) };
}

export const hopDone = (hop: Hop) => hop.t >= hop.to - hop.from;

export type HopPose = {
  x: number;
  /** The ground point under her. */
  y: number;
  /** How high above it she is. */
  lift: number;
  /** Through the current hop, 0 to 1. */
  progress: number;
};

export function hopPose(hop: Hop, stands: readonly Point[]): HopPose {
  const hops = hop.to - hop.from;
  const leg = Math.max(0, Math.min(hops - 1, Math.floor(hop.t)));
  const progress = hop.t >= hops ? 1 : hop.t - leg;
  const from = stands[hop.from + leg];
  const to = stands[hop.from + leg + 1];
  const ease = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
  return { x: from.x + (to.x - from.x) * ease, y: from.y + (to.y - from.y) * ease, lift: Math.sin(Math.PI * progress) * GE_CHAN.lift, progress };
}

/** How far the walked path reaches, in stop units. */
export function walkedTo(hop: Hop | null, anchor: number, cleared: boolean, count: number) {
  if (hop) return hop.from + hop.t;
  return cleared ? count - 1 : anchor;
}

/** One lantern (a stop's, or all of the arena's) lighting up; `progress` runs 0 to 1. */
export type Ignition = {
  /** The stop whose lantern it is, or null for the arena. */
  stop: number | null;
  /** The hop's leg that takes off from that stop. */
  leg: number;
  delay: number;
  progress: number;
};

/** The stops just done light as she leaves them; a region's first cleared visit lights the arena. */
export function planIgnitions(stops: readonly DioramaStop[], hop: Hop | null, arenaFresh: boolean): Ignition[] {
  const out: Ignition[] = [];
  if (hop) {
    for (let index = hop.from; index < hop.to; index++) {
      if (stops[index]?.state === "done") out.push({ stop: index, leg: index - hop.from, delay: 0, progress: 0 });
    }
  }
  if (arenaFresh) out.push({ stop: null, leg: 0, delay: ARENA_IGNITE_DELAY, progress: 0 });
  return out;
}

export function advanceIgnition(ignition: Ignition, hop: Hop | null, dt: number): Ignition {
  if (ignition.progress >= 1) return ignition;
  if (ignition.stop === null) {
    if (ignition.delay > 0) return { ...ignition, delay: ignition.delay - dt };
  } else if (hop && (hop.delay > 0 || hop.t < ignition.leg)) return ignition;
  return { ...ignition, progress: Math.min(1, ignition.progress + dt / IGNITE_SECONDS) };
}

/** Dark, a flare past full, then lit. `flare` is only the part that fades again. */
export function ignitionLight(progress: number) {
  return { on: 1 - Math.pow(1 - progress, 3), flare: progress >= 1 ? 0 : Math.sin(Math.PI * progress) };
}

export type Lantern = { x: number; y: number; ground: number };

/**
 * Every lantern that burns now: houses and the gate always, a stop's once done,
 * the arena's once cleared. A lantern still catching light is not yet counted.
 */
export function litLanterns(plan: TrailPlan, stops: readonly DioramaStop[], cleared: boolean, ignitions: readonly Ignition[], frames: Frames): Lantern[] {
  const out: Lantern[] = [];
  const add = (name: string, x: number, y: number, scale: number) => {
    for (const [dx, dy] of frames[name]?.lights ?? []) out.push({ x: x + dx * scale, y: y + dy * scale, ground: y });
  };
  const pending = (stop: number | null) => ignitions.some((ignition) => ignition.stop === stop && ignition.progress < 1);
  for (const prop of plan.props) add(prop.name, prop.x, prop.y, prop.scale);
  if (plan.gate) add(plan.gate.name, plan.gate.x, plan.gate.y, plan.gate.scale);
  for (const post of plan.posts) if (stops[post.index]?.state === "done" && !pending(post.index)) add("post_lit", post.x, post.y, post.scale);
  if (cleared && !pending(null)) for (const post of plan.boss?.arena ?? []) add("post_lit", post.x, post.y, post.scale);
  return out;
}
