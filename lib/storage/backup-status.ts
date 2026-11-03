"use client";
import type { Table } from "dexie";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type LearningDatabase } from "./db.client";

const WEEK = 7 * 24 * 60 * 60 * 1000;

type TimestampedTable = Table<Record<string, unknown>, unknown>;

/**
 * Counts rows whose timestamp is after `since`, reading only the index range
 * from that second onward. Stored ISO strings may omit milliseconds, so the
 * range starts at the whole second and each candidate is compared by instant.
 */
function countChangedSince(
  table: TimestampedTable,
  field: string,
  since: number,
  include: (row: Record<string, unknown>) => boolean = () => true,
) {
  if (Number.isNaN(since)) return Promise.resolve(0);
  const from = new Date(Math.floor(since / 1000) * 1000).toISOString().slice(0, 19);
  return table
    .where(field)
    .aboveOrEqual(from)
    .filter((row) => include(row) && Date.parse(String(row[field])) > since)
    .count();
}

export async function readBackupStatus(database: LearningDatabase = db, now = Date.now()) {
  return database.transaction("r", [database.deviceState, database.lessonProgress, database.exerciseAttempts, database.writingAttempts, database.reviewLogs, database.reviewCards, database.studyMarks, database.collectionPractice, database.quizResults], async () => {
    const state = await database.deviceState.get("backup");
    const since = state?.lastExportAt ? Date.parse(state.lastExportAt) : 0;
    const table = (value: Table) => value as unknown as TimestampedTable;
    const counts = await Promise.all([
      countChangedSince(table(database.lessonProgress), "updatedAt", since),
      // Older attempts have no updatedAt; their createdAt stands in.
      countChangedSince(table(database.exerciseAttempts), "updatedAt", since),
      countChangedSince(table(database.exerciseAttempts), "createdAt", since, (row) => !row.updatedAt),
      countChangedSince(table(database.writingAttempts), "completedAt", since),
      countChangedSince(table(database.reviewLogs), "reviewedAt", since),
      countChangedSince(table(database.reviewCards), "updatedAt", since),
      countChangedSince(table(database.studyMarks), "updatedAt", since),
      countChangedSince(table(database.collectionPractice), "updatedAt", since),
      countChangedSince(table(database.quizResults), "finishedAt", since),
    ]);
    const changed = counts.reduce((total, count) => total + count, 0);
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
