"use client";

import Link from "next/link";
import { ChevronRightIcon } from "@/components/icons";
import { useLiveQuery } from "dexie-react-hooks";
import { HanziCells } from "@/components/ui/hanzi-cells";
import { PinyinText } from "@/components/ui/pinyin-text";
import { Seal } from "@/components/ui/seal";
import { StudyAlert } from "@/components/ui/study-alert";
import { T } from "@/components/ui/T";
import { text } from "@/lib/corpus/content";
import { expressUrl } from "@/lib/express/routes";
import type { ExpressLessonsList } from "@/lib/express/types";
import { useT } from "@/lib/i18n/LanguageProvider";
import { db } from "@/lib/storage/db.client";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import {
  ExpressLoading,
  ExpressMenu,
  Failure,
  PageHeading,
  expressMenuCopyClass,
  expressMenuTitleClass,
} from "./express-shared";
import { useResource } from "./use-resource";

const lessonRowLinkClass =
  "flex min-h-22 items-center justify-between gap-4 py-5 px-(--express-menu-inset) no-underline border-b border-b-vocabulary-border transition-colors duration-(--motion-feedback) ease-(--motion-ease-out) last:border-b-0 hover:bg-vocabulary-hover focus-visible:outline-offset-[-5px] active:[transform:scale(0.98)] max-xs:gap-2.5";

/** Numeric index of textbook lessons inside Express Learn. */
export function ExpressLessons() {
  const t = useT();
  const resource = useResource<ExpressLessonsList>(expressUrl({ kind: "lessons" }));
  const value = resource.value?.data;
  useScrollMemory(Boolean(value));

  const progressMap = useLiveQuery(async () => {
    try {
      const rows = await db.lessonProgress.toArray();
      return new Map(rows.map((row) => [row.lessonId, row.completedSectionIds]));
    } catch {
      return "unavailable" as const;
    }
  }, []);

  const lessons = value ? [...value.lessons].sort((a, b) => a.lessonNumber - b.lessonNumber) : [];

  return (
    <>
      <PageHeading
        title={t("By lesson")}
        description={t("Play each lesson one step at a time: vocabulary, dialogue, grammar, and interactive exercises.")}
        back={{ href: "/express", label: t("Express Learn") }}
      />
      {progressMap === "unavailable" ? (
        <StudyAlert variant="error">
          <T>Saved lesson progress could not be read. You can still practice any lesson.</T>
        </StudyAlert>
      ) : null}
      {resource.error ? (
        <Failure message={resource.error} retry={resource.retry} />
      ) : !value ? (
        <ExpressLoading />
      ) : (
        <ExpressMenu>
          {lessons.map((lesson) => {
            const studiedIds =
              progressMap && progressMap !== "unavailable" ? (progressMap.get(lesson.lessonId) ?? []) : [];
            const coreSet = new Set(lesson.coreSectionIds);
            const coreStudied = studiedIds.filter((id) => coreSet.has(id)).length;
            const totalCore = lesson.coreSectionIds.length;
            const allCoreStudied = totalCore > 0 && coreStudied >= totalCore;
            const zhTitle = text(lesson.title.zh);
            const pyTitle = text(lesson.title.pinyin);
            const enTitle = text(lesson.title.en);

            return (
              <Link
                key={lesson.lessonId}
                href={`/express/lessons/${lesson.lessonNumber}`}
                className={lessonRowLinkClass}
              >
                <span className={expressMenuCopyClass}>
                  <span className="flex flex-wrap items-center gap-2.5">
                    <span className={expressMenuTitleClass}>
                      <T params={{ number: lesson.lessonNumber }}>{"Lesson {number}"}</T>
                    </span>
                    {allCoreStudied ? <Seal data-size="sm" /> : null}
                  </span>
                  {zhTitle ? (
                    <span className="block text-(length:--type-section) mt-1">
                      <HanziCells text={zhTitle} />
                    </span>
                  ) : null}
                  <span className="block express-menu-description mt-1">
                    {pyTitle ? (
                      <span className="pinyin mr-2">
                        <PinyinText>{pyTitle}</PinyinText>
                      </span>
                    ) : null}
                    {enTitle ? <span className="meaning">{enTitle}</span> : null}
                  </span>
                  <span className="text-muted-foreground text-(length:--type-label) mt-1 tabular-nums">
                    {coreStudied > 0 ? (
                      <>
                        <T params={{ done: coreStudied, total: totalCore }}>
                          {"{done} of {total} sections studied"}
                        </T>
                        {" · "}
                      </>
                    ) : null}
                    {lesson.wordCount === 1
                      ? t("{count} word", { count: lesson.wordCount })
                      : t("{count} words", { count: lesson.wordCount })}
                    {" · "}
                    {lesson.exerciseCount === 1
                      ? t("{count} exercise", { count: lesson.exerciseCount })
                      : t("{count} exercises", { count: lesson.exerciseCount })}
                  </span>
                </span>
                <ChevronRightIcon size={20} className="shrink-0 text-primary" aria-hidden="true" />
              </Link>
            );
          })}
        </ExpressMenu>
      )}
    </>
  );
}
