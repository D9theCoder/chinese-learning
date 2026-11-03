"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import type { LessonSummary } from "@/lib/corpus/repository";
import { db } from "@/lib/storage/db.client";
import { Icon } from "@/components/layout/Icon";
import { NightPanel } from "@/components/ui/night-panel";
import { Button } from "@/components/ui/button";

/** Night-stage summary of saved textbook progress with one way back in. */
export function LessonsHero({ lessons }: { lessons: LessonSummary[] }) {
  const progress = useLiveQuery(async () => {
    try { return await db.lessonProgress.toArray(); }
    catch { return null; }
  }, []);
  const studiedBy = new Map<string, number>();
  for (const entry of progress ?? []) {
    const prefix = `${entry.lessonId}-s`;
    studiedBy.set(entry.lessonId, entry.completedSectionIds.filter((id) => id.startsWith(prefix)).length);
  }
  const started = lessons.filter((lesson) => (studiedBy.get(lesson.id) ?? 0) > 0);
  const sections = [...studiedBy.values()].reduce((sum, count) => sum + count, 0);
  const latest = [...(progress ?? [])].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
  const resume = lessons.find((lesson) => lesson.id === latest?.lessonId);
  const target = resume ?? lessons[0];
  return (
    <NightPanel className="lessons-hero" aria-labelledby="lessons-hero-title">
      <div className="lessons-hero-copy">
        <h1 id="lessons-hero-title">Your lessons</h1>
        <p>Developing Chinese · Elementary Comprehensive Course 1</p>
        {progress ? (
          <ul className="lessons-hero-stats" aria-label="Saved progress">
            <li><strong>{started.length}</strong> of {lessons.length} lessons started</li>
            <li><strong>{sections}</strong> {sections === 1 ? "section" : "sections"} studied</li>
          </ul>
        ) : null}
      </div>
      {target ? (
        <Button asChild data-tone="gold" size="lg" className="lessons-hero-action">
          <Link href={`/lessons/${target.lesson_number}${resume ? "?resume=1" : ""}`}>
            {resume ? `Continue Lesson ${target.lesson_number}` : `Start Lesson ${target.lesson_number}`}
            <Icon name="arrow" />
          </Link>
        </Button>
      ) : null}
    </NightPanel>
  );
}
