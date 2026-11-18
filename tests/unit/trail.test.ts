import { describe, expect, it } from "vitest";
import { buildLanding } from "@/lib/express/world/landing";
import { indexNodes, regionProgress } from "@/lib/express/world/progress";
import { buildTrail, desktopTrail, pendingStep, phoneTrail, trailPath, type Translate } from "@/lib/express/world/trail";
import { parseWorldNodeId } from "@/components/express/world/world-helpers";
import type { PlanetRegionSummary } from "@/lib/express/types";
import type { WorldNodeRecord } from "@/lib/storage/db.client";

const REGION = "hsk-1-r01";
const t: Translate = (key, params) => key.replace(/\{(\w+)\}/g, (_, name) => String(params?.[name] ?? ""));
const row = (id: string, extra: Partial<WorldNodeRecord>): WorldNodeRecord =>
  ({ id: `${REGION}-${id}`, planetId: "hsk-1", regionId: REGION, kind: "level", attempts: 1, updatedAt: "2026-01-01T00:00:00Z", ...extra }) as WorldNodeRecord;
const done = (index: number) => row(`l${index}`, { done: true });
const duel = (index: number, score: number) => row(`a${index}`, { kind: "assessment", bestScore: score });
const boss = (score: number) => row("boss", { kind: "boss", bestScore: score });
const titles = new Map([[1, "Say hello"], [2, "Polite greetings"]]);
const trailFor = (levels: number, rows: WorldNodeRecord[], session = null as Parameters<typeof buildTrail>[0]["session"]) =>
  buildTrail({ planetId: "hsk-1", order: 1, progress: regionProgress(REGION, levels, indexNodes(rows)), levelTitles: titles, session, t });

describe("buildTrail", () => {
  it("lists the levels, the shadow duels and the boss in order, with the first level next for a new learner", () => {
    const trail = trailFor(5, []);
    expect(trail.stops.map((stop) => stop.href)).toEqual([
      "/express/hsk-1/r01/l1", "/express/hsk-1/r01/l2", "/express/hsk-1/r01/l3", "/express/hsk-1/r01/a1",
      "/express/hsk-1/r01/l4", "/express/hsk-1/r01/l5", "/express/hsk-1/r01/boss",
    ]);
    expect(trail.nextKey).toBe(`${REGION}-l1`);
    expect(trail.stops.filter((stop) => stop.next)).toHaveLength(1);
    expect(trail.stops[0]).toMatchObject({ title: "Say hello", state: "next", note: null, name: "Level 1, Say hello, next" });
    expect(trail.stops[2]).toMatchObject({ title: "Level 3", state: "todo", note: null, name: "Level 3, Level 3, not started" });
    expect(trail.summary).toBe("0 of 5 levels done. Boss not beaten.");
  });

  it("marks done levels and moves the next stop to the first level not done", () => {
    const trail = trailFor(5, [done(1), done(2)]);
    expect(trail.stops[0]).toMatchObject({ state: "done", note: null, stars: 1, name: "Level 1, Say hello, done, 1 star", next: false });
    expect(trail.stops[2]).toMatchObject({ state: "next", next: true, label: { phone: "below", desktop: "below" } });
    expect(trail.summary).toBe("2 of 5 levels done. Boss not beaten.");
  });

  it("shows the best stars on done levels and none on others", () => {
    const rows = [row("l1", { done: true, stars: 3 }), row("l2", { done: true, stars: 2 })];
    const trail = trailFor(5, rows);
    expect(trail.stops[0]).toMatchObject({ stars: 3, name: "Level 1, Say hello, done, 3 stars" });
    expect(trail.stops[1]).toMatchObject({ stars: 2, name: "Level 2, Polite greetings, done, 2 stars" });
    expect(trail.stops[2]).toMatchObject({ state: "next", stars: 0 });
    expect(trail.stops[4]).toMatchObject({ stars: 0, state: "todo" });
  });

  it("makes the boss next once every level is done, and keeps it unready until a shadow duel reaches the pass mark", () => {
    const rows = [1, 2, 3, 4, 5].map(done);
    const fresh = trailFor(5, rows);
    expect(fresh.nextKey).toBe(`${REGION}-boss`);
    const bossStop = fresh.stops.at(-1)!;
    expect(bossStop).toMatchObject({ kind: "boss", state: "not-ready", next: true });
    expect(bossStop.note).toBe("Not ready yet. Win a shadow duel at 75% to get ready.");

    const tried = trailFor(5, [...rows, duel(1, 74)]);
    expect(tried.stops.at(-1)?.state).toBe("not-ready");
    expect(tried.stops.find((stop) => stop.kind === "duel")).toMatchObject({ state: "scored", note: "Best 74%", name: "Shadow duel 1, best 74%" });

    const ready = trailFor(5, [...rows, duel(1, 83)]);
    expect(ready.bossReady).toBe(true);
    expect(ready.duelBest).toBe(83);
    expect(ready.stops.at(-1)).toMatchObject({ state: "ready", note: "Ready. Your shadow duel scored 83%." });
  });

  it("names the boss from its story and flags a boss that was tried and not beaten", () => {
    const named = buildTrail({ planetId: "hsk-1", order: 1, progress: regionProgress(REGION, 5, indexNodes([boss(50)])), levelTitles: titles, session: null, bossName: "The Gate Lantern", t });
    expect(named.stops.at(-1)).toMatchObject({ title: "The Gate Lantern", name: "The Gate Lantern, not ready yet" });
    expect(named.bossLost).toBe(true);
    expect(trailFor(5, []).bossLost).toBe(false);
    expect(trailFor(5, [boss(80)]).bossLost).toBe(false);
  });

  it("never gates the boss: it links even when nothing else is done", () => {
    expect(trailFor(5, []).stops.at(-1)?.href).toBe("/express/hsk-1/r01/boss");
  });

  it("has no next stop once the boss is beaten, and says so", () => {
    const trail = trailFor(5, [done(1), boss(80)]);
    expect(trail.cleared).toBe(true);
    expect(trail.nextKey).toBeNull();
    expect(trail.stops.at(-1)).toMatchObject({ state: "defeated", note: "Beaten. Best 80%.", name: "Boss, beaten" });
    expect(trail.summary).toBe("1 of 5 levels done. Boss beaten.");
  });

  it("reports a failed boss try with its best score", () => {
    const trail = trailFor(5, [boss(60)]);
    expect(trail.cleared).toBe(false);
    expect(trail.stops.at(-1)?.note).toBe("Not beaten yet. Best 60%.");
  });

  it("makes the saved session's stop next when it points into this region", () => {
    const trail = trailFor(5, [done(1)], { kind: "assessment", planetId: "hsk-1", order: 1, index: 1 });
    expect(trail.nextKey).toBe(`${REGION}-a1`);
    expect(trail.stops.filter((stop) => stop.next)).toHaveLength(1);
    const elsewhere = trailFor(5, [done(1)], { kind: "level", planetId: "hsk-1", order: 2, index: 4 });
    expect(elsewhere.nextKey).toBe(`${REGION}-l2`);
  });

  it("agrees with the landing's Continue", () => {
    const summary = { id: REGION, planetId: "hsk-1", order: 1, lessonNumber: 1, lessonId: "l1", bookId: "b", title: "Gate", hook: "h", status: "authored", levelCount: 5, assessmentCount: 1, nodes: [], wordCount: 1, grammarCount: 1, lessonTitle: {} } as unknown as PlanetRegionSummary;
    for (const rows of [[], [done(1)], [done(1), done(2), done(3)], [1, 2, 3, 4, 5].map(done)]) {
      const landing = buildLanding("hsk-1", [summary], rows, null, parseWorldNodeId);
      const trail = trailFor(5, rows);
      expect(landing.target?.href).toBe(trail.stops.find((stop) => stop.next)?.href);
    }
  });

  it("pendingStep picks the first level not done, then the boss", () => {
    expect(pendingStep(regionProgress(REGION, 5, indexNodes([done(1)])))).toEqual({ kind: "level", index: 2 });
    expect(pendingStep(regionProgress(REGION, 5, indexNodes([1, 2, 3, 4, 5].map(done))))).toEqual({ kind: "boss" });
  });
});

describe("trail layout", () => {
  it("puts the first stop lowest, the boss highest, and sizes the column to the stops", () => {
    for (const layout of [phoneTrail(8), desktopTrail(8)]) {
      expect(layout.points).toHaveLength(9);
      const ys = layout.points.map((point) => point.y);
      expect(ys).toEqual([...ys].sort((a, b) => b - a));
      expect(layout.height).toBeGreaterThan(ys[0]);
      for (const point of layout.points) {
        expect(point.x).toBeGreaterThan(10);
        expect(point.x).toBeLessThan(90);
      }
    }
  });

  it("alternates columns on the phone so consecutive stops never share one", () => {
    const { points } = phoneTrail(8);
    for (let i = 1; i < 8; i++) expect(Math.abs(points[i].x - points[i - 1].x)).toBeGreaterThan(25);
  });

  it("keeps a six-level region (8 stops and the boss) inside one desktop screen of 720px", () => {
    expect(desktopTrail(8).height).toBeLessThanOrEqual(740);
  });

  it("ends beside the boss: the last stop sits left of it on both layouts", () => {
    for (const layout of [phoneTrail(6), phoneTrail(8), desktopTrail(6), desktopTrail(8)]) {
      const points = layout.points;
      expect(points.at(-2)!.x).toBeLessThan(points.at(-1)!.x);
    }
  });

  it("keeps consecutive desktop stops at least 130px apart across on a 820px stage", () => {
    const { points } = desktopTrail(8);
    for (let i = 1; i < 8; i++) expect(Math.abs(points[i].x - points[i - 1].x) * 8.2).toBeGreaterThan(130);
  });

  it("draws one S-curve per gap", () => {
    const path = trailPath(phoneTrail(3).points);
    expect(path.startsWith("M")).toBe(true);
    expect(path.match(/C/g)).toHaveLength(3);
    expect(trailPath([{ x: 1, y: 1 }])).toBe("");
  });
});
