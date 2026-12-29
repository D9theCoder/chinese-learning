"use client";
import { isHiddenSectionId } from "@/lib/lessons/hidden-sections";
import type { LessonLevelGroup } from "@/lib/lessons/hsk-levels";
import { useT } from "@/lib/i18n/LanguageProvider";

import { useLiveQuery } from "dexie-react-hooks";
import type { LessonSummary } from "@/lib/corpus/repository";
import { db } from "@/lib/storage/db.client";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { Icon } from "@/components/layout/Icon";
import { StatusMark } from "@/components/ui/status-mark";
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
import { T } from "@/components/ui/T";
import { lessonPath } from "@/lib/corpus/ids";
import { lessonLabel } from "@/lib/lessons/books";

type LessonCatalogProps = {
  lessons?: LessonSummary[];
  levels?: LessonLevelGroup[];
};

type LockedLevel = Extract<LessonLevelGroup, { status: "locked" }>;
type LevelSectionRun =
  | { kind: "published"; level: Extract<LessonLevelGroup, { status: "published" }> }
  | { kind: "locked-run"; levels: LockedLevel[] };

function groupLevelRuns(levels: readonly LessonLevelGroup[]): LevelSectionRun[] {
  const runs: LevelSectionRun[] = [];
  for (const level of levels) {
    if (level.status === "published") {
      runs.push({ kind: "published", level });
    } else {
      const previous = runs.at(-1);
      if (previous?.kind === "locked-run") previous.levels.push(level);
      else runs.push({ kind: "locked-run", levels: [level] });
    }
  }
  return runs;
}

export function LessonCatalog({ lessons, levels }: LessonCatalogProps) {
  const t = useT();
  const lessonProgress = useLiveQuery(() => db.lessonProgress.toArray(), []);
  const { marks, isLoading: marksLoading, error: marksError, retry: retryStudyMarks } = useStudyMarks();
  const progressByLesson = new Map((lessonProgress ?? []).map((progress) => [progress.lessonId, progress]));
  const marksLoadingState = lessonProgress === undefined || marksLoading;
  const marksUnavailable = marksLoadingState || Boolean(marksError);
  const publishedLevels = levels?.filter((level) => level.status === "published") ?? [];

  function renderLesson(lesson: LessonSummary) {
    const sectionPrefix = `${lesson.id}-s`;
    const studiedCount =
      progressByLesson.get(lesson.id)?.completedSectionIds.filter((id) => id.startsWith(sectionPrefix) && !isHiddenSectionId(id))
        .length ?? 0;
    const flaggedCount = Object.values(marks).filter(
      (mark) => mark.flagged && mark.id.startsWith(sectionPrefix),
    ).length;

    return (
      <LessonEntry
        key={lesson.id}
        started={studiedCount > 0 && !marksUnavailable}
      >
        <LessonRow href={lessonPath(lesson.id)}>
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
                {levels ? t("Lesson {number}", { number: lesson.lesson_number }) : lessonLabel(t, lesson.id)}
              </span>
              {lesson.title.en ?? t("English title not supplied")}
            </div>
            {lesson.extraction.status !== "completed" ? (
              <StatusMark state="partial" className="mt-1">
                {t("Extraction {status}", { status: lesson.extraction.status.replaceAll("_", " ") })}
              </StatusMark>
            ) : null}
            {!marksUnavailable ? (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-(length:--type-label) text-muted-foreground">
                {studiedCount ? (
                  <StatusMark state="done">
                    {t(studiedCount === 1 ? "{count} section studied" : "{count} sections studied", { count: studiedCount })}
                  </StatusMark>
                ) : null}
                {flaggedCount ? (
                  <StatusMark state="flagged">{t("{count} flagged", { count: flaggedCount })}</StatusMark>
                ) : null}
                <span className="tabular-nums">
                  <T params={{ count: lesson.vocabularyCount }}>{"{count} words"}</T>
                </span>
              </div>
            ) : null}
          </div>
          <Icon name="arrow" className={lessonRowArrowClass} />
        </LessonRow>
        {lesson.title.zh && <SoundButton id={`catalog-title:${lesson.id}`} hanzi={lesson.title.zh} />}
      </LessonEntry>
    );
  }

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
        {publishedLevels.length > 1 ? (
          <nav aria-label={t("HSK levels")} className="flex flex-wrap gap-2">
            {publishedLevels.map((level) => (
              <Button key={level.id} asChild variant="secondary" size="sm">
                <a href={`#hsk-level-${level.hskLevel}`}>{t("HSK {level}", { level: level.hskLevel })}</a>
              </Button>
            ))}
          </nav>
        ) : null}
        {levels ? (
          groupLevelRuns(levels).map((run, runIndex) => {
            if (run.kind === "published") {
              const { level } = run;
              const headingId = `hsk-level-${level.hskLevel}`;
              const totalLessons = level.books.reduce((sum, book) => sum + book.lessons.length, 0);
              return (
                <section key={level.id} aria-labelledby={headingId} className="mt-4 mb-8">
                  <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
                    <h2 id={headingId} className="m-0 scroll-mt-24">
                      {t("HSK {level}", { level: level.hskLevel })}
                    </h2>
                    <span className="text-(length:--type-label) text-muted-foreground tabular-nums">
                      {t(totalLessons === 1 ? "{count} lesson" : "{count} lessons", { count: totalLessons })}
                    </span>
                  </div>
                  {level.books.map((book) => (
                    <div key={book.id} className="mb-6 last:mb-0">
                      <div className="mb-3">
                        <h3 className="m-0 text-(length:--type-subheading) font-semibold text-foreground">
                          {book.title.en}
                        </h3>
                        {book.title.zh ? (
                          <p className="mt-0.5 mb-0 text-(length:--type-label) text-muted-foreground" lang="zh-Hans">
                            {book.title.zh}
                          </p>
                        ) : null}
                      </div>
                      {book.lessons.map(renderLesson)}
                      {book.appendices?.length ? (
                        <>
                          <div className="mt-7 mb-1.5 flex flex-wrap items-center justify-between gap-3">
                            <h3 className="m-0 text-(length:--type-title)">{t("Appendices")}</h3>
                          </div>
                          {book.appendices.map((appendix) => (
                            <LessonEntry key={appendix.id}>
                              <LessonRow href={`/appendices/${appendix.id}`}>
                                <div className="min-w-0 flex-1">
                                  <div lang="zh-Hans">{appendix.title}</div>
                                  {appendix.completeness === "partial" ? (
                                    <>
                                      <StatusMark state="partial">{appendix.completeness}</StatusMark>
                                      <p className="text-(length:--type-label) text-muted-foreground">
                                        {t("The source includes the beginning of this summary.")}
                                      </p>
                                    </>
                                  ) : null}
                                </div>
                                <Icon name="arrow" className={lessonRowArrowClass} />
                              </LessonRow>
                            </LessonEntry>
                          ))}
                        </>
                      ) : null}
                    </div>
                  ))}
                </section>
              );
            }

            const headingId = `later-hsk-levels-${runIndex}`;
            return (
              <section key={headingId} aria-labelledby={headingId} className="mt-8">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
                  <h2 id={headingId} className="m-0">
                    {t("Later HSK levels")}
                  </h2>
                  <span className="text-(length:--type-label) text-muted-foreground tabular-nums">
                    {t(run.levels.length === 1 ? "{count} level" : "{count} levels", { count: run.levels.length })}
                  </span>
                </div>
                <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2" aria-labelledby={headingId}>
                  {run.levels.map((level) => (
                    <li
                      key={level.id}
                      aria-label={t("HSK {level}: locked, coming later", { level: level.hskLevel })}
                      data-locked-level={level.id}
                      className="flex min-h-[72px] items-center gap-4 rounded-(--radius) border border-dashed border-border bg-muted px-[22px] py-4"
                    >
                      <div className="grid min-w-0 gap-0.5">
                        <span className="text-(length:--type-subheading) font-[650] text-foreground tabular-nums">
                          {t("HSK {level}", { level: level.hskLevel })}
                        </span>
                        <span className="text-(length:--type-label) text-muted-foreground">
                          {t("Coming later")}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        ) : (
          (lessons ?? []).map(renderLesson)
        )}
      </div>
    </DevicePronunciationProvider>
  );
}
