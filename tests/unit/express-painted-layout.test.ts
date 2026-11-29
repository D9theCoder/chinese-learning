import { describe, expect, it } from "vitest";
import type { DioramaStop } from "@/components/express/world/stage/planet-anchors";
import {
  geChanBox,
  overlaps,
  padBox,
  planTrail,
  plaqueBox,
  spriteBox,
  type Box,
  type Frames,
  type PlanInput,
} from "@/components/express/world/stage/painted/layout";
import { ribbonPositions, samplePath, SQUASH, walkedPositions } from "@/components/express/world/stage/painted/path";
import type { WorldNodeRecord } from "@/lib/storage/db.client";
import { regionProgress } from "@/lib/express/world/progress";
import { previewProgress } from "@/lib/express/world/preview";
import { buildTrail, type Trail } from "@/lib/express/world/trail";

const frame = (w: number, h: number, ax = 0.5, ay = 0.96, lights?: [number, number][]) => ({ w, h, ax, ay, lights });
/** The sheet's frames in CSS px, and the ones still to be painted. */
const FRAMES: Frames = {
  pad: frame(76, 56, 0.5, 0.38),
  platform: frame(184, 136, 0.5, 0.38),
  post_lit: frame(28, 68, 0.24, 0.97, [[14, -35]]),
  post_unlit: frame(28, 68, 0.24, 0.97),
  house: frame(150, 145, 0.5, 0.8, [[-67, -39]]),
  willow: frame(128, 136, 0.49, 0.96),
  gate: frame(230, 238, 0.54, 0.9, [[-82, -140]]),
  house2: frame(130, 120),
  stall: frame(90, 90),
  bamboo: frame(70, 130),
  bush: frame(50, 36),
  rock: frame(44, 32),
  tuft: frame(24, 18),
  flowers: frame(30, 20),
  pond: frame(180, 100, 0.5, 0.5),
};

const SIZES = { phone: [412, 360], desktop: [1225, 835] } as const;

function trail(levels: number, done = 0): Trail {
  const rows: [string, WorldNodeRecord][] = Array.from({ length: done }, (_, i) => {
    const id = `hsk-1-r01-l${i + 1}`;
    return [id, { id, planetId: "hsk-1", regionId: "hsk-1-r01", kind: "level", done: true, stars: 3, attempts: 1, updatedAt: "" }];
  });
  return buildTrail({
    planetId: "hsk-1",
    order: 1,
    progress: regionProgress("hsk-1-r01", levels, new Map(rows)),
    levelTitles: new Map(),
    session: null,
    t: (key) => key,
  });
}

/** What `Trail.tsx` hands the stage for these stops. */
const stopsOf = (model: Trail): DioramaStop[] =>
  model.stops.map((stop) => ({
    kind: stop.kind,
    state: stop.next ? "next" : stop.state === "defeated" ? "defeated" : stop.state === "done" || stop.state === "scored" ? "done" : "todo",
    label: stop.label,
  }));

function input(regionKey: string, desktop: boolean, width: number, levels = 5, floor?: number, frames = FRAMES): PlanInput {
  const model = trail(levels, 2);
  const layout = desktop ? model.desktop : model.phone;
  return {
    regionKey,
    desktop,
    width,
    height: layout.height,
    floor: floor ?? (desktop ? Math.max(layout.height, 743) : layout.height),
    points: layout.points.map((point) => ({ x: (point.x / 100) * width, y: point.y })),
    stops: stopsOf(model),
    frames,
  };
}

/** A prop's box without the empty air at its sides (never more than 15%). */
function middle(box: Box): Box {
  const air = (box.x1 - box.x0) * 0.15;
  return { x0: box.x0 + air, y0: box.y0 + 4, x1: box.x1 - air, y1: box.y1 - 3 };
}

function keepOut({ points, stops, desktop }: PlanInput): Box[] {
  return points.flatMap((point, index) => {
    const stop = stops[index];
    const boss = stop.kind === "boss";
    const plaque = plaqueBox(point, desktop ? stop.label.desktop : stop.label.phone, boss);
    const body = boss ? [] : [padBox(point), geChanBox(point)];
    return plaque ? [...body, plaque] : body;
  });
}

const cases = (["phone", "desktop"] as const).flatMap((layout) =>
  SIZES[layout].flatMap((width) =>
    [4, 5, 7].flatMap((levels) => ["hsk-1-r01", "hsk-1-r04", "hsk-1-r11"].map((region) => ({ layout, width, levels, region }))),
  ),
);

describe("painted trail layout", () => {
  it.each(cases)("keeps scenery off the stops: $region, $layout $width px, $levels levels", ({ layout, width, levels, region }) => {
    const asked = input(region, layout === "desktop", width, levels);
    const plan = planTrail(asked);
    const keep = keepOut(asked);
    expect(plan.props.length).toBeGreaterThan(6);
    for (const prop of plan.props) {
      const box = middle(spriteBox(FRAMES[prop.name]!, prop.x, prop.y, prop.scale));
      expect(keep.filter((other) => overlaps(box, other))).toEqual([]);
      // Nor does anything stand on the path.
      for (const sample of samplePath(plan.path)) expect(Math.hypot(sample.x - prop.x, (sample.y - prop.y) / SQUASH)).toBeGreaterThan(12);
    }
    if (plan.gate) {
      const box = middle(spriteBox(FRAMES.gate!, plan.gate.x, plan.gate.y, plan.gate.scale));
      const stops = asked.points.filter((_, i) => asked.stops[i].kind !== "boss").flatMap((point) => [padBox(point), geChanBox(point)]);
      expect(stops.filter((other) => overlaps(box, other))).toEqual([]);
    }
    for (const post of plan.posts) {
      for (const pad of plan.pads) expect(Math.abs(post.x - pad.x) > 34 || Math.abs(post.y - pad.y) > 20).toBe(true);
    }
  });

  it("puts a pad and a post under every stop but the boss, whose platform sits under his body", () => {
    const asked = input("hsk-1-r01", false, 412);
    const plan = planTrail(asked);
    const bossIndex = asked.stops.findIndex((stop) => stop.kind === "boss");
    expect(plan.pads.map((pad) => pad.index)).toEqual(plan.posts.map((post) => post.index));
    expect(plan.pads).toHaveLength(asked.stops.length - 1);
    expect(plan.boss?.index).toBe(bossIndex);
    expect(plan.boss!.y).toBeGreaterThan(asked.points[bossIndex].y + 40);
    expect(plan.boss!.arena).toHaveLength(4);
    // Ge-chan stands beside him, not inside him.
    expect(plan.stands[bossIndex].x).toBeLessThan(plan.boss!.x - 40);
    expect(plan.stands[0]).toEqual(asked.points[0]);
  });

  it("gives The Hello Gate its gate on both layouts, with the way in through it", () => {
    for (const [desktop, width] of [[false, 412], [true, 1225]] as const) {
      const asked = input("hsk-1-r01", desktop, width);
      const plan = planTrail(asked);
      expect(plan.gate?.name).toBe("gate");
      // Below the first stop, so it reads as the way into the town.
      expect(plan.gate!.y).toBeGreaterThan(asked.points[0].y);
      expect(plan.lead).toBeGreaterThan(1);
      expect(Math.abs(plan.path[1].x - plan.gate!.x)).toBeLessThan(12);
      expect(plan.path[plan.lead]).toEqual(asked.points[0]);
    }
  });

  it("stands every other chapter's landmark beside the road, not over it", () => {
    for (const [desktop, width] of [[false, 412], [true, 1225]] as const) {
      const asked = input("hsk-1-r02", desktop, width);
      const plan = planTrail(asked);
      expect(plan.gate?.name).toBe("gate");
      // The way comes in from the other side and never passes under the landmark's middle.
      const half = (FRAMES.gate!.w * plan.gate!.scale) / 2;
      for (const point of plan.path) expect(Math.abs(point.x - plan.gate!.x) > half * 0.6 || Math.abs(point.y - plan.gate!.y) > 40).toBe(true);
      expect(plan.path[plan.lead]).toEqual(asked.points[0]);
    }
  });

  it("leaves the gate where it is as levels are done", () => {
    for (const [desktop, width] of [[false, 412], [true, 1225]] as const) {
      const asked = input("hsk-1-r01", desktop, width);
      const fresh = trail(5, 0);
      const layout = desktop ? fresh.desktop : fresh.phone;
      const points = layout.points.map((point) => ({ x: (point.x / 100) * width, y: point.y }));
      expect(planTrail({ ...asked, points, stops: stopsOf(fresh) }).gate).toEqual(planTrail(asked).gate);
    }
  });

  it("keeps the gate in view on a short desktop window", () => {
    const plan = planTrail(input("hsk-1-r01", true, 1225, 5, 563));
    expect(plan.gate).not.toBeNull();
    expect(plan.gate!.y).toBeLessThanOrEqual(563);
  });

  it("is stable for a region and differs between regions", () => {
    const first = planTrail(input("hsk-1-r01", true, 1225));
    expect(planTrail(input("hsk-1-r01", true, 1225))).toEqual(first);
    expect(planTrail(input("hsk-1-r02", true, 1225)).props).not.toEqual(first.props);
  });

  it("leaves the scenery alone when only the window's height changes", () => {
    const first = planTrail(input("hsk-1-r01", true, 1225, 5, 743));
    const taller = planTrail(input("hsk-1-r01", true, 1225, 5, 860));
    expect(taller.props).toEqual(first.props);
    expect(taller.gate).toEqual(first.gate);
  });

  it("places only what the sheet holds, with flat things marked", () => {
    const few = { pad: FRAMES.pad, platform: FRAMES.platform, post_lit: FRAMES.post_lit, house: FRAMES.house };
    const plan = planTrail(input("hsk-1-r01", true, 1225, 5, undefined, few));
    expect(new Set(plan.props.map((prop) => prop.name))).toEqual(new Set(["house"]));
    expect(plan.gate).toBeNull();
    const all = planTrail(input("hsk-1-r01", true, 1225));
    expect(all.props.filter((prop) => prop.flat).every((prop) => ["tuft", "flowers", "pebbles", "pond"].includes(prop.name))).toBe(true);
    expect(all.props.some((prop) => prop.name === "willow")).toBe(true);
  });
});

describe("painted path", () => {
  const points = [{ x: 0, y: 200 }, { x: 100, y: 150 }, { x: 20, y: 90 }];

  it("runs smoothly through every control point", () => {
    const samples = samplePath(points, 10);
    expect(samples).toHaveLength(21);
    points.forEach((point, i) => {
      expect(samples[i * 10].x).toBeCloseTo(point.x);
      expect(samples[i * 10].y).toBeCloseTo(point.y);
      expect(samples[i * 10].t).toBe(i);
    });
    expect(samples.at(-1)!.length).toBeGreaterThan(200);
  });

  it("walks only as far as asked, rounding off and folding the rest onto the end", () => {
    const samples = samplePath(points, 10);
    const full = ribbonPositions(samples, 20);
    const walked = walkedPositions(samples, 20, 1, new Float32Array(full.length));
    // The way well behind the head is the full ribbon.
    expect(walked.slice(0, 5 * 4)).toEqual(full.slice(0, 5 * 4));
    // The head closes to a point at the stop reached, and nothing is drawn beyond it.
    for (const pair of [walked.slice(10 * 4, 11 * 4), walked.slice(-4)]) {
      expect(pair[0]).toBeCloseTo(points[1].x);
      expect(pair[2]).toBeCloseTo(points[1].x);
      expect(pair[1]).toBeCloseTo(points[1].y);
      expect(pair[3]).toBeCloseTo(points[1].y);
    }
  });
});

describe("a chapter's own landmark", () => {
  // As pack_chapters.py sizes it. A preview trail has one shadow duel, a lesson
  // chapter two, so their first bends turn opposite ways.
  const frames: Frames = { ...FRAMES, gate: frame(200, 215, 0.5, 0.9) };
  const shapes = {
    lessons: () => regionProgress("hsk-1-r04", 6, new Map()),
    preview: () => previewProgress("hsk-2", 4),
  };
  const sizes = { phone: [360, 412], desktop: [1095, 1225] } as const;
  const asked = (["phone", "desktop"] as const).flatMap((layout) =>
    sizes[layout].flatMap((width) => (["lessons", "preview"] as const).map((shape) => ({ layout, width, shape }))),
  );

  it.each(asked)("stands whole on the stage, clear of the stops: $shape, $layout $width px", ({ layout, width, shape }) => {
    const model = buildTrail({ planetId: "hsk-2", order: 4, progress: shapes[shape](), levelTitles: new Map(), session: null, t: (key) => key });
    const desktop = layout === "desktop";
    const route = desktop ? model.desktop : model.phone;
    const plan: PlanInput = {
      regionKey: "hsk-2-r04",
      desktop,
      width,
      height: route.height,
      floor: desktop ? Math.max(route.height, 743) : route.height,
      points: route.points.map((point) => ({ x: (point.x / 100) * width, y: point.y })),
      stops: stopsOf(model),
      frames,
    };
    const { gate, path } = planTrail(plan);
    expect(gate).not.toBeNull();
    const box = spriteBox(frames.gate!, gate!.x, gate!.y, gate!.scale);
    expect(box.x0).toBeGreaterThanOrEqual(0);
    expect(box.x1).toBeLessThanOrEqual(width);
    const solid = { x0: box.x0 + 4, y0: box.y0 + 3, x1: box.x1 - 4, y1: box.y1 };
    expect(keepOut(plan).filter((other) => overlaps(solid, other))).toEqual([]);
    // Nor does the road, from the way in below the first stop, run under its body.
    const body = middle(box);
    const under = samplePath(path).filter((at) => at.x > body.x0 && at.x < body.x1 && at.y > body.y0 && at.y < body.y1);
    expect(under).toEqual([]);
  });
});
