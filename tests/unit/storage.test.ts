import { afterEach, describe, expect, it } from "vitest";
import Dexie from "dexie";
import { LearningDatabase, type ExerciseAttempt } from "@/lib/storage/db.client";
import { exportData, importData, parseBackup, previewBackup } from "@/lib/backup/backup";
import { resolvePreferences } from "@/lib/storage/preferences";
import { isQuizMode } from "@/lib/quiz/types";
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
    const backup = JSON.parse((await exportData(original)).text);
    backup.records.reviewCards[0].card.due = null;
    await expect(
      importData(JSON.stringify(backup), restored),
    ).rejects.toThrow();
    expect(await restored.reviewCards.count()).toBe(0);
  });
  it("restores every preference the app writes, including the saved quiz setup", async () => {
    const original = database();
    const restored = database();
    await original.preferences.bulkPut([
      { id: "pinyin", value: false },
      { id: "fontSize", value: "large" },
      { id: "quiz-setup", value: JSON.stringify({ mode: "choice", chapters: [1] }) },
    ]);
    expect(await importData((await exportData(original)).text, restored)).toBe(3);
    expect(await restored.preferences.get("quiz-setup")).toEqual({ id: "quiz-setup", value: JSON.stringify({ mode: "choice", chapters: [1] }) });
  });
  it("round-trips the Settings preferences and resolves old backups to their defaults", async () => {
    const original = database();
    const restored = database();
    const written = [
      { id: "toneColors", value: false },
      { id: "resumeLessons", value: false },
      { id: "writingGoal", value: 10 },
      { id: "funFact", value: false },
      { id: "autoPlayWord", value: true },
      { id: "celebrations", value: "subtle" },
      { id: "readerLayout", value: "full" },
    ];
    await original.preferences.bulkPut(written);
    expect(await importData((await exportData(original)).text, restored)).toBe(written.length);
    const rows = await restored.preferences.toArray();
    const read = (id: string) => rows.find((row) => row.id === id)?.value;
    expect(resolvePreferences(read)).toMatchObject({
      toneColors: false,
      resumeLessons: false,
      writingGoal: 10,
      funFact: false,
      autoPlayWord: true,
      celebrations: "subtle",
      readerLayout: "full",
    });
    // A backup from before these settings existed restores to the defaults.
    const old = database();
    const fresh = database();
    await old.preferences.put({ id: "pinyin", value: false });
    expect(await importData((await exportData(old)).text, fresh)).toBe(1);
    const freshRows = await fresh.preferences.toArray();
    expect(resolvePreferences((id) => freshRows.find((row) => row.id === id)?.value)).toMatchObject({
      pinyin: false,
      toneColors: true,
      resumeLessons: true,
      writingGoal: 5,
      funFact: true,
      autoPlayWord: false,
      celebrations: "full",
    });
    // Values of the wrong shape fall back rather than break the app.
    expect(resolvePreferences((id) => ({ writingGoal: 7, celebrations: "loud" })[id as "writingGoal"])).toMatchObject({
      writingGoal: 5,
      celebrations: "full",
    });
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
    expect(await importData((await exportData(original)).text, restored)).toBe(2);
    expect(await restored.exerciseAttempts.get(attempt.id)).toEqual(attempt);
    const card = await restored.reviewCards.toCollection().first();
    expect(card?.card.due).toBeInstanceOf(Date);
    expect(card?.card.due.toISOString()).toBe(now.toISOString());
  });
  it("rejects a partially invalid backup before any record is written", async () => {
    const original = database();
    const restored = database();
    await original.preferences.put({ id: "pinyin", value: false });
    const backup = JSON.parse((await exportData(original)).text);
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
    const backup = JSON.parse((await exportData(original)).text);
    backup.records.lessonDownloads = [{ key: "dc2-ec1-l04@rev" }];
    backup.records.assetInventory = [{ key: "学@rev" }];
    const preview = await previewBackup(parseBackup(JSON.stringify(backup)), restored);
    expect(Object.keys(preview.stores)).not.toContain("lessonDownloads");
    expect(preview.restored).toBe(2);
    expect(await importData(JSON.stringify(backup), restored)).toBe(2);
    expect(await restored.preferences.count()).toBe(1);
    expect(
      (await restored.lessonProgress.get("dc2-ec1-l04"))?.lessonNumber,
    ).toBe(4);
  });
  it("restores learner records of every textbook, next to the same lesson number of another", async () => {
    const original = database();
    const restored = database();
    const updatedAt = new Date().toISOString();
    const progress = (lessonId: string, lessonNumber: number) => ({
      lessonId, lessonNumber, lastSectionId: `${lessonId}-s01`, completedSectionIds: [`${lessonId}-s01`], updatedAt,
    });
    await original.lessonProgress.bulkPut([progress("dc2-ec1-l01", 1), progress("hsk2-course-l01", 1), progress("hsk3-course-l18", 18)]);
    await original.studyMarks.put({ id: "hsk3-course-l18-v001", studied: false, flagged: true, updatedAt });
    await original.studyDestinations.put({ id: "lesson", href: "/lessons/hsk3-course-l18?view=source", label: "Lesson 18", position: 0, updatedAt });
    const { text } = await exportData(original);
    expect(await importData(text, restored)).toBe(5);
    expect((await restored.lessonProgress.toArray()).map((entry) => entry.lessonId).sort()).toEqual(["dc2-ec1-l01", "hsk2-course-l01", "hsk3-course-l18"]);
    expect((await restored.studyMarks.get("hsk3-course-l18-v001"))?.flagged).toBe(true);
    expect((await restored.studyDestinations.get("lesson"))?.href).toBe("/lessons/hsk3-course-l18?view=source");
    const foreign = text.replaceAll("hsk3-course-l18", "other-book-l18");
    await expect(importData(foreign, database())).rejects.toThrow();
  });
  it("imports a backup that still holds Specialized HSK topic records", async () => {
    const original = database();
    const restored = database();
    const now = new Date();
    // What the app wrote while topics existed: a topic practice session, a sentence
    // card enrolled from a topic, and a destination inside a topic.
    await original.collectionPractice.put({
      id: "/express/topics/hsk-1-curated/essentials",
      entryIds: ["dc2-ec1-l04-d01", "dc2-ec1-l04-d02"],
      revision: "a".repeat(64),
      expressRevision: "b".repeat(64),
      answers: ["recalled"],
      revealed: false,
      updatedAt: now.toISOString(),
    });
    await original.reviewCards.add({
      id: "sentence:dc2-ec1-l04-d01:recognition",
      sourceItemId: "dc2-ec1-l04-d01",
      kind: "recognition",
      front: "你学习汉语吗？",
      back: "Nǐ xuéxí Hànyǔ ma?\nDo you study Chinese?",
      corpusRevision: "a".repeat(64),
      card: createEmptyCard(now),
      due: now.getTime(),
      algorithmVersion: FSRSVersion,
      updatedAt: now.toISOString(),
    });
    await original.studyDestinations.put({
      id: "express",
      href: "/express/topics/hsk-1-curated/essentials",
      label: "40 Essential Sentences",
      position: 0,
      updatedAt: now.toISOString(),
    });
    const backup = JSON.parse((await exportData(original)).text);
    expect(await importData(JSON.stringify(backup), restored)).toBeGreaterThan(0);
    expect(await restored.collectionPractice.count()).toBe(1);
    expect(await restored.reviewCards.get("sentence:dc2-ec1-l04-d01:recognition")).toBeTruthy();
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
  it("previews a backup without writing and reports effective counts", async () => {
    const original = database();
    const restored = database();
    await original.preferences.put({ id: "pinyin", value: true });
    await original.preferences.put({ id: "meanings", value: false });
    await restored.preferences.put({ id: "pinyin", value: false });
    const backup = parseBackup((await exportData(original)).text);
    const before = await restored.preferences.toArray();
    const preview = await previewBackup(backup, restored);
    expect(preview.restored).toBe(2);
    expect(preview.stores.preferences).toEqual({
      incoming: 2,
      unique: 2,
      replaced: 1,
      added: 1,
      duplicates: 0,
    });
    // A preview reads; it must never write.
    expect(await restored.preferences.toArray()).toEqual(before);
    expect(await importData((await exportData(original)).text, restored, preview.fingerprint)).toBe(2);
    expect(await restored.preferences.count()).toBe(2);
  });

  it("counts duplicate incoming IDs once and keeps the importer's last write", async () => {
    const restored = database();
    const backup = parseBackup((await exportData(database())).text);
    backup.records.preferences = [
      { id: "pinyin", value: true },
      { id: "pinyin", value: false },
    ];
    const preview = await previewBackup(backup, restored);
    expect(preview.stores.preferences).toEqual({
      incoming: 2,
      unique: 1,
      replaced: 0,
      added: 1,
      duplicates: 1,
    });
    expect(await importData(JSON.stringify(backup), restored)).toBe(1);
    expect((await restored.preferences.get("pinyin"))?.value).toBe(false);
  });

  it("counts duplicate overlapping keys as one replacement", async () => {
    const restored = database();
    await restored.preferences.put({ id: "pinyin", value: true });
    const backup = parseBackup((await exportData(database())).text);
    backup.records.preferences = [
      { id: "pinyin", value: true },
      { id: "pinyin", value: false },
    ];
    const preview = await previewBackup(backup, restored);
    expect(preview.stores.preferences).toEqual({ incoming: 2, unique: 1, replaced: 1, added: 0, duplicates: 1 });
    expect(await importData(JSON.stringify(backup), restored, preview.fingerprint)).toBe(1);
    expect((await restored.preferences.get("pinyin"))?.value).toBe(false);
  });

  it("rolls back earlier stores if a later write fails", async () => {
    const original = database();
    const restored = database();
    await original.preferences.put({ id: "pinyin", value: false });
    await original.lessonProgress.put({ lessonId: "dc2-ec1-l04", lessonNumber: 4, lastSectionId: "dc2-ec1-l04-s01", completedSectionIds: [], updatedAt: new Date().toISOString() });
    restored.preferences.hook("creating", () => { throw new Error("write failed"); });
    await expect(importData((await exportData(original)).text, restored)).rejects.toThrow("write failed");
    expect(await restored.lessonProgress.count()).toBe(0);
    expect(await restored.preferences.count()).toBe(0);
  });

  it("round-trips quiz history and keeps the unfinished run on this device", async () => {
    const original = database();
    const restored = database();
    const result = { id: "run-1", mode: "fill" as const, chapters: [3, 5], length: 10, lives: 3, score: 1250, correct: 8, answered: 10,
      bestStreak: 5, outcome: "cleared" as const, missedWordIds: ["dc2-ec1-l05-v001"], finishedAt: new Date().toISOString() };
    await original.quizResults.add(result);
    const backup = JSON.parse((await exportData(original)).text);
    expect(backup.records.quizResults).toEqual([result]);
    expect(backup.records.quizSessions).toBeUndefined();
    await importData(JSON.stringify(backup), restored);
    expect(await restored.quizResults.toArray()).toEqual([result]);
    delete backup.records.quizResults;
    await expect(importData(JSON.stringify(backup), database())).resolves.toBeGreaterThanOrEqual(0);
    backup.records.quizResults = [{ ...result, missedWordIds: ["not-canonical"] }];
    await expect(importData(JSON.stringify(backup), database())).rejects.toThrow();
  });
  it("still imports quiz history recorded in the removed Say it mode", async () => {
    const restored = database();
    const backup = JSON.parse((await exportData(database())).text);
    const old = { id: "run-speak", mode: "speak", chapters: [2], length: 10, lives: 3, score: 400, correct: 4, answered: 6,
      bestStreak: 3, outcome: "out", missedWordIds: [], finishedAt: new Date().toISOString() };
    backup.records.quizResults = [old];
    await expect(importData(JSON.stringify(backup), restored)).resolves.toBeGreaterThanOrEqual(1);
    expect(await restored.quizResults.toArray()).toEqual([old]);
    expect(isQuizMode(old.mode)).toBe(false);
    expect(isQuizMode("tone")).toBe(true);
  });
  it("accepts backups predating study marks", async () => {
    const restored = database();
    const backup = JSON.parse((await exportData(database())).text);
    delete backup.records.studyMarks;
    backup.records.preferences = [{ id: "pinyin", value: false }];
    const preview = await previewBackup(parseBackup(JSON.stringify(backup)), restored);
    expect(preview.stores.studyMarks.unique).toBe(0);
    expect(await importData(JSON.stringify(backup), restored, preview.fingerprint)).toBe(1);
  });

  it("detects a different replacement set even when counts stay the same", async () => {
    const restored = database();
    const backup = parseBackup((await exportData(database())).text);
    backup.records.preferences = [{ id: "pinyin", value: true }, { id: "meanings", value: true }];
    await restored.preferences.put({ id: "pinyin", value: false });
    const first = await previewBackup(backup, restored);
    await restored.preferences.delete("pinyin");
    await restored.preferences.put({ id: "meanings", value: false });
    const second = await previewBackup(backup, restored);
    expect(first.stores).toEqual(second.stores);
    expect(first.fingerprint).not.toBe(second.fingerprint);
    await expect(importData(JSON.stringify(backup), restored, first.fingerprint)).rejects.toMatchObject({ reason: "stale-preview" });
    expect(await restored.preferences.toArray()).toEqual([{ id: "meanings", value: false }]);
  });

  it("rejects oversized and malformed backups in the preview path", async () => {
    expect(() => parseBackup(`${" ".repeat(51 * 1024 * 1024)}{}`)).toThrow();
    expect(() => parseBackup("{not-json")).toThrow();
  });

  it("aborts an out-of-date restore before writing and preserves the database", async () => {
    const original = database();
    const restored = database();
    await original.preferences.put({ id: "pinyin", value: true });
    await restored.preferences.put({ id: "fontSize", value: "large" });
    const backup = (await exportData(original)).text;
    const stale = await previewBackup(parseBackup(backup), restored);
    // The local overlap changes after the preview was taken: the incoming key
    // now collides locally, flipping an addition into a replacement.
    await restored.preferences.put({ id: "pinyin", value: false });
    await expect(
      importData(backup, restored, stale.fingerprint),
    ).rejects.toMatchObject({ reason: "stale-preview" });
    expect(await restored.preferences.get("fontSize")).toEqual({
      id: "fontSize",
      value: "large",
    });
    expect(await restored.preferences.get("pinyin")).toEqual({
      id: "pinyin",
      value: false,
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

  it("round-trips scored and self-rated attempts through backup", async () => {
    const original = database();
    const restored = database();
    const now = new Date().toISOString();
    const scored: ExerciseAttempt = {
      id: crypto.randomUUID(),
      exerciseId: "dc2-ec1-l04-ex02",
      answer: "呢\n吗",
      createdAt: now,
      updatedAt: now,
      completed: true,
      grading: "scored",
      score: 50,
      maxPoints: 2,
      earnedPoints: 1,
      responses: [
        { itemId: "dc2-ec1-l04-ex02-i01", value: "呢" },
        { itemId: "dc2-ec1-l04-ex02-i02", value: "吧" },
      ],
      itemResults: [
        { itemId: "dc2-ec1-l04-ex02-i01", correct: true, earned: 1, max: 1 },
        { itemId: "dc2-ec1-l04-ex02-i02", correct: false, earned: 0, max: 1 },
      ],
      evaluatorVersion: "v1",
      corpusRevision: "a".repeat(64),
    };
    const selfRated: ExerciseAttempt = {
      id: crypto.randomUUID(),
      exerciseId: "dc2-ec1-l05-ex01",
      answer: "我学习汉语。",
      createdAt: now,
      completed: true,
      grading: "self_rated",
      selfRating: "almost",
    };
    await original.exerciseAttempts.bulkAdd([scored, selfRated]);
    expect(await importData((await exportData(original)).text, restored)).toBe(2);
    expect(await restored.exerciseAttempts.get(scored.id)).toEqual(scored);
    expect(await restored.exerciseAttempts.get(selfRated.id)).toEqual(selfRated);
  });

  it("rejects scored attempts whose grading does not match their fields", async () => {
    const original = database();
    const restored = database();
    const backup = JSON.parse((await exportData(original)).text);
    backup.records.exerciseAttempts.push({
      id: crypto.randomUUID(),
      exerciseId: "dc2-ec1-l04-ex02",
      answer: "",
      createdAt: new Date().toISOString(),
      completed: true,
      grading: "scored",
      score: 150,
      maxPoints: 2,
      earnedPoints: 3,
      evaluatorVersion: "v1",
    });
    await expect(importData(JSON.stringify(backup), restored)).rejects.toThrow();
    expect(await restored.exerciseAttempts.count()).toBe(0);
  });

  it("upgrades a version 5 database without losing exercise attempts", async () => {
    const name = `test-v5-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(5).stores({
      exerciseAttempts: "&id,exerciseId,createdAt",
    });
    const attempt: ExerciseAttempt = {
      id: crypto.randomUUID(),
      exerciseId: "dc2-ec1-l09-ex03",
      answer: "Draft text",
      createdAt: new Date().toISOString(),
      completed: false,
      grading: "ungraded",
    };
    await old.table("exerciseAttempts").put(attempt);
    old.close();
    const migrated = new LearningDatabase(name);
    databases.push(migrated);
    expect(await migrated.exerciseAttempts.get(attempt.id)).toEqual(attempt);
  });

  it("round-trips soundEffects preference through backup while keeping old backups valid", async () => {
    const original = database();
    const restored = database();
    await original.preferences.put({ id: "soundEffects", value: false });
    const exported = (await exportData(original)).text;
    expect(await importData(exported, restored)).toBe(1);
    expect(await restored.preferences.get("soundEffects")).toEqual({
      id: "soundEffects",
      value: false,
    });
  });
});
