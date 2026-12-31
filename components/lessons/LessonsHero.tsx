"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { flattenPublishedLessons, type LessonLevelGroup } from "@/lib/lessons/hsk-levels";
import { studiedSectionCount } from "@/lib/lessons/hidden-sections";
import { db } from "@/lib/storage/db.client";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { lessonPath } from "@/lib/corpus/ids";
import { lessonLabel } from "@/lib/lessons/books";
import { LessonCover } from "./LessonCover";

/** Saved textbook progress, and the one way back in. */
export function LessonsHero({ levels }: { levels: LessonLevelGroup[] }) {
  const t = useT();
  const activeLessons = flattenPublishedLessons(levels);
  const publishedLevels = levels.filter((level) => level.status === "published");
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
    studiedBy.set(entry.lessonId, studiedSectionCount(entry.lessonId, entry.completedSectionIds));
  }
  const started = activeLessons.filter((lesson) => (studiedBy.get(lesson.id) ?? 0) > 0);
  const sections = [...studiedBy.values()].reduce((sum, count) => sum + count, 0);
  const latest = [...(progress ?? [])].sort((a, b) =>
    String(b.updatedAt).localeCompare(String(a.updatedAt)),
  )[0];
  const resume = activeLessons.find((lesson) => lesson.id === latest?.lessonId);
  const target = resume ?? activeLessons[0];
  return (
    <section aria-labelledby="lessons-hero-title" className="lessons-hero">
      <h1 id="lessons-hero-title">
        <T>Your lessons</T>
      </h1>
      <div className="lessons-hero-facts">
        {publishedLevels.length === 1 && publishedLevels[0].books.length === 1 ? (
          <p>
            {t("HSK {level}", { level: publishedLevels[0].hskLevel })} · {publishedLevels[0].books[0].title.en}
          </p>
        ) : (
          <p>{t("{count} HSK levels available", { count: publishedLevels.length })}</p>
        )}
        {started.length > 0 || sections > 0 ? (
          <ul aria-label={t("Saved progress")}>
            <li>
              <T strong="text-foreground" params={{ started: started.length, total: activeLessons.length }}>{"**{started}** of {total} lessons started"}</T>
            </li>
            <li>
              <T strong="text-foreground" params={{ count: sections }}>{sections === 1 ? "**{count}** section studied" : "**{count}** sections studied"}</T>
            </li>
          </ul>
        ) : null}
      </div>
      {target ? (
        <Link
          prefetch
          href={`${lessonPath(target.id)}${resume ? "?resume=1" : ""}`}
          className="lessons-continue"
          aria-labelledby="lessons-continue-label"
        >
          <LessonCover lessonId={target.id} />
          <span>
            <strong id="lessons-continue-label">
              {t(resume ? "Continue {lesson}" : "Start {lesson}", { lesson: lessonLabel(t, target.id) })}
            </strong>
            <span lang="zh-Hans">{target.title.zh}</span>
          </span>
        </Link>
      ) : null}
    </section>
  );
}
