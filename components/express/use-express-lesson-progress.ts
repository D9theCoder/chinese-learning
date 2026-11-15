"use client";

import { useCallback } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";

/**
 * Watches and writes canonical `db.lessonProgress` for one lesson under
 * `lesson.id` and canonical `section.id` values, matching the Lessons reader.
 */
export function useExpressLessonProgress(lesson: { id: string; lesson_number: number } | null) {
  const lessonId = lesson?.id ?? "";
  const lessonNumber = lesson?.lesson_number ?? 0;

  const live = useLiveQuery(
    async () => (lessonId ? { record: await db.lessonProgress.get(lessonId) } : { record: undefined }),
    [lessonId],
  );

  const writeProgress = useCallback(
    async (sectionId: string, toggleStudied = false) => {
      if (!lessonId) return;
      await db.transaction("rw", db.lessonProgress, async () => {
        const existing = await db.lessonProgress.get(lessonId);
        const studied = new Set(existing?.completedSectionIds ?? []);
        if (toggleStudied) {
          if (studied.has(sectionId)) studied.delete(sectionId);
          else studied.add(sectionId);
        }
        await db.lessonProgress.put({
          lessonId,
          lessonNumber,
          lastSectionId: sectionId,
          completedSectionIds: [...studied],
          updatedAt: new Date().toISOString(),
        });
      });
    },
    [lessonId, lessonNumber],
  );

  return {
    progress: live?.record,
    progressLoading: live === undefined,
    writeProgress,
  };
}
