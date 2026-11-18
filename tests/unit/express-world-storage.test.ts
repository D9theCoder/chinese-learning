import { afterEach, describe, expect, it } from "vitest";
import Dexie from "dexie";
import region from "@/content/express/hsk-1/r01.json";
import { exportData, importData, parseBackup } from "@/lib/backup/backup";
import { readBackupStatus } from "@/lib/backup/status";
import type { RegionContent } from "@/lib/express/world/items";
import { bossPaper, assessmentPaper, resolvePaper } from "@/lib/express/world/papers";
import { bossStatus, indexNodes, isPlanetOpen, markLevelDone, planetComplete, recordAttempt, regionProgress } from "@/lib/express/world/progress";
import { loadAttempts, loadNodes, loadSession, saveFinishedPaper, saveLevelDone, saveSession } from "@/lib/express/world/storage.client";
import { scoreItem, type ItemResponse } from "@/lib/express/world/scoring";
import { LearningDatabase } from "@/lib/storage/db.client";

const content = region as unknown as RegionContent;
const databases: LearningDatabase[] = [];
function database(name = `world-${crypto.randomUUID()}`) {
  const db = new LearningDatabase(name);
  databases.push(db);
  return db;
}
afterEach(async () => { for (const db of databases.splice(0)) await db.delete(); });

const node = { id: "hsk-1-r01-boss", planetId: "hsk-1", regionId: "hsk-1-r01" };
/** Answers the first `right` items of a paper correctly (handwriting with no mistakes). */
function answer(itemIds: string[], right: number) {
  const byId = new Map(content.pool.map((item) => [item.id, item]));
  const responses: Record<string, ItemResponse> = {};
  const results = itemIds.map((id, index) => {
    const item = byId.get(id)!;
    const good: ItemResponse = item.type === "tone-listen" ? item.answerTone
      : item.type === "match-pairs" ? Object.fromEntries(item.wordIds.map((word) => [word, word]))
      : item.type === "handwriting" ? { mistakes: 0, completed: true }
      : item.answer;
    const response: ItemResponse = index < right ? good : item.type === "handwriting" ? { mistakes: 4, completed: true } : "wrong";
    responses[id] = response;
    return scoreItem(item, response);
  });
  return { responses, results };
}

describe("progress rules", () => {
  const now = "2026-11-17T10:00:00.000Z";
  it("keeps a level done on replay and counts only levels toward progress", () => {
    const first = markLevelDone(undefined, { id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01" }, now);
    const again = markLevelDone(first, { id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01" }, now);
    expect(again).toMatchObject({ done: true, attempts: 2 });
    const rows = indexNodes([first, recordAttempt(undefined, { nodeId: "hsk-1-r01-a1", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "assessment", score: 100, finishedAt: now })]);
    const progress = regionProgress("hsk-1-r01", 5, rows);
    expect(progress).toMatchObject({ levelsDone: 1, levelsTotal: 5, boss: "untried", cleared: false });
    expect(progress.nodes.map((view) => view.node.id)).toEqual(["hsk-1-r01-l1", "hsk-1-r01-l2", "hsk-1-r01-l3", "hsk-1-r01-a1", "hsk-1-r01-l4", "hsk-1-r01-l5", "hsk-1-r01-boss"]);
  });
  it("keeps the best stars across replays", () => {
    const address = { id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01" };
    const first = markLevelDone(undefined, address, now, 2);
    const worse = markLevelDone(first, address, now, 1);
    const better = markLevelDone(worse, address, now, 3);
    expect([first.stars, worse.stars, better.stars]).toEqual([2, 2, 3]);
    expect(markLevelDone(undefined, address, now).stars).toBe(1);
  });
  it("keeps the best assessment score and ignores it for clears", () => {
    const base = { nodeId: "hsk-1-r01-a1", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "assessment" as const };
    const high = recordAttempt(undefined, { ...base, score: 90, finishedAt: now });
    const worse = recordAttempt(high, { ...base, score: 40, finishedAt: now });
    expect(worse).toMatchObject({ bestScore: 90, attempts: 2 });
    expect(regionProgress("hsk-1-r01", 5, indexNodes([worse])).cleared).toBe(false);
  });
  it("clears a region only when the best boss score reaches 75", () => {
    const base = { nodeId: "hsk-1-r01-boss", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "boss" as const };
    expect(bossStatus(undefined)).toBe("untried");
    const failed = recordAttempt(undefined, { ...base, score: 74, finishedAt: now });
    expect(bossStatus(failed)).toBe("not-defeated");
    expect(regionProgress("hsk-1-r01", 4, indexNodes([failed])).cleared).toBe(false);
    const passed = recordAttempt(failed, { ...base, score: 75, finishedAt: now });
    expect(bossStatus(passed)).toBe("cleared");
    // A worse retry never un-clears the region.
    expect(bossStatus(recordAttempt(passed, { ...base, score: 10, finishedAt: now }))).toBe("cleared");
  });
  it("completes a planet when every region is cleared, and opens only published planets", () => {
    expect(planetComplete([true, true])).toBe(true);
    expect(planetComplete([true, false])).toBe(false);
    expect(planetComplete([])).toBe(false);
    expect(isPlanetOpen({ status: "published" })).toBe(true);
    expect(isPlanetOpen({ status: "locked" })).toBe(false);
  });
});

describe("version 9 stores", () => {
  it("upgrades a version 8 database without touching learner records", async () => {
    const name = `upgrade-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(8).stores({ lessonProgress: "&lessonId,lessonNumber,updatedAt", quizSessions: "&id", collectionPractice: "&id,updatedAt" });
    await old.open();
    await old.table("collectionPractice").bulkPut([{ id: "/express/topics/essential-sentences", updatedAt: "2026-11-01T00:00:00.000Z" }, { id: "/express/words/dc2-ec1/1", updatedAt: "2026-11-01T00:00:00.000Z" }]);
    await old.table("lessonProgress").put({ lessonId: "dc2-ec1-l01", lessonNumber: 1, lastSectionId: "dc2-ec1-l01-s01", completedSectionIds: [], updatedAt: "2026-11-01T00:00:00.000Z" });
    old.close();
    const upgraded = database(name);
    await upgraded.open();
    expect(await upgraded.lessonProgress.count()).toBe(1);
    expect(await upgraded.worldNodes.count()).toBe(0);
    // Saved practice inside removed topics is dropped; other collections stay.
    expect((await upgraded.collectionPractice.toArray()).map((row) => row.id)).toEqual(["/express/words/dc2-ec1/1"]);
    await saveLevelDone({ id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01" }, upgraded);
    expect((await loadNodes("hsk-1", upgraded))[0]).toMatchObject({ kind: "level", done: true, stars: 1 });
  });

  it("gives a level finished before stars existed one star and leaves other rows alone", async () => {
    const name = `stars-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(9).stores({ worldNodes: "&id,regionId,planetId,updatedAt", worldAttempts: "&id,nodeId,finishedAt", worldSessions: "&id" });
    await old.open();
    const stamp = "2026-11-01T00:00:00.000Z";
    await old.table("worldNodes").bulkPut([
      { id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "level", done: true, attempts: 2, updatedAt: stamp },
      { id: "hsk-1-r01-l2", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "level", done: false, attempts: 1, updatedAt: stamp },
      { id: "hsk-1-r01-a1", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "assessment", bestScore: 80, attempts: 1, updatedAt: stamp },
      { id: "hsk-1-r01-boss", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "boss", bestScore: 90, attempts: 1, updatedAt: stamp },
    ]);
    old.close();
    const upgraded = database(name);
    await upgraded.open();
    const rows = new Map((await upgraded.worldNodes.toArray()).map((row) => [row.id, row]));
    expect(rows.get("hsk-1-r01-l1")).toMatchObject({ done: true, stars: 1, attempts: 2 });
    expect(rows.get("hsk-1-r01-l2")?.stars).toBeUndefined();
    expect(rows.get("hsk-1-r01-a1")?.stars).toBeUndefined();
    expect(rows.get("hsk-1-r01-boss")?.stars).toBeUndefined();
  });
});

describe("world storage and backup", () => {
  it("saves a finished boss, keeps the best, and clears the resumable session", async () => {
    const db = database();
    const paper = bossPaper(content, "seed-a");
    await saveSession({ nodeId: node.id, paper, responses: {}, position: 3, startedAt: "2026-11-17T10:00:00.000Z" }, db);
    expect((await loadSession(db))?.paper.itemIds).toEqual(paper.itemIds);
    const lose = answer(paper.itemIds, 6);
    const failed = await saveFinishedPaper({ node, paper, ...lose }, db, "2026-11-17T10:05:00.000Z");
    expect(failed).toMatchObject({ kind: "boss", score: 50, passed: false });
    expect(await loadSession(db)).toBeUndefined();
    const retry = bossPaper(content, "seed-b");
    const win = answer(retry.itemIds, 10);
    const passed = await saveFinishedPaper({ node, paper: retry, ...win }, db, "2026-11-17T10:10:00.000Z");
    expect(passed).toMatchObject({ score: 83, passed: true });
    const row = (await loadNodes(undefined, db))[0];
    expect(row).toMatchObject({ kind: "boss", bestScore: 83, attempts: 2 });
    expect((await loadAttempts(node.id, db)).map((attempt) => attempt.score)).toEqual([83, 50]);
    expect(resolvePaper(content, retry)).not.toBeNull();
  });

  it("round-trips world nodes and attempts through a backup and leaves the session on the device", async () => {
    const source = database();
    await saveLevelDone({ id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01", stars: 3 }, source, "2026-11-17T09:00:00.000Z");
    const paper = assessmentPaper(content, 3, "s");
    await saveFinishedPaper({ node: { id: paper.nodeId, planetId: "hsk-1", regionId: "hsk-1-r01" }, paper, ...answer(paper.itemIds, 5) }, source, "2026-11-17T09:30:00.000Z");
    const bossP = bossPaper(content, "keep");
    await saveSession({ nodeId: node.id, paper: bossP, responses: {}, position: 0, startedAt: "2026-11-17T09:40:00.000Z" }, source);
    const { text } = await exportData(source);
    const backup = JSON.parse(text);
    expect(backup.records.worldNodes).toHaveLength(2);
    expect(backup.records.worldNodes.find((row: { id: string }) => row.id === "hsk-1-r01-l1")).toMatchObject({ stars: 3 });
    expect(backup.records.worldAttempts).toHaveLength(1);
    expect(backup.records.worldSessions).toBeUndefined();
    const restored = database();
    expect(await importData(text, restored)).toBeGreaterThanOrEqual(3);
    expect(await restored.worldNodes.toArray()).toEqual(await source.worldNodes.toArray());
    expect(await restored.worldAttempts.toArray()).toEqual(await source.worldAttempts.toArray());
    expect(await restored.worldSessions.count()).toBe(0);
  });

  it("restores a backup from before stars and refuses stars on anything but a level", async () => {
    const source = database();
    await saveLevelDone({ id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01" }, source, "2026-11-17T09:00:00.000Z");
    const backup = JSON.parse((await exportData(source)).text);
    delete backup.records.worldNodes[0].stars;
    const restored = database();
    expect(await importData(JSON.stringify(backup), restored)).toBeGreaterThanOrEqual(1);
    expect((await restored.worldNodes.toArray())[0].stars).toBeUndefined();
    backup.records.worldNodes[0] = { id: "hsk-1-r01-boss", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "boss", bestScore: 80, stars: 2, attempts: 1, updatedAt: "2026-11-17T09:00:00.000Z" };
    await expect(importData(JSON.stringify(backup), database())).rejects.toThrow();
  });

  it("imports a backup written before the world stores existed", async () => {
    const legacy = JSON.stringify({
      schemaVersion: 1,
      exportedAt: "2026-11-01T00:00:00.000Z",
      records: {
        lessonProgress: [{ lessonId: "dc2-ec1-l02", lessonNumber: 2, lastSectionId: "dc2-ec1-l02-s01", completedSectionIds: [], updatedAt: "2026-11-01T00:00:00.000Z" }],
        exerciseAttempts: [], writingAttempts: [], reviewCards: [], reviewLogs: [], preferences: [],
      },
    });
    const target = database();
    expect(parseBackup(legacy).records.worldNodes).toBeUndefined();
    expect(await importData(legacy, target)).toBe(1);
    expect(await target.lessonProgress.count()).toBe(1);
    expect(await target.worldNodes.count()).toBe(0);
  });

  it("rejects malformed world rows and counts world changes for the backup reminder", async () => {
    const wrapper = (records: object) => JSON.stringify({ schemaVersion: 1, exportedAt: "2026-11-01T00:00:00.000Z", records: { lessonProgress: [], exerciseAttempts: [], writingAttempts: [], reviewCards: [], reviewLogs: [], preferences: [], ...records } });
    const row = { id: "hsk-1-r01-boss", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "boss", bestScore: 80, attempts: 1, updatedAt: "2026-11-17T10:00:00.000Z" };
    expect(() => parseBackup(wrapper({ worldNodes: [{ ...row, bestScore: 120 }] }))).toThrow();
    expect(() => parseBackup(wrapper({ worldNodes: [{ ...row, done: true }] }))).toThrow();
    expect(() => parseBackup(wrapper({ worldNodes: [{ ...row, extra: 1 }] }))).toThrow();
    expect(() => parseBackup(wrapper({ worldNodes: [row] }))).not.toThrow();
    // A fresh planet or book needs no schema change: ids are free-form slugs.
    expect(() => parseBackup(wrapper({ worldNodes: [{ ...row, id: "hsk-2-r03-l4", planetId: "hsk-2", regionId: "hsk-2-r03", kind: "level", bestScore: undefined, done: true }] }))).not.toThrow();
    const db = database();
    for (let index = 0; index < 10; index++) await saveLevelDone({ id: `hsk-1-r01-l${index}`, planetId: "hsk-1", regionId: "hsk-1-r01" }, db, new Date().toISOString());
    expect((await readBackupStatus(db)).changed).toBe(10);
  });
});
