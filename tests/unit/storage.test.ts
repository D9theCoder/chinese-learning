import { afterEach, describe, expect, it } from "vitest";
import Dexie from "dexie";
import { LearningDatabase } from "@/lib/storage/db.client";
import { exportData, importData } from "@/lib/storage/export-import";
import { createEmptyCard, FSRSVersion } from "ts-fsrs";

const databases: LearningDatabase[] = [];
function database() {
  const db = new LearningDatabase(`test-${crypto.randomUUID()}`);
  databases.push(db);
  return db;
}
afterEach(async () => {
  for (const db of databases.splice(0)) await db.delete();
});

describe("local learning storage", () => {
  it("rejects null FSRS dates instead of turning unknown values into epoch timestamps", async () => {
    const original = database();
    const restored = database();
    const now = new Date();
    await original.reviewCards.add({
      id: "vocab:dc2-ec1-l04-v003:recognition",
      sourceItemId: "dc2-ec1-l04-v003",
      kind: "recognition",
      front: "学习",
      back: "xuéxí",
      corpusRevision: "a".repeat(64),
      card: createEmptyCard(now),
      due: now.getTime(),
      algorithmVersion: FSRSVersion,
    });
    const backup = JSON.parse(await exportData(original));
    backup.records.reviewCards[0].card.due = null;
    await expect(
      importData(JSON.stringify(backup), restored),
    ).rejects.toThrow();
    expect(await restored.reviewCards.count()).toBe(0);
  });
  it("round-trips ungraded attempts and FSRS dates without altering source data", async () => {
    const original = database();
    const restored = database();
    const now = new Date();
    const attempt = {
      id: crypto.randomUUID(),
      exerciseId: "dc2-ec1-l04-ex02",
      answer: "呢",
      createdAt: now.toISOString(),
      completed: true,
      grading: "ungraded" as const,
    };
    await original.exerciseAttempts.add(attempt);
    await original.reviewCards.add({
      id: "vocab:dc2-ec1-l04-v003:recognition",
      sourceItemId: "dc2-ec1-l04-v003",
      kind: "recognition",
      front: "学习",
      back: "xuéxí",
      corpusRevision: "source-revision",
      card: createEmptyCard(now),
      due: now.getTime(),
      algorithmVersion: FSRSVersion,
    });
    expect(await importData(await exportData(original), restored)).toBe(2);
    expect(await restored.exerciseAttempts.get(attempt.id)).toEqual(attempt);
    const card = await restored.reviewCards.toCollection().first();
    expect(card?.card.due).toBeInstanceOf(Date);
    expect(card?.card.due.toISOString()).toBe(now.toISOString());
  });
  it("rejects a partially invalid backup before any record is written", async () => {
    const original = database();
    const restored = database();
    await original.preferences.put({ id: "pinyin", value: false });
    const backup = JSON.parse(await exportData(original));
    backup.records.exerciseAttempts.push({ id: "bad-id", grading: "correct" });
    await expect(
      importData(JSON.stringify(backup), restored),
    ).rejects.toThrow();
    expect(await restored.preferences.count()).toBe(0);
    expect(await restored.exerciseAttempts.count()).toBe(0);
  });
  it("restores learner records from a backup written before downloads were removed", async () => {
    const original = database();
    const restored = database();
    await original.preferences.put({ id: "pinyin", value: false });
    await original.lessonProgress.put({
      lessonId: "dc2-ec1-l04",
      lessonNumber: 4,
      lastSectionId: "dc2-ec1-l04-s03",
      completedSectionIds: ["dc2-ec1-l04-s01"],
      updatedAt: new Date().toISOString(),
    });
    const backup = JSON.parse(await exportData(original));
    backup.records.lessonDownloads = [{ key: "dc2-ec1-l04@rev" }];
    backup.records.assetInventory = [{ key: "学@rev" }];
    expect(await importData(JSON.stringify(backup), restored)).toBe(2);
    expect(await restored.preferences.count()).toBe(1);
    expect(
      (await restored.lessonProgress.get("dc2-ec1-l04"))?.lessonNumber,
    ).toBe(4);
  });
  it("drops the download caches when an existing database upgrades", async () => {
    const name = `test-upgrade-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(2).stores({
      lessonDownloads: "&key,lessonId,downloadedAt",
      lessonProgress: "&lessonId,lessonNumber,updatedAt",
      exerciseAttempts: "&id,exerciseId,createdAt",
      writingAttempts: "&id,character,completedAt",
      reviewCards: "&id,sourceItemId,due,kind",
      reviewLogs: "&id,cardId,reviewedAt",
      preferences: "&id",
      assetInventory: "&key,character,revision",
    });
    await old.table("lessonDownloads").put({
      key: "dc2-ec1-l04@rev",
      lessonId: "dc2-ec1-l04",
    });
    await old.table("assetInventory").put({
      key: "学@rev",
      character: "学",
      revision: "rev",
      data: { strokes: ["M0 0L1 1"], medians: [[[0, 0], [1, 1]]] },
    });
    await old.table("preferences").put({ id: "pinyin", value: true });
    old.close();
    const upgraded = new LearningDatabase(name);
    databases.push(upgraded);
    await upgraded.open();
    const names = upgraded.tables.map((table) => table.name);
    expect(names).not.toContain("lessonDownloads");
    expect(names).not.toContain("assetInventory");
    expect(await upgraded.preferences.get("pinyin")).toEqual({
      id: "pinyin",
      value: true,
    });
  });
  it("migrates v1 progress while preserving completed sections", async () => {
    const name = `test-migration-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(1).stores({
      lessonDownloads: "&key,lessonId,downloadedAt",
      lessonProgress: "&lessonId,updatedAt",
      exerciseAttempts: "&id,exerciseId,createdAt",
      writingAttempts: "&id,character,completedAt",
      reviewCards: "&id,sourceItemId,due,kind",
      reviewLogs: "&id,cardId,reviewedAt",
      preferences: "&id",
      assetInventory: "&key,character,revision",
    });
    await old.table("lessonProgress").put({
      lessonId: "dc2-ec1-l04",
      lastSectionId: "dc2-ec1-l04-s03",
      completedSectionIds: ["dc2-ec1-l04-s01"],
      updatedAt: new Date().toISOString(),
    });
    old.close();
    const migrated = new LearningDatabase(name);
    databases.push(migrated);
    const progress = await migrated.lessonProgress.get("dc2-ec1-l04");
    expect(progress?.lessonNumber).toBe(4);
    expect(progress?.completedSectionIds).toEqual(["dc2-ec1-l04-s01"]);
  });
});
