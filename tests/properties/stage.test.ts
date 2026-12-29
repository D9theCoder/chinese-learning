import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { advance, cannonParticles, popParticles, type Particle } from "@/components/writing/confetti-particles";
import { numeral, sealFontSize, sealText } from "@/components/express/world/art/frames/brush-ring/geometry";
import { swingLight } from "@/components/express/world/stage/globes";
import { dioramaFailed, dioramaLoader, setDiorama, type DioramaSpec } from "@/components/express/world/stage/planet-anchors";
import { fireflies } from "@/components/express/world/stage/painted/atmosphere";
import { coverOf } from "@/components/express/world/stage/painted/backdrop";
import { swingWeights } from "@/components/express/world/stage/painted/boss";
import { ribbonPositions, samplePath, walkedPositions } from "@/components/express/world/stage/painted/path";
import {
  advanceHop, advanceIgnition, hopDone, hopPose, HOP_SECONDS, ignitionLight, planHop, planIgnitions, signatureOf, walkedTo, type Hop, type Ignition,
} from "@/components/express/world/stage/painted/state";

const frameRate = fc.integer({ min: 20, max: 360 });
const point = fc.record({ x: fc.integer({ min: 0, max: 1200 }), y: fc.integer({ min: 0, max: 1500 }) });

describe("motion takes as long on every display", () => {
  it("turns a planet's light at the same pace from 20 to 360 frames a second", () => {
    /** Seconds until the light is within 5% of the sun. */
    const settles = (fps: number) => {
      let [ease, left, frames] = [0.05, 1, 0];
      while (left > 0.05 && frames < fps * 10) {
        const swing = swingLight(ease, Math.min(3, 30 / fps));
        left *= 1 - swing.turn;
        ease = swing.ease;
        frames++;
      }
      return frames / fps;
    };
    for (let fps = 20; fps <= 360; fps++) expect(Math.abs(settles(fps) - settles(30))).toBeLessThan(0.08);
  });

  it("moves every loose piece of confetti on every frame, to the same place at any rate", async () => {
    const copy = (pieces: Particle[]) => pieces.map((piece) => ({ ...piece, delay: 0 }));
    const start = [...popParticles(100, 100, 10, ["a", "b", "c"]), ...cannonParticles(800, 600, 12, ["a", "b", "c"])];
    await fc.assert(fc.property(frameRate, (fps) => {
      const [pieces, reference] = [copy(start), copy(start)];
      for (let frame = 0; frame < fps; frame++) {
        const before = pieces.map(({ x, y }) => `${x},${y}`);
        advance(pieces, 1 / fps);
        pieces.forEach(({ x, y }, index) => expect(`${x},${y}`).not.toBe(before[index]));
      }
      for (let frame = 0; frame < 120; frame++) advance(reference, 1 / 120);
      pieces.forEach((piece, index) => {
        expect(piece.life).toBeCloseTo(1, 6);
        expect(Math.hypot(piece.x - reference[index].x, piece.y - reference[index].y)).toBeLessThan(12);
      });
    }), { numRuns: 60 });
  });

  it("lands Ge-chan on her stop after the same time, whatever the frame rate", async () => {
    await fc.assert(fc.property(fc.nat(8), fc.integer({ min: 1, max: 6 }), frameRate, (from, hops, fps) => {
      let hop: Hop = planHop({ previous: from, anchor: from + hops, bossIndex: 99, motion: true, carried: null })!;
      const stands = Array.from({ length: from + hops + 1 }, (_, index) => ({ x: index * 50, y: 900 - index * 70 }));
      expect(hopPose(hop, stands)).toMatchObject({ ...stands[from], lift: 0 });
      const wait = hop.delay;
      let frames = 0;
      while (!hopDone(hop) && frames < 10_000) {
        const reached = walkedTo(hop, from + hops, false, 99);
        hop = advanceHop(hop, 1 / fps);
        expect(walkedTo(hop, from + hops, false, 99)).toBeGreaterThanOrEqual(reached);
        const pose = hopPose(hop, stands);
        expect(pose.lift).toBeGreaterThanOrEqual(-1e-9);
        expect(Number.isFinite(pose.x + pose.y)).toBe(true);
        frames++;
      }
      const end = hopPose(hop, stands);
      expect([end.x, end.y]).toEqual([stands[from + hops].x, stands[from + hops].y]);
      expect(end.lift).toBeCloseTo(0, 9);
      expect(Math.abs(frames / fps - wait - hops * HOP_SECONDS)).toBeLessThan(3 / fps);
    }));
  });
});

describe("the trail's state", () => {
  const maybe = fc.option(fc.oneof(fc.integer({ min: -3, max: 20 }), fc.double()));

  it("hops only forward from a real stop, never with motion off, and once only", async () => {
    await fc.assert(fc.property(maybe, fc.integer({ min: 0, max: 15 }), fc.integer({ min: 0, max: 16 }), fc.boolean(), (previous, anchor, bossIndex, motion) => {
      const hop = planHop({ previous, anchor, bossIndex, motion, carried: null });
      const expected = motion && anchor !== bossIndex && previous !== null && Number.isInteger(previous) && previous >= 0 && previous < anchor;
      expect(Boolean(hop)).toBe(expected);
      // The next visit remembers the stop she reached.
      expect(planHop({ previous: anchor, anchor, bossIndex, motion, carried: null })).toBeNull();
      if (hop) expect(planHop({ previous: null, anchor, bossIndex, motion, carried: hop })).toEqual(hop);
    }));
  });

  it("lights each finished lantern fully, and none of them glows on after", async () => {
    await fc.assert(fc.property(fc.array(fc.constantFrom("done", "next", "todo"), { minLength: 2, maxLength: 9 }), fc.boolean(), frameRate, (states, arena, fps) => {
      const stops = states.map((state) => ({ kind: "level", state, label: { phone: "left", desktop: "left" } }) as never);
      let hop: Hop = { from: 0, to: states.length - 1, t: 0, delay: 0.45 };
      let lights: Ignition[] = planIgnitions(stops, hop, arena);
      expect(lights.length).toBe(states.slice(0, -1).filter((state) => state === "done").length + Number(arena));
      for (let frame = 0; frame < fps * 12; frame++) {
        hop = advanceHop(hop, 1 / fps);
        const next = lights.map((light) => advanceIgnition(light, hop, 1 / fps));
        next.forEach((light, index) => expect(light.progress).toBeGreaterThanOrEqual(lights[index].progress));
        lights = next;
      }
      for (const { progress } of lights) expect(ignitionLight(progress)).toEqual({ on: 1, flare: 0 });
      expect(ignitionLight(0)).toEqual({ on: 0, flare: 0 });
    }), { numRuns: 30 });
  });

  it("rebuilds a scene when something in it changed, and only then", async () => {
    const spec = fc.record({
      planetId: fc.constantFrom("hsk-1", "hsk-2"), regionKey: fc.constantFrom("a", "b"), anchor: fc.nat(3), cleared: fc.boolean(),
      stops: fc.array(fc.record({ kind: fc.constantFrom("level", "boss"), state: fc.constantFrom("done", "todo"), label: fc.record({ phone: fc.constantFrom("left", "right"), desktop: fc.constantFrom("left", "below") }) }), { maxLength: 3 }),
      phone: fc.record({ height: fc.nat(3), points: fc.array(fc.record({ x: fc.nat(3), y: fc.nat(3) }), { maxLength: 3 }) }),
    }).map((value) => ({ ...value, desktop: value.phone }) as unknown as DioramaSpec);
    await fc.assert(fc.property(spec, spec, (a, b) => {
      expect(signatureOf(structuredClone(a), false, 400, 900)).toBe(signatureOf(a, false, 400, 900));
      const seen = (value: DioramaSpec) => JSON.stringify([value.planetId, value.regionKey, value.anchor, value.cleared, value.phone, value.stops.map(({ kind, state, label }) => [kind, state, label.phone])]);
      expect(signatureOf(a, false, 400, 900) === signatureOf(b, false, 400, 900)).toBe(seen(a) === seen(b));
    }), { numRuns: 1000 });
  });

  it("asks for its code once, and draws flat for good once that fails", async () => {
    let run = 0;
    await fc.assert(fc.asyncProperty(fc.boolean(), fc.integer({ min: 1, max: 20 }), async (works, frames) => {
      const planetId = `planet-${run++}`;
      let asked = 0;
      const tick = dioramaLoader(() => (asked++, works ? Promise.resolve() : Promise.reject(new Error("offline"))));
      setDiorama({ planetId, element: {} as HTMLElement } as DioramaSpec);
      for (let frame = 0; frame < frames; frame++) { tick(); await Promise.resolve(); }
      await new Promise((resolve) => setTimeout(resolve));
      expect(asked).toBe(1);
      expect(dioramaFailed(planetId)).toBe(!works);
      setDiorama({ planetId: `${planetId}-next`, element: {} as HTMLElement } as DioramaSpec);
      tick();
      expect([asked, dioramaFailed(`${planetId}-next`)]).toEqual([1, !works]);
    }), { numRuns: 30 });
  });
});

describe("the painted path", () => {
  const points = fc.array(point, { minLength: 2, maxLength: 10 });

  it("goes through every stop, never backwards, with finite edges", async () => {
    await fc.assert(fc.property(points, fc.integer({ min: 1, max: 60 }), (stops, half) => {
      const samples = samplePath(stops);
      stops.forEach((stop, index) => {
        const at = samples.find(({ t }) => t === index)!;
        expect(Math.hypot(at.x - stop.x, at.y - stop.y)).toBeLessThan(1e-6);
      });
      samples.forEach((sample, index) => index && expect(sample.length).toBeGreaterThanOrEqual(samples[index - 1].length));
      expect(ribbonPositions(samples, half).every(Number.isFinite)).toBe(true);
    }));
  });

  it("walks no further than she has, and the whole way at the end", async () => {
    await fc.assert(fc.property(points, fc.double({ min: 0, max: 1, noNaN: true }), (stops, share) => {
      const samples = samplePath(stops);
      const full = new Float32Array(samples.length * 4);
      const reached = share * (stops.length - 1);
      walkedPositions(samples, 20, reached, full);
      expect(full.every(Number.isFinite)).toBe(true);
      // Past the point reached, both edges meet: nothing is drawn.
      samples.forEach(({ t }, index) => {
        if (t > reached) expect([full[index * 4], full[index * 4 + 1]]).toEqual([full[index * 4 + 2], full[index * 4 + 3]]);
      });
    }));
  });
});

describe("painted scenery", () => {
  it("covers any screen without showing past the painting's edge", async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 6000 }), fc.integer({ min: 1, max: 6000 }), (width, height) => {
      const { across, down, centre } = coverOf(width, height);
      expect(across > 0 && across <= 1 && down > 0 && down <= 1).toBe(true);
      expect(centre - down / 2).toBeGreaterThanOrEqual(-1e-9);
      expect(centre + down / 2).toBeLessThanOrEqual(1 + 1e-9);
      expect(across / down).toBeCloseTo(width / height, 6);
    }));
  });

  it("keeps the boss's body still while its arms and tassel swing", async () => {
    const unit = fc.double({ min: 0, max: 1, noNaN: true });
    await fc.assert(fc.property(unit, unit, (u, v) => {
      const { arm, tassel } = swingWeights(u, v);
      expect(arm >= 0 && arm <= 1 && tassel >= 0 && tassel <= 1).toBe(true);
      if (v <= 0.42) expect([arm, tassel]).toEqual([0, 0]);
      expect(swingWeights(1 - u, v).arm).toBeCloseTo(arm, 9);
    }));
  });

  it("gives one trail the same fireflies every time, all inside it", async () => {
    await fc.assert(fc.property(fc.integer({ min: 200, max: 2000 }), fc.integer({ min: 200, max: 3000 }), (width, height) => {
      const flies = fireflies(width, height);
      expect(fireflies(width, height)).toEqual(flies);
      for (const { x, y } of flies) expect(x >= 0 && x <= width && y >= 0 && y <= height).toBe(true);
    }));
  });
});

describe("the brush ring's seal", () => {
  it("writes every HSK level from 1 to 99 in its own Chinese numeral, inside the seal", () => {
    const digit = "零一二三四五六七八九";
    const read = (text: string) => {
      const [tens, units] = text.includes("十") ? text.split("十") : ["", text];
      return (text.includes("十") ? (tens ? digit.indexOf(tens) : 1) * 10 : 0) + (units ? digit.indexOf(units) : 0);
    };
    for (let level = 1; level <= 99; level++) {
      expect(read(numeral(level)!)).toBe(level);
      const text = sealText(level)!;
      expect(text.length * sealFontSize(text.length)).toBeLessThanOrEqual(52);
    }
    for (const level of [0, 100, -1, 1.5, NaN]) expect(sealText(level)).toBeNull();
  });
});
