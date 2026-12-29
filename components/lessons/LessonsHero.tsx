"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import type { LessonSummary } from "@/lib/corpus/repository";
import { flattenPublishedLessons, type LessonLevelGroup } from "@/lib/lessons/hsk-levels";
import { isHiddenSectionId } from "@/lib/lessons/hidden-sections";
import { db } from "@/lib/storage/db.client";
import { Icon } from "@/components/layout/Icon";
import { NightPanel } from "@/components/ui/night-panel";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { lessonPath } from "@/lib/corpus/ids";
import { lessonLabel } from "@/lib/lessons/books";

const statClass = "text-(length:--type-title-compact) text-gold tabular-nums";

type LessonsHeroProps = {
  lessons?: LessonSummary[];
  levels?: LessonLevelGroup[];
};

/** Night-stage summary of saved textbook progress with one way back in. */
export function LessonsHero({ lessons, levels }: LessonsHeroProps) {
  const t = useT();
  const activeLessons = levels ? flattenPublishedLessons(levels) : (lessons ?? []);
  const publishedLevels = levels?.filter((level) => level.status === "published") ?? [];
  const progress = useLiveQuery(async () => {
    try {
      return await db.lessonProgress.toArray();
    } catch {
      // Progress is a summary only; the lesson list below stays usable without it.
      return null;
    }
  }, []);
  const studiedBy = new Map<string, number>();
  for (const entry of progress ?? []) {
    const prefix = `${entry.lessonId}-s`;
    studiedBy.set(entry.lessonId, entry.completedSectionIds.filter((id) => id.startsWith(prefix) && !isHiddenSectionId(id)).length);
  }
  const started = activeLessons.filter((lesson) => (studiedBy.get(lesson.id) ?? 0) > 0);
  const sections = [...studiedBy.values()].reduce((sum, count) => sum + count, 0);
  const latest = [...(progress ?? [])].sort((a, b) =>
    String(b.updatedAt).localeCompare(String(a.updatedAt)),
  )[0];
  const resume = activeLessons.find((lesson) => lesson.id === latest?.lessonId);
  const target = resume ?? activeLessons[0];
  return (
    <NightPanel
      className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-5"
      aria-labelledby="lessons-hero-title"
    >
      <div>
        <h1 id="lessons-hero-title" className="mt-0 mb-1">
          <T>Your lessons</T>
        </h1>
        {publishedLevels.length === 1 && publishedLevels[0].books.length === 1 ? (
          <p className="m-0 text-on-night-muted">
            {t("HSK {level}", { level: publishedLevels[0].hskLevel })} · {publishedLevels[0].books[0].title.en}
          </p>
        ) : publishedLevels.length > 0 ? (
          <p className="m-0 text-on-night-muted">
            {t("{count} HSK levels available", { count: publishedLevels.length })}
          </p>
        ) : (
          <p className="m-0 text-on-night-muted">
            <T>Developing Chinese · Elementary Comprehensive Course 1</T>
          </p>
        )}
        {progress && (started.length > 0 || sections > 0) ? (
          <ul
            className="mt-4 mb-0 flex list-none flex-wrap gap-x-[22px] gap-y-1 p-0 text-(length:--type-label) text-on-night-muted"
            aria-label={t("Saved progress")}
          >
            <li>
              <T strong={statClass} params={{ started: started.length, total: activeLessons.length }}>{"**{started}** of {total} lessons started"}</T>
            </li>
            <li>
              <T strong={statClass} params={{ count: sections }}>{sections === 1 ? "**{count}** section studied" : "**{count}** sections studied"}</T>
            </li>
          </ul>
        ) : null}
      </div>
      {target ? (
        <Button
          asChild
          data-tone="gold"
          size="lg"
          className="flex-none max-[520px]:w-full max-[520px]:justify-between!"
        >
          <Link prefetch href={`${lessonPath(target.id)}${resume ? "?resume=1" : ""}`}>
            {t(resume ? "Continue {lesson}" : "Start {lesson}", { lesson: lessonLabel(t, target.id) })}
            <Icon name="arrow" />
          </Link>
        </Button>
      ) : null}
    </NightPanel>
  );
}
