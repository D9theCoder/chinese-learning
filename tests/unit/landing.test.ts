import { describe, expect, it } from "vitest";
import { buildLanding, desktopConstellation, phoneConstellation, routePath } from "@/lib/express/world/landing";
import { parseWorldNodeId } from "@/components/express/world/world-helpers";
import type { PlanetRegionSummary } from "@/lib/express/types";
import type { WorldNodeRecord } from "@/lib/storage/db.client";

const summary = (order: number, levelCount = 5): PlanetRegionSummary => ({
  id: `hsk-1-r${String(order).padStart(2, "0")}`, planetId: "hsk-1", order, lessonNumber: order, lessonId: `l${order}`, bookId: "b",
  title: `Region ${order} name`, hook: `Hook ${order}`, status: "authored", levelCount, assessmentCount: 1,
  nodes: [], wordCount: 10, grammarCount: 1, lessonTitle: {},
} as unknown as PlanetRegionSummary);
const summaries = [1, 2, 3].map((order) => summary(order));
const level = (region: number, index: number, at = "2026-01-01T00:00:00Z"): WorldNodeRecord => ({
  id: `hsk-1-r0${region}-l${index}`, planetId: "hsk-1", regionId: `hsk-1-r0${region}`, kind: "level", done: true, attempts: 1, updatedAt: at,
});
const boss = (region: number, score: number, at = "2026-01-02T00:00:00Z"): WorldNodeRecord => ({
  id: `hsk-1-r0${region}-boss`, planetId: "hsk-1", regionId: `hsk-1-r0${region}`, kind: "boss", bestScore: score, attempts: 1, updatedAt: at,
});
const build = (rows: WorldNodeRecord[], session: { nodeId: string } | null = null) =>
  buildLanding("hsk-1", summaries, rows, session, parseWorldNodeId);

describe("buildLanding", () => {
  it("starts on the first region for a new learner", () => {
    const landing = build([]);
    expect(landing.regions.map((region) => region.state)).toEqual(["current", "dim", "dim"]);
    expect(landing.litCount).toBe(0);
    expect(landing.total).toBe(3);
    expect(landing.target).toMatchObject({ verb: "start", href: "/express/hsk-1/r01/l1", regionTitle: "Region 1 name", step: { kind: "level", index: 1 } });
  });

  it("continues at the next unfinished level of the touched region", () => {
    const landing = build([level(2, 1), level(2, 2)]);
    expect(landing.current?.order).toBe(2);
    expect(landing.target).toMatchObject({ verb: "continue", href: "/express/hsk-1/r02/l3", step: { kind: "level", index: 3 } });
    expect(landing.current?.progress?.levelsDone).toBe(2);
  });

  it("lights a region only when its boss is at the pass mark, and moves on", () => {
    const landing = build([level(1, 1), boss(1, 74)]);
    expect(landing.regions[0].state).toBe("current");
    const lit = build([level(1, 1), boss(1, 75)]);
    expect(lit.regions.map((region) => region.state)).toEqual(["lit", "current", "dim"]);
    expect(lit.litCount).toBe(1);
    expect(lit.target?.href).toBe("/express/hsk-1/r02/l1");
  });

  it("goes to the boss when every level is done", () => {
    const rows = [1, 2, 3, 4, 5].map((index) => level(1, index));
    expect(build(rows).target).toMatchObject({ href: "/express/hsk-1/r01/boss", step: { kind: "boss" } });
  });

  it("lets a saved session win and keeps its node", () => {
    const landing = build([level(1, 1)], { nodeId: "hsk-1-r03-a1" });
    expect(landing.current?.order).toBe(3);
    expect(landing.target).toMatchObject({ verb: "continue", href: "/express/hsk-1/r03/a1", step: { kind: "assessment", index: 1 } });
  });

  it("ignores a session for a lit region or another planet", () => {
    const rows = [boss(1, 90)];
    expect(build(rows, { nodeId: "hsk-1-r01-l2" }).current?.order).toBe(2);
    expect(build(rows, { nodeId: "hsk-2-r01-l2" }).current?.order).toBe(2);
  });

  it("has no current region or target when every lantern is lit", () => {
    const landing = build([boss(1, 80), boss(2, 80), boss(3, 100)]);
    expect(landing.litCount).toBe(3);
    expect(landing.current).toBeNull();
    expect(landing.target).toBeNull();
  });

  it("falls back to the region for a region without authored levels", () => {
    const landing = buildLanding("hsk-1", [summary(1, 0)], [], null, parseWorldNodeId);
    expect(landing.target).toMatchObject({ href: "/express/hsk-1/r01", step: { kind: "region" } });
  });
});

describe("constellation", () => {
  it("climbs the phone column with region 1 lowest and every star inside the width", () => {
    const { points, height } = phoneConstellation(15);
    expect(points).toHaveLength(15);
    expect(points[0].y).toBeGreaterThan(points[14].y);
    for (const point of points) { expect(point.x).toBeGreaterThan(8); expect(point.x).toBeLessThan(92); }
    expect(points[0].y).toBeLessThan(height);
  });

  it("keeps every desktop star in the area, climbing to the right", () => {
    const points = desktopConstellation(15);
    expect(points[14].x).toBeGreaterThan(points[0].x);
    expect(points[14].y).toBeLessThan(points[0].y);
    for (const point of points) {
      expect(point.x).toBeGreaterThan(4); expect(point.x).toBeLessThan(96);
      expect(point.y).toBeGreaterThan(4); expect(point.y).toBeLessThan(90);
    }
  });

  it("draws a smooth path through the requested stars", () => {
    const points = desktopConstellation(5);
    expect(routePath(points)).toMatch(/^M[\d. -]+( C[\d. -]+){4}$/);
    expect(routePath(points, 1, 2).match(/C/g)).toHaveLength(1);
    expect(routePath(points, 2, 2)).toBe("");
  });
});

describe("constellation spacing", () => {
  it("keeps desktop neighbours at least 5% of the width apart", () => {
    const points = desktopConstellation(15);
    for (let i = 1; i < points.length; i++) expect(points[i].x - points[i - 1].x).toBeGreaterThan(5);
  });

  it("keeps phone neighbours a full step apart vertically", () => {
    const { points } = phoneConstellation(15);
    for (let i = 1; i < points.length; i++) expect(points[i - 1].y - points[i].y).toBeGreaterThanOrEqual(76);
  });
});
