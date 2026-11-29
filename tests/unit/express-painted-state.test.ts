import { describe, expect, it } from "vitest";
import type { DioramaSpec, DioramaStop } from "@/components/express/world/stage/planet-anchors";
import type { Frames, TrailPlan } from "@/components/express/world/stage/painted/layout";
import {
  advanceHop,
  advanceIgnition,
  anchorKey,
  ARENA_IGNITE_DELAY,
  clearedKey,
  hopDone,
  hopPose,
  HOP_SECONDS,
  ignitionLight,
  litLanterns,
  padColor,
  planHop,
  planIgnitions,
  signatureOf,
  walkedTo,
  type Hop,
} from "@/components/express/world/stage/painted/state";

const label = { phone: "right", desktop: "left" } as const;
const stop = (state: DioramaStop["state"], kind: DioramaStop["kind"] = "level"): DioramaStop => ({ kind, state, label });
const stops = [stop("done"), stop("done"), stop("next"), stop("todo", "duel"), stop("todo", "boss")];

const spec = (over: Partial<DioramaSpec> = {}) => {
  const layout = { height: 600, points: [{ x: 30, y: 500 }] };
  return { planetId: "hsk-1", regionKey: "hsk-1-r01", phone: layout, desktop: layout, stops, anchor: 2, cleared: false, ...over } as DioramaSpec;
};

describe("painted trail state", () => {
  it("colours pads and remembers by the 3D diorama's keys", () => {
    expect([stop("next"), stop("done"), stop("todo", "duel"), stop("todo")].map(padColor)).toEqual([0xffd27a, 0x6cc497, 0x9b7bc4, 0x8a93ad]);
    expect(padColor(stop("done", "duel"))).toBe(0x6cc497);
    expect(anchorKey("hsk-1-r01")).toBe("express-diorama-anchor:hsk-1-r01");
    expect(clearedKey("hsk-1-r01")).toBe("express-diorama-cleared:hsk-1-r01");
  });

  it("rebuilds only when what it shows changes", () => {
    const first = signatureOf(spec(), false, 412, 600);
    expect(signatureOf(spec(), false, 412, 600)).toBe(first);
    for (const other of [
      signatureOf(spec({ anchor: 3 }), false, 412, 600),
      signatureOf(spec({ cleared: true }), false, 412, 600),
      signatureOf(spec({ stops: [stop("todo"), ...stops.slice(1)] }), false, 412, 600),
      signatureOf(spec(), true, 412, 600),
      signatureOf(spec(), false, 430, 600),
      signatureOf(spec(), false, 412, 700),
    ])
      expect(other).not.toBe(first);
  });

  it("hops only when the next stop has moved on", () => {
    const ask = { previous: 0, anchor: 2, bossIndex: 4, motion: true, carried: null };
    expect(planHop(ask)).toMatchObject({ from: 0, to: 2, t: 0 });
    expect(planHop({ ...ask, motion: false })).toBeNull();
    expect(planHop({ ...ask, previous: null })).toBeNull();
    expect(planHop({ ...ask, previous: Number.NaN })).toBeNull();
    expect(planHop({ ...ask, previous: 2 })).toBeNull();
    expect(planHop({ ...ask, previous: 3 })).toBeNull();
    expect(planHop({ ...ask, anchor: 4 })).toBeNull();
    // A resize keeps the hop already under way.
    expect(planHop({ ...ask, previous: null, carried: { from: 1, to: 2, t: 0.4, delay: 0 } })).toEqual({ from: 1, to: 2, t: 0.4, delay: 0 });
  });

  it("waits, then hops pad to pad with an arc, the walked path following", () => {
    const stands = [{ x: 0, y: 300 }, { x: 100, y: 200 }, { x: 0, y: 100 }];
    let hop: Hop = { from: 0, to: 2, t: 0, delay: 0.2 };
    hop = advanceHop(hop, 0.3);
    expect(hop.t).toBe(0);
    hop = advanceHop(hop, HOP_SECONDS / 2);
    const half = hopPose(hop, stands);
    expect(half).toMatchObject({ x: 50, y: 250, progress: 0.5 });
    expect(half.lift).toBeGreaterThan(40);
    expect(walkedTo(hop, 2, false, 5)).toBeCloseTo(0.5);
    hop = advanceHop(hop, 10);
    expect(hopDone(hop)).toBe(true);
    expect(hopPose(hop, stands)).toMatchObject({ x: 0, y: 100, progress: 1 });
    expect(hopPose(hop, stands).lift).toBeCloseTo(0);
    expect(walkedTo(null, 2, false, 5)).toBe(2);
    expect(walkedTo(null, 4, true, 5)).toBe(4);
  });

  it("lights a stop's lantern as she leaves it, and the arena a moment after arrival", () => {
    const hop: Hop = { from: 0, to: 2, t: 0, delay: 0.1 };
    const [first, second] = planIgnitions(stops, hop, false);
    expect([first.stop, first.leg, second.stop, second.leg]).toEqual([0, 0, 1, 1]);
    expect(advanceIgnition(second, { ...hop, delay: 0, t: 0.5 }, 0.1).progress).toBe(0);
    expect(advanceIgnition(second, { ...hop, delay: 0, t: 1.2 }, 0.1).progress).toBeGreaterThan(0);
    expect(advanceIgnition(first, null, 10).progress).toBe(1);

    const [arena] = planIgnitions(stops, null, true);
    expect(arena.stop).toBeNull();
    const waiting = advanceIgnition(arena, null, ARENA_IGNITE_DELAY / 2);
    expect(waiting.progress).toBe(0);
    expect(advanceIgnition(advanceIgnition(waiting, null, ARENA_IGNITE_DELAY), null, 0.1).progress).toBeGreaterThan(0);
  });

  it("flares only while a lantern catches", () => {
    expect(ignitionLight(0)).toEqual({ on: 0, flare: 0 });
    expect(ignitionLight(0.5).flare).toBeCloseTo(1);
    expect(ignitionLight(1)).toEqual({ on: 1, flare: 0 });
  });

  it("counts every burning lantern, with the ground under it", () => {
    const plan = {
      props: [{ name: "house", x: 10, y: 100, scale: 2, flat: false }],
      gate: null,
      posts: [{ index: 0, name: "post_lit", x: 50, y: 200, scale: 1 }, { index: 2, name: "post_lit", x: 60, y: 300, scale: 1 }],
      boss: { arena: [{ name: "post_lit", x: 70, y: 50, scale: 1 }] },
    } as unknown as TrailPlan;
    const frames: Frames = {
      house: { w: 1, h: 1, ax: 0, ay: 0, lights: [[5, -10]] },
      post_lit: { w: 1, h: 1, ax: 0, ay: 0, lights: [[14, -35]] },
    };
    const house = { x: 20, y: 80, ground: 100 };
    const done = { x: 64, y: 165, ground: 200 };
    expect(litLanterns(plan, stops, false, [], frames)).toEqual([house, done]);
    expect(litLanterns(plan, stops, false, [{ stop: 0, leg: 0, delay: 0, progress: 0.4 }], frames)).toEqual([house]);
    expect(litLanterns(plan, stops, true, [], frames)).toEqual([house, done, { x: 84, y: 15, ground: 50 }]);
    expect(litLanterns(plan, stops, true, [{ stop: null, leg: 0, delay: 0.5, progress: 0 }], frames)).toEqual([house, done]);
  });
});
