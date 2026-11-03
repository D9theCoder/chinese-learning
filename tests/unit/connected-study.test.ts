import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Dexie from "dexie";
import { Rating } from "ts-fsrs";
import { db, LearningDatabase, type ReviewSession } from "@/lib/storage/db.client";
import { enrollVocabulary, enrollWriting, pauseCard, rateCard, removeCard, undoLastRating } from "@/lib/review/fsrs";
import { summarizeReviewCards } from "@/lib/review/summary";
import { exportData, importData, parseBackup } from "@/lib/storage/export-import";
import { readBackupStatus, recordExportInitiated } from "@/lib/storage/backup-status";
import { isStudyPath, resumeStudyHref } from "@/lib/navigation/study-destination";
import { writingCue } from "@/lib/review/writing-cue";

const source = { id: "dc2-ec1-l04-v003", hanzi: "学习", pinyin: "xuéxí", meaning: "study" };
const cardId = `vocab:${source.id}:recognition`;
const revision = "a".repeat(64);
const databases: LearningDatabase[] = [];
beforeEach(async () => { for (const table of db.tables) await table.clear(); });
afterEach(async () => { vi.restoreAllMocks(); for (const database of databases.splice(0)) await database.delete(); });

describe("review management and atomic history", () => {
  it("does not overwrite a saved session with a competing implicit session", async () => {
    await enrollVocabulary(source, revision);
    const saved: ReviewSession = { id: "current", cardIds: ["another-card"], completedIds: [], kind: "all", updatedAt: new Date().toISOString() };
    await db.reviewSessions.put(saved);
    await expect(rateCard(cardId, Rating.Good, { ...saved, cardIds: [cardId], updatedAt: "" })).rejects.toThrow(/session changed/);
    expect(await db.reviewSessions.get("current")).toEqual(saved);
    expect(await db.reviewLogs.count()).toBe(0);
    expect((await db.reviewCards.get(cardId))?.card.reps).toBe(0);
  });
  it("allows changing review filters when the observed previous session is unchanged", async () => {
    await enrollVocabulary(source, revision);
    const saved: ReviewSession = { id: "current", cardIds: ["another-card"], completedIds: [], kind: "writing", updatedAt: new Date().toISOString() };
    await db.reviewSessions.put(saved);
    await rateCard(cardId, Rating.Good, { ...saved, cardIds: [cardId], kind: "recognition", updatedAt: "" }, undefined, saved);
    expect(await db.reviewSessions.get("current")).toMatchObject({ kind: "recognition", completedIds: [cardId] });
  });

  it("keeps paused cards enrolled but out of due and next-due counts", async () => {
    await enrollVocabulary(source, revision);
    const initial = (await db.reviewCards.get(cardId))!;
    await pauseCard(cardId, true);
    const summary = summarizeReviewCards(await db.reviewCards.toArray(), Date.now() + 1000);
    expect(summary).toMatchObject({ enrolled: 1, paused: 1, due: [], nextDueAt: null });
    await expect(rateCard(cardId, Rating.Good)).rejects.toThrow(/paused/);
    await pauseCard(cardId, false);
    expect((await db.reviewCards.get(cardId))?.due).toBe(initial.due);
  });
  it("undoes the latest rating and session advancement together", async () => {
    await enrollVocabulary(source, revision);
    const before = (await db.reviewCards.get(cardId))!;
    const session: ReviewSession = { id: "current", cardIds: [cardId], completedIds: [], kind: "all", updatedAt: "" };
    await rateCard(cardId, Rating.Good, session, before);
    expect((await db.reviewSessions.get("current"))?.completedIds).toEqual([cardId]);
    expect((await db.reviewCards.get(cardId))?.card.reps).toBe(1);
    expect(await undoLastRating()).toBe(cardId);
    expect(await db.reviewCards.get(cardId)).toEqual(before);
    expect((await db.reviewSessions.get("current"))?.completedIds).toEqual([]);
    expect(await db.reviewLogs.count()).toBe(0);
  });
  it("rejects stale card and session writes without modifying history", async () => {
    await enrollVocabulary(source, revision);
    const oldCard = (await db.reviewCards.get(cardId))!;
    await rateCard(cardId, Rating.Good);
    await expect(rateCard(cardId, Rating.Easy, undefined, oldCard)).rejects.toThrow(/changed/);
    expect(await db.reviewLogs.count()).toBe(1);
    const stale: ReviewSession = { id: "current", cardIds: [cardId], completedIds: [], kind: "all", updatedAt: new Date(0).toISOString() };
    await expect(rateCard(cardId, Rating.Easy, stale)).rejects.toThrow(/session changed/);
    expect(await db.reviewLogs.count()).toBe(1);
  });
  it("refuses undo after pause or removal and retains history", async () => {
    await enrollVocabulary(source, revision);
    await rateCard(cardId, Rating.Good);
    await pauseCard(cardId, true);
    await expect(undoLastRating()).rejects.toThrow(/changed/);
    await removeCard(cardId);
    await expect(undoLastRating()).rejects.toThrow(/changed/);
    expect(await db.reviewLogs.count()).toBe(1);
    expect(await db.reviewCards.count()).toBe(0);
  });
  it("rolls back card, history and session if the session cannot save", async () => {
    await enrollVocabulary(source, revision);
    const before = await db.reviewCards.get(cardId);
    const fail = () => { throw new Error("storage blocked"); };
    db.reviewSessions.hook("creating", fail);
    try {
      await expect(rateCard(cardId, Rating.Good, { id: "current", cardIds: [cardId], completedIds: [], kind: "all", updatedAt: "" })).rejects.toThrow();
      expect(await db.reviewCards.get(cardId)).toEqual(before);
      expect(await db.reviewLogs.count()).toBe(0);
    } finally { db.reviewSessions.hook("creating").unsubscribe(fail); }
  });
});

describe("writing recall cues", () => {
  it("preserves whole-word pinyin and identifies the character position without revealing Hanzi", () => {
    expect(writingCue({ hanzi: "学习", pinyin: "xuéxí", definitions: { en: "study" } }, "习")).toEqual({ pinyin: "xuéxí", meaning: "study", position: 2, length: 2 });
  });
  it("rejects absent, ambiguous or answer-leaking cues instead of inventing them", () => {
    expect(writingCue({ hanzi: "学习", pinyin: "xuéxí" }, "习")).toBeNull();
    expect(writingCue({ hanzi: "学", definitions: { en: "study" } }, "学")).toBeNull();
    expect(writingCue({ hanzi: "学", pinyin: "xué", definitions: { en: "学 = study" } }, "学")).toBeNull();
    expect(writingCue({ hanzi: "学", pinyin: "xué", definitions: { en: "study" } }, "习")).toBeNull();
  });
});

describe("navigation and compatible backups", () => {
  it("includes completed quizzes in the backup reminder and export baseline", async () => {
    const finishedAt = "2026-10-01T00:00:00.000Z";
    await db.quizResults.bulkPut(Array.from({ length: 10 }, (_, index) => ({
      id: `quiz-${index}`, mode: "choice" as const, chapters: [1], length: 10, lives: 3,
      score: 1000, correct: 10, answered: 10, bestStreak: 10, outcome: "cleared" as const,
      missedWordIds: [], finishedAt,
    })));
    const now = Date.parse("2026-10-15T00:00:00.000Z");
    expect(await readBackupStatus(db, now)).toMatchObject({ changed: 10, remind: true });
    await recordExportInitiated(new Date(now).toISOString());
    expect(await readBackupStatus(db, now)).toMatchObject({ changed: 0, remind: false });
  });

  it("accepts study destinations while rejecting external or malformed restore paths", () => {
    for (const path of ["/express/words/dc2-ec1/4?q=study", "/writing?character=学", "/review?kind=writing&mode=recall", "/lessons/15?view=source"]) expect(isStudyPath(path)).toBe(true);
    for (const path of ["//evil.example", "https://evil.example", "/express/../settings", "/express/%2e%2e/settings", "/writing\\evil", "/settings", "/lessons/99"]) expect(isStudyPath(path)).toBe(false);
    expect(resumeStudyHref("/express/words/dc2-ec1/4?q=study")).toBe("/express/words/dc2-ec1/4?q=study&resumeStudy=1");
  });
  it("roundtrips destinations, practice, paused cards, undo history and sessions", async () => {
    const at = new Date().toISOString();
    await enrollVocabulary(source, revision);
    await enrollWriting("习", source.id, revision);
    await db.studyDestinations.put({ id: "express", href: "/express/words/dc2-ec1/4", label: "Chapter 4", itemId: source.id, position: 1250, updatedAt: at });
    await db.collectionPractice.put({ id: "/express/words/dc2-ec1/4", entryIds: [source.id], revision, expressRevision: "b", answers: [], revealed: true, updatedAt: at });
    await rateCard(cardId, Rating.Good, { id: "current", cardIds: [cardId], completedIds: [], kind: "recognition", updatedAt: "" });
    await pauseCard(`character:${"习".codePointAt(0)?.toString(16)}:writing`, true);
    await recordExportInitiated(at);
    const backup = await exportData();
    expect(JSON.parse(backup).records.deviceState).toBeUndefined();
    const target = new LearningDatabase(`restore-${crypto.randomUUID()}`); databases.push(target);
    await importData(backup, target);
    for (const name of ["studyDestinations", "collectionPractice", "reviewSessions", "reviewCards", "reviewLogs"]) expect(await target.table(name).toArray()).toEqual(await db.table(name).toArray());
    expect(await target.deviceState.count()).toBe(0);
  });
  it("accepts older backups and rejects unsafe destinations before restoring anything", async () => {
    const backup = JSON.parse(await exportData());
    delete backup.records.studyDestinations; delete backup.records.collectionPractice; delete backup.records.reviewSessions;
    expect(() => parseBackup(JSON.stringify(backup))).not.toThrow();
    backup.records.studyDestinations = [{ id: "express", href: "https://evil.example", label: "Bad", position: 0, updatedAt: new Date().toISOString() }];
    await expect(importData(JSON.stringify(backup))).rejects.toThrow();
    expect(await db.studyDestinations.count()).toBe(0);
  });
  it("adds version-5 stores without replacing version-4 learner records", async () => {
    const name = `v4-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(4).stores({ lessonProgress: "&lessonId,lessonNumber,updatedAt", exerciseAttempts: "&id,exerciseId,createdAt", writingAttempts: "&id,character,completedAt", reviewCards: "&id,sourceItemId,due,kind", reviewLogs: "&id,cardId,reviewedAt", preferences: "&id", studyMarks: "&id" });
    await old.table("studyMarks").put({ id: source.id, flagged: true, studied: false, updatedAt: new Date().toISOString() });
    old.close();
    const migrated = new LearningDatabase(name); databases.push(migrated);
    expect((await migrated.studyMarks.get(source.id))?.flagged).toBe(true);
    expect(await migrated.collectionPractice.count()).toBe(0);
    expect(await migrated.reviewSessions.count()).toBe(0);
  });
  it("counts changed records, gates reminders, and resets the baseline only after an initiated export", async () => {
    const now = Date.now();
    for (let i = 1; i <= 10; i++) await db.studyMarks.put({ id: `dc2-ec1-l04-v${String(i).padStart(3, "0")}`, flagged: true, studied: false, updatedAt: new Date(now - 1000).toISOString() });
    expect(await readBackupStatus(db, now)).toMatchObject({ changed: 10, remind: true });
    await db.deviceState.put({ id: "backup", dismissedUntil: new Date(now + 1000).toISOString() });
    expect((await readBackupStatus(db, now)).remind).toBe(false);
    await recordExportInitiated(new Date(now).toISOString());
    expect(await readBackupStatus(db, now)).toMatchObject({ changed: 0, remind: false });
    expect(await db.studyMarks.count()).toBe(10);
  });
  it("counts changes in every learner table by instant, including second-precision timestamps", async () => {
    const exportedAt = "2026-10-15T00:00:00.500Z";
    const before = "2026-10-15T00:00:00Z";
    const after = "2026-10-15T00:00:00.900Z";
    await recordExportInitiated(exportedAt);
    await enrollVocabulary(source, revision);
    const card = (await db.reviewCards.get(cardId))!;
    await db.reviewCards.bulkPut([{ ...card, updatedAt: after }, { ...card, id: "vocab:old:recognition", updatedAt: before }]);
    await db.lessonProgress.put({ lessonId: "dc2-ec1-l04", lessonNumber: 4, lastSectionId: "dc2-ec1-l04-s01", completedSectionIds: [], updatedAt: "2026-10-15T00:00:01Z" });
    await db.exerciseAttempts.bulkPut([
      // An older attempt without updatedAt counts by createdAt.
      { id: crypto.randomUUID(), exerciseId: "dc2-ec1-l04-e01", answer: "", createdAt: after, completed: false, grading: "ungraded" },
      { id: crypto.randomUUID(), exerciseId: "dc2-ec1-l04-e01", answer: "", createdAt: before, updatedAt: after, completed: false, grading: "ungraded" },
      { id: crypto.randomUUID(), exerciseId: "dc2-ec1-l04-e01", answer: "", createdAt: after, updatedAt: before, completed: false, grading: "ungraded" },
    ]);
    await db.writingAttempts.put({ id: crypto.randomUUID(), character: "学", startedAt: before, completedAt: after, totalMistakes: 0, totalStrokes: 8, mode: "guided", hintCount: 0, completed: true });
    await db.studyMarks.put({ id: "dc2-ec1-l04-v003", studied: true, flagged: false, updatedAt: before });
    expect((await readBackupStatus(db, Date.parse(after))).changed).toBe(5);
  });
  it("keeps learner records when a version 6 database adds change indexes", async () => {
    const name = `test-backup-v6-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(6).stores({
      lessonProgress: "&lessonId,lessonNumber,updatedAt", exerciseAttempts: "&id,exerciseId,createdAt", writingAttempts: "&id,character,completedAt",
      reviewCards: "&id,sourceItemId,due,kind", reviewLogs: "&id,cardId,reviewedAt", preferences: "&id", studyMarks: "&id",
      studyDestinations: "&id,updatedAt", collectionPractice: "&id,updatedAt", reviewSessions: "&id", deviceState: "&id",
    });
    const mark = { id: "dc2-ec1-l04-v003", studied: true, flagged: false, updatedAt: new Date().toISOString() };
    await old.table("studyMarks").put(mark);
    old.close();
    const upgraded = new LearningDatabase(name);
    databases.push(upgraded);
    expect(await upgraded.studyMarks.get(mark.id)).toEqual(mark);
    expect((await readBackupStatus(upgraded)).changed).toBe(1);
  });
});
