"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import { db, type LearningDatabase, type StudyMark } from "@/lib/storage/db.client";
import { isStudyMarkId } from "./ids";

export type StudyMarkField = "studied" | "flagged";
export type StudyMarkState = {
  id: string;
  studied: boolean;
  flagged: boolean;
  updatedAt?: string;
};
export type StudyMarks = Record<string, StudyMarkState>;

/** Watches marks for selected IDs, using primary-key bulk lookup when scoped. */
export function useStudyMarks(ids?: readonly string[]) {
  const queryKey = ids === undefined ? undefined : JSON.stringify([...new Set(ids)]);
  const [retryKey, setRetryKey] = useState(0);
  const result = useLiveQuery(
    async () => {
      try {
        if (queryKey === undefined)
          return { records: await db.studyMarks.toArray() };
        const requested = JSON.parse(queryKey) as string[];
        if (!requested.length) return { records: [] as (StudyMark | undefined)[] };
        return { records: await db.studyMarks.bulkGet(requested) };
      } catch {
        return {
          records: [] as (StudyMark | undefined)[],
          error:
            "Saved study marks could not be read. Check that this browser allows site data, then retry.",
        };
      }
    },
    [queryKey, retryKey],
  );

  // The same object until the stored marks change, so memoised lists can rely on it.
  const marks = useMemo(() => {
    const requested = queryKey === undefined ? undefined : (JSON.parse(queryKey) as string[]);
    const marks: StudyMarks = {};
    for (const id of requested ?? []) marks[id] = { id, studied: false, flagged: false };
    for (const record of result?.records ?? []) {
      if (record) marks[record.id] = record;
    }
    return marks;
  }, [queryKey, result]);
  return {
    marks,
    isLoading: result === undefined,
    error: result?.error,
    retry: () => setRetryKey((value) => value + 1),
  };
}

/**
 * Atomically flips one mark field and resolves only after IndexedDB commits.
 * The live hook then reflects the committed value for rendering.
 */
export async function toggleStudyMark(
  id: string,
  field: StudyMarkField,
  database: LearningDatabase = db,
): Promise<StudyMark> {
  if (!isStudyMarkId(id)) throw new TypeError("Invalid study mark ID");
  return database.transaction("rw", database.studyMarks, async () => {
    const existing = await database.studyMarks.get(id);
    const next: StudyMark = {
      id,
      studied: existing?.studied ?? false,
      flagged: existing?.flagged ?? false,
      updatedAt: new Date().toISOString(),
    };
    next[field] = !next[field];
    await database.studyMarks.put(next);
    return next;
  });
}
