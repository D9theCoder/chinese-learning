"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import type { LessonSummary } from "@/lib/corpus/repository";
import { LessonCatalog } from "@/components/lessons/LessonCatalog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Icon } from "@/components/layout/Icon";
import { PinyinText } from "@/components/ui/pinyin-text";
import { exploreWindow } from "@/lib/learning/explore";
import { summarizeReviewCards } from "@/lib/review/summary";

export function StudyHome({ lessons }: { lessons: LessonSummary[] }) {
  const progress = useLiveQuery(() =>
    db.lessonProgress.orderBy("updatedAt").last(),
  );
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const reviewCards = useLiveQuery(async () => {
    try { return await db.reviewCards.toArray(); }
    catch { return null; }
  }, []);
  const review = reviewCards ? summarizeReviewCards(reviewCards, now) : null;
  const current =
    lessons.find((lesson) => lesson.id === progress?.lessonId) ?? lessons[0];
  if (!current)
    return (
      <Empty className="study-empty">
        <h1>Your study space</h1>
        <p>
          Your lessons could not be loaded. Check that the textbook files are
          connected, then reload.
        </p>
      </Empty>
    );
  return (
    <>
      <div className="page-intro">
        <h1>Your study space</h1>
        <p>Read at your pace. Practice what you learn.</p>
      </div>
      <div className="home-columns">
        <Card className="panel current-lesson">
          <span className="small muted">Lesson {current.lesson_number}</span>
          <h2 lang="zh-Hans">{current.title.zh}</h2>
          {current.title.pinyin ? (
            <p className="pinyin"><PinyinText>{current.title.pinyin}</PinyinText></p>
          ) : null}
          <p>{current.title.en}</p>
          <Button asChild className="button-block">
            <a
              href={`/lessons/${current.lesson_number}${progress ? "?resume=1" : ""}`}
            >
              {progress
                ? "Continue learning"
                : `Start Lesson ${current.lesson_number}`}
              <Icon name="arrow" />
            </a>
          </Button>
        </Card>
        <section>
          <div className="section-heading">
            <h2>Explore lessons</h2>
            <Button asChild variant="ghost">
              <a href="/lessons">View all</a>
            </Button>
          </div>
          <LessonCatalog lessons={exploreWindow(lessons, lessons.indexOf(current))} />
          <Button asChild variant="ghost">
            <a href="/vocabulary">
              <Icon name="search" />
              Explore vocabulary
            </a>
          </Button>
        </section>
      </div>
      <div className="section-heading">
        <h2>Study on this device</h2>
      </div>
      <div className="storage-row">
        <div>
          <strong>Vocabulary review</strong>
          <p className="small muted">
            {review
              ? review.due.length
                ? `${review.due.length} enrolled cards are due.`
                : review.enrolled
                  ? `${review.enrolled} enrolled. All caught up for now.`
                  : "Add vocabulary to review when you want to revisit it."
              : reviewCards === null
                ? "Saved review cards could not be read. Open review to retry."
                : "Checking your review cards..."}
          </p>
        </div>
        <Button asChild variant="secondary">
          <a href="/review">Review</a>
        </Button>
      </div>
    </>
  );
}
