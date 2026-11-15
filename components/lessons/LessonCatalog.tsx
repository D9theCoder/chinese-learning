"use client";
import { Seal } from "@/components/ui/seal";
import { useT } from "@/lib/i18n/LanguageProvider";

import { useLiveQuery } from "dexie-react-hooks";
import type { LessonSummary } from "@/lib/corpus/repository";
import { db } from "@/lib/storage/db.client";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { Icon } from "@/components/layout/Icon";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import {
  DevicePronunciationProvider,
  PronunciationNotice,
  SoundButton,
} from "@/components/pronunciation/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { HanziCells } from "@/components/ui/hanzi-cells";
import { LessonEntry, LessonRow, lessonRowArrowClass } from "@/components/lessons/LessonRow";
import { studyState } from "@/components/ui/study-state";
import { T } from "@/components/ui/T";
export function LessonCatalog({ lessons }: { lessons: LessonSummary[] }) {
  const t = useT();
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
            {t(marksError)}{" "}
            <Button type="button" size="sm" variant="secondary" onClick={retryStudyMarks}>
              {t("Retry saved marks")}
            </Button>
          </Alert>
        ) : marksLoadingState ? (
          <p className="text-(length:--type-label) text-muted-foreground" role="status">
            {t("Loading saved study marks…")}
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
            <LessonEntry
              key={lesson.id}
              started={studiedCount > 0 && !marksUnavailable}
            >
              <LessonRow href={`/lessons/${lesson.lesson_number}`}>
                <div className="min-w-0 flex-1">
                  <div className="zh mb-1.5!">
                    <HanziCells text={lesson.title.zh} />
                  </div>
                  {lesson.title.pinyin ? (
                    <div className="pinyin">
                      <PinyinText>{lesson.title.pinyin}</PinyinText>
                    </div>
                  ) : null}
                  <div className="text-(length:--type-label) text-muted-foreground">
                    <span className="mr-2 border-r border-border pr-2 font-semibold tabular-nums text-primary">
                      {t("Lesson {number}", { number: lesson.lesson_number })}
                    </span>
                    {lesson.title.en ?? t("English title not supplied")}
                  </div>
                  {lesson.extraction.status !== "completed" ? (
                    <Badge variant="secondary" className="status status-warning">
                      {t("Extraction {status}", { status: lesson.extraction.status.replaceAll("_", " ") })}
                    </Badge>
                  ) : null}
                  {!marksUnavailable ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {studiedCount ? (
                        <>
                          <Seal data-size="sm" />
                          <Badge variant="secondary" className={cn(studyState(), "study-state")} data-state="perfect">
                            {t(studiedCount === 1 ? "{count} section studied" : "{count} sections studied", { count: studiedCount })}
                          </Badge>
                        </>
                      ) : null}
                      {flaggedCount ? (
                        <Badge
                          variant="secondary"
                          className={cn(studyState(), "study-state study-flagged")}
                          data-state="practiced"
                        >
                          {t("{count} flagged", { count: flaggedCount })}
                        </Badge>
                      ) : null}
                      <Badge
                        variant="secondary"
                        className={cn(studyState(), "study-state")}
                        data-state="neutral"
                      >
                        <T params={{ count: lesson.vocabularyCount }}>{"{count} words"}</T>
                      </Badge>
                    </div>
                  ) : null}
                </div>
                <Icon name="arrow" className={lessonRowArrowClass} />
              </LessonRow>
              {lesson.title.zh && <SoundButton id={`catalog-title:${lesson.id}`} hanzi={lesson.title.zh} />}
            </LessonEntry>
          );
        })}
      </div>
    </DevicePronunciationProvider>
  );
}
