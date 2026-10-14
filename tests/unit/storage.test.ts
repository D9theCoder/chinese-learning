import { afterEach, describe, expect, it } from "vitest";
import Dexie from "dexie";
import { readFile } from "node:fs/promises";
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
  it("rejects downloaded payloads with mismatched identities", async () => {
    const db = database();
    const backup = JSON.parse(await exportData(db));
    const payload = JSON.parse(
      await readFile("books/dc2-ec1/lessons/l04.json", "utf8"),
    );
    backup.records.lessonDownloads.push({
      key: "dc2-ec1:5",
      lessonId: payload.id,
      payload,
      corpusRevision: "a".repeat(64),
      downloadedAt: new Date().toISOString(),
      strokeDataRevision: null,
      availableCharacters: [],
      missingCharacters: [],
    });
    await expect(importData(JSON.stringify(backup), db)).rejects.toThrow();
    expect(await db.lessonDownloads.count()).toBe(0);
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
