"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import type { LessonSummary } from "@/lib/corpus/repository";
import { LessonCatalog } from "@/components/lessons/LessonCatalog";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/layout/Icon";

export function StudyHome({ lessons }: { lessons: LessonSummary[] }) {
  const progress = useLiveQuery(() =>
    db.lessonProgress.orderBy("updatedAt").last(),
  );
  const downloaded = useLiveQuery(() => db.lessonDownloads.toArray());
  const due = useLiveQuery(() =>
    db.reviewCards.where("due").belowOrEqual(Date.now()).count(),
  );
  const current =
    lessons.find((lesson) => lesson.id === progress?.lessonId) ?? lessons[0];
  if (!current)
    return (
      <div className="empty">
        <h1>Your study space</h1>
        <p>
          The private corpus is not available. Check its mount before starting a
          lesson.
        </p>
      </div>
    );
  return (
    <>
      <div className="page-intro">
        <h1>Your study space</h1>
        <p>Read at your pace. Practice what you learn.</p>
      </div>
      <div className="home-columns">
        <section className="panel current-lesson">
          <span className="small muted">Lesson {current.lesson_number}</span>
          <h2 lang="zh-Hans">{current.title.zh}</h2>
          {current.title.pinyin ? (
            <p className="pinyin">{current.title.pinyin}</p>
          ) : null}
          <p>{current.title.en}</p>
          <div className="small muted">
            {current.sectionCount} sections · {current.vocabularyCount}{" "}
            vocabulary entries
          </div>
          <Button asChild>
            <a
              href={`/lessons/${current.lesson_number}${progress ? "?resume=1" : ""}`}
            >
              {progress
                ? "Continue learning"
                : `Start Lesson ${current.lesson_number}`}
              <Icon name="arrow" />
            </a>
          </Button>
        </section>
        <section>
          <div className="section-heading">
            <h2>Explore lessons</h2>
            <a className="button button-ghost" href="/lessons">
              View all
            </a>
          </div>
          <LessonCatalog lessons={lessons} limit={3} />
          <a className="button button-ghost" href="/vocabulary">
            <Icon name="search" />
            Explore vocabulary
          </a>
        </section>
      </div>
      <div className="section-heading">
        <h2>Study on this device</h2>
      </div>
      <div className="storage-row">
        <div>
          <strong>Downloaded lessons</strong>
          <p className="small muted">
            {downloaded?.length
              ? `${downloaded.length} saved for your study library.`
              : "Save a lesson to read when you are offline."}
          </p>
        </div>
        <a className="button button-secondary" href="/downloads">
          Downloads
        </a>
      </div>
      <div className="storage-row">
        <div>
          <strong>Vocabulary review</strong>
          <p className="small muted">
            {due
              ? `${due} enrolled cards are due.`
              : "Add vocabulary to review when you want to revisit it."}
          </p>
        </div>
        <a className="button button-secondary" href="/review">
          Review
        </a>
      </div>
    </>
  );
}
