"use client";

import { useLiveQuery } from "dexie-react-hooks";
import type { LessonSummary } from "@/lib/corpus/repository";
import { db } from "@/lib/storage/db.client";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { Icon } from "@/components/layout/Icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
export function LessonCatalog({
  lessons,
  limit,
}: {
  lessons: LessonSummary[];
  limit?: number;
}) {
  const lessonProgress = useLiveQuery(() => db.lessonProgress.toArray(), []);
  const {
    marks,
    isLoading: marksLoading,
    error: marksError,
    retry: retryStudyMarks,
  } = useStudyMarks();
  const progressByLesson = new Map(
    (lessonProgress ?? []).map((progress) => [progress.lessonId, progress]),
  );
  const marksLoadingState = lessonProgress === undefined || marksLoading;
  const marksUnavailable = marksLoadingState || Boolean(marksError);
  const visibleLessons = limit ? lessons.slice(0, limit) : lessons;

  return (
    <div aria-busy={marksLoadingState}>
      {marksError ? (
        <Alert variant="error">
          {marksError}{" "}
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={retryStudyMarks}
          >
            Retry saved marks
          </Button>
        </Alert>
      ) : marksLoadingState ? (
        <p className="small muted" role="status">
          Loading saved study marks…
        </p>
      ) : null}
      {visibleLessons.map((lesson) => {
        const sectionPrefix = `${lesson.id}-s`;
        const studiedCount =
          progressByLesson
            .get(lesson.id)
            ?.completedSectionIds.filter((id) => id.startsWith(sectionPrefix))
            .length ?? 0;
        const flaggedCount = Object.values(marks).filter(
          (mark) => mark.flagged && mark.id.startsWith(sectionPrefix),
        ).length;

        return (
          <a
            className="lesson-row"
            href={`/lessons/${lesson.lesson_number}`}
            key={lesson.id}
          >
            <span className="lesson-number">{lesson.lesson_number}</span>
            <div className="lesson-row-body">
              <div className="zh" lang="zh-Hans">
                {lesson.title.zh}
              </div>
              <div className="small">
                {lesson.title.en ?? "English title not supplied"}
              </div>
              {lesson.extraction.status !== "completed" ? (
                <Badge variant="secondary" className="status status-warning">
                  Extraction {lesson.extraction.status.replaceAll("_", " ")}
                </Badge>
              ) : null}
              {!marksUnavailable ? (
                <div className="lesson-row-progress">
                  <Badge
                    variant="secondary"
                    className="study-state"
                    data-state={studiedCount ? "perfect" : "neutral"}
                  >
                    {studiedCount
                      ? `${studiedCount} section${studiedCount === 1 ? "" : "s"} studied`
                      : "No sections studied"}
                  </Badge>
                  {flaggedCount ? (
                    <Badge
                      variant="secondary"
                      className="study-state study-flagged"
                      data-state="practiced"
                    >
                      {flaggedCount} flagged
                    </Badge>
                  ) : null}
                </div>
              ) : null}
            </div>
            <Icon name="arrow" />
          </a>
        );
      })}
    </div>
  );
}
