"use client";
import Link from "next/link";

import { useLiveQuery } from "dexie-react-hooks";
import type { LessonSummary } from "@/lib/corpus/repository";
import { db } from "@/lib/storage/db.client";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { Icon } from "@/components/layout/Icon";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { studyStateClass } from "@/components/ui/class-names";
import { Button } from "@/components/ui/button";
import { ListCard } from "@/components/ui/list-card";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import {
  DevicePronunciationProvider,
  PronunciationNotice,
  SoundButton,
} from "@/components/express/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { lessonEntryClass, lessonRowClass } from "@/components/lessons/lesson-row-styles";
export function LessonCatalog({ lessons }: { lessons: LessonSummary[] }) {
  const lessonProgress = useLiveQuery(() => db.lessonProgress.toArray(), []);
  const { marks, isLoading: marksLoading, error: marksError, retry: retryStudyMarks } = useStudyMarks();
  const progressByLesson = new Map((lessonProgress ?? []).map((progress) => [progress.lessonId, progress]));
  const marksLoadingState = lessonProgress === undefined || marksLoading;
  const marksUnavailable = marksLoadingState || Boolean(marksError);
  return (
    <DevicePronunciationProvider scope="lesson-catalog">
      <div aria-busy={marksLoadingState}>
        <PronunciationNotice />
        {marksError ? (
          <Alert variant="error">
            {marksError}{" "}
            <Button type="button" size="sm" variant="secondary" onClick={retryStudyMarks}>
              Retry saved marks
            </Button>
          </Alert>
        ) : marksLoadingState ? (
          <p className="text-(length:--type-label) text-muted-foreground" role="status">
            Loading saved study marks…
          </p>
        ) : null}
        {lessons.map((lesson) => {
          const sectionPrefix = `${lesson.id}-s`;
          const studiedCount =
            progressByLesson.get(lesson.id)?.completedSectionIds.filter((id) => id.startsWith(sectionPrefix))
              .length ?? 0;
          const flaggedCount = Object.values(marks).filter(
            (mark) => mark.flagged && mark.id.startsWith(sectionPrefix),
          ).length;

          return (
            <ListCard
              className={lessonEntryClass}
              key={lesson.id}
              started={studiedCount > 0 && !marksUnavailable}
            >
              <Link className={lessonRowClass} href={`/lessons/${lesson.lesson_number}`}>
                <div className="min-w-0 flex-1">
                  <div className="zh font-medium!" lang="zh-Hans">
                    {lesson.title.zh}
                  </div>
                  {lesson.title.pinyin ? (
                    <div className="pinyin">
                      <PinyinText>{lesson.title.pinyin}</PinyinText>
                    </div>
                  ) : null}
                  <div className="text-(length:--type-label) text-muted-foreground">
                    <span className="mr-2 border-r border-border pr-2 font-semibold tabular-nums text-primary">
                      Lesson {lesson.lesson_number}
                    </span>
                    {lesson.title.en ?? "English title not supplied"}
                  </div>
                  {lesson.extraction.status !== "completed" ? (
                    <Badge variant="secondary" className="status status-warning">
                      Extraction {lesson.extraction.status.replaceAll("_", " ")}
                    </Badge>
                  ) : null}
                  {!marksUnavailable ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge
                        variant="secondary"
                        className={cn(studyStateClass, "study-state")}
                        data-state={studiedCount ? "perfect" : "neutral"}
                      >
                        {studiedCount
                          ? `${studiedCount} section${studiedCount === 1 ? "" : "s"} studied`
                          : "No sections studied"}
                      </Badge>
                      {flaggedCount ? (
                        <Badge
                          variant="secondary"
                          className={cn(studyStateClass, "study-state study-flagged")}
                          data-state="practiced"
                        >
                          {flaggedCount} flagged
                        </Badge>
                      ) : null}
                      <Badge
                        variant="secondary"
                        className={cn(studyStateClass, "study-state")}
                        data-state="neutral"
                      >
                        {lesson.vocabularyCount} words
                      </Badge>
                    </div>
                  ) : null}
                </div>
                <Icon name="arrow" />
              </Link>
              {lesson.title.zh && <SoundButton id={`catalog-title:${lesson.id}`} hanzi={lesson.title.zh} />}
            </ListCard>
          );
        })}
      </div>
    </DevicePronunciationProvider>
  );
}
