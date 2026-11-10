"use client";

import { useCallback } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";

type ProgressLesson = Pick<LessonCorpus, "id" | "lesson_number">;

/**
 * Watches only this lesson's progress record and writes reading position.
 * The query returns a wrapper object so a still-loading query (`undefined`)
 * stays distinguishable from a loaded lesson without a saved record.
 */
export function useLessonProgress(lesson: ProgressLesson) {
  const live = useLiveQuery(
    async () => ({ record: await db.lessonProgress.get(lesson.id) }),
    [lesson.id],
  );
  /** Records the last visited section, optionally toggling it as studied. */
  const writeProgress = useCallback(
    (id: string, toggleStudied = false) =>
      db.transaction("rw", db.lessonProgress, async () => {
        const existing = await db.lessonProgress.get(lesson.id);
        const studied = new Set(existing?.completedSectionIds ?? []);
        if (toggleStudied) {
          if (studied.has(id)) studied.delete(id);
          else studied.add(id);
        }
        await db.lessonProgress.put({
          lessonId: lesson.id,
          lessonNumber: lesson.lesson_number,
          lastSectionId: id,
          completedSectionIds: [...studied],
          updatedAt: new Date().toISOString(),
        });
      }),
    [lesson.id, lesson.lesson_number],
  );
  return {
    progress: live?.record,
    progressLoading: live === undefined,
    writeProgress,
  };
}
