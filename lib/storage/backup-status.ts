"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type LearningDatabase } from "./db.client";

const WEEK = 7 * 24 * 60 * 60 * 1000;

export async function readBackupStatus(database: LearningDatabase = db, now = Date.now()) {
  return database.transaction("r", [database.deviceState, database.lessonProgress, database.exerciseAttempts, database.writingAttempts, database.reviewLogs, database.reviewCards, database.studyMarks, database.collectionPractice], async () => {
    const [state, lessons, exercises, writing, reviews, cards, marks, practice] = await Promise.all([
      database.deviceState.get("backup"), database.lessonProgress.toArray(), database.exerciseAttempts.toArray(),
      database.writingAttempts.toArray(), database.reviewLogs.toArray(), database.reviewCards.toArray(), database.studyMarks.toArray(), database.collectionPractice.toArray(),
    ]);
    const since = state?.lastExportAt ? Date.parse(state.lastExportAt) : 0;
    const dates = [...lessons.map((entry) => entry.updatedAt), ...exercises.map((entry) => entry.updatedAt ?? entry.createdAt),
      ...writing.map((entry) => entry.completedAt), ...reviews.map((entry) => entry.reviewedAt),
      ...cards.map((entry) => entry.updatedAt), ...marks.map((entry) => entry.updatedAt), ...practice.map((entry) => entry.updatedAt)];
    const changed = dates.filter((date) => date && Date.parse(date) > since).length;
    return {
      lastExportAt: state?.lastExportAt,
      changed,
      remind: changed >= 10 && now - since >= WEEK && now >= Date.parse(state?.dismissedUntil ?? "1970-01-01T00:00:00Z"),
    };
  });
}

export function useBackupStatus() {
  return useLiveQuery(async () => {
    try { return await readBackupStatus(); }
    catch { return null; }
  }, []);
}

export async function recordExportInitiated(at: string, database: LearningDatabase = db) {
  await database.deviceState.put({ id: "backup", lastExportAt: at });
}

export async function dismissBackupReminder() {
  const state = await db.deviceState.get("backup");
  await db.deviceState.put({ ...state, id: "backup", dismissedUntil: new Date(Date.now() + WEEK).toISOString() });
}
