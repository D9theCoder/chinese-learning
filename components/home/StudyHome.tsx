"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import type { LessonSummary } from "@/lib/corpus/repository";
import { LessonCatalog } from "@/components/lessons/LessonCatalog";
import { HubTile } from "@/components/ui/hub-tile";
import { reviewMark, quizMark, savedMark } from "@/components/ui/hub-glyphs.generated";
import { studyEmptyClass } from "@/components/ui/class-names";
import { NightPanel } from "@/components/ui/night-panel";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { StudyAlert } from "@/components/ui/study-alert";
import { Icon } from "@/components/layout/Icon";
import { PinyinText } from "@/components/ui/pinyin-text";
import { exploreWindow } from "@/lib/learning/explore";
import { summarizeReviewCards } from "@/lib/review/summary";
import { isStudyPath, resumeStudyHref } from "@/lib/navigation/study-destination";
import { BackupStatus } from "@/components/settings/BackupStatus";
import { Bookmark, Gamepad2, History } from "lucide-react";

export function StudyHome({ lessons }: { lessons: LessonSummary[] }) {
  const recent = useLiveQuery(async () => {
    try {
      return (
        (await db.studyDestinations.orderBy("updatedAt").reverse().toArray()).find((entry) =>
          isStudyPath(entry.href),
        ) ?? null
      );
    } catch {
      return "unavailable" as const;
    }
  }, []);
  const otherActivity = recent && recent !== "unavailable" && recent.id !== "lesson" ? recent : null;
  const progress = useLiveQuery(() => db.lessonProgress.orderBy("updatedAt").last());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const reviewCards = useLiveQuery(async () => {
    try {
      return await db.reviewCards.toArray();
    } catch {
      return null;
    }
  }, []);
  const review = reviewCards ? summarizeReviewCards(reviewCards, now) : null;
  const current =
    (recent && recent !== "unavailable" && recent.id === "lesson"
      ? lessons.find((lesson) => recent.href.split("?")[0] === `/lessons/${lesson.lesson_number}`)
      : undefined) ??
    lessons.find((lesson) => lesson.id === progress?.lessonId) ??
    lessons[0];
  const reviewNote =
    reviewCards === null
      ? "Saved review cards could not be read. Open review to retry."
      : review
        ? review.due.length
          ? `${review.due.length} enrolled ${review.due.length === 1 ? "card is" : "cards are"} due.`
          : review.enrolled
            ? review.paused === review.enrolled
              ? `${review.enrolled} enrolled. All cards are paused.`
              : `${review.enrolled} enrolled. All caught up for now.${review.paused ? ` ${review.paused} paused.` : ""}`
            : "Add vocabulary to review when you want to revisit it."
        : "Checking your review cards...";
  if (!current)
    return (
      <Empty className={studyEmptyClass}>
        <h1>Your study space</h1>
        <p>Your lessons could not be loaded. Check that the textbook files are connected, then reload.</p>
      </Empty>
    );
  return (
    <>
      <div className="mb-[30px]">
        <h1>Your study space</h1>
        <p className="text-muted-foreground">Read at your pace. Practice what you learn.</p>
      </div>
      <div className="mb-7 lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-9 lg:items-stretch">
        <NightPanel className="relative isolate flex flex-col justify-end gap-6 overflow-hidden p-7! mb-7 lg:mb-0 lg:p-9!">
          <span
            className="absolute top-5 right-[26px] -z-1 grid justify-items-end leading-none pointer-events-none"
            aria-hidden="true"
          >
            <span
              className="text-[clamp(3.5rem,10vw,6rem)] font-bold tracking-[0.02em] text-[rgb(255_210_122/0.22)]"
              lang="zh-Hans"
            >
              学习
            </span>
            <span className="mt-1.5 text-(length:--type-label) tracking-[0.08em] text-(color:--on-night-muted)">
              xuéxí
            </span>
          </span>
          {otherActivity ? (
            <div className="recent-study pb-6 mb-6 border-b border-(color:--border) [.night-panel_&]:border-b-[rgb(255_255_255/0.18)]">
              <h2>{otherActivity.label}</h2>
              <p className="text-(length:--type-label) text-on-night-muted">
                Your latest study activity. Return to your saved place.
              </p>
              <Button asChild data-tone="gold" className="mt-5 w-full justify-between!">
                <Link href={resumeStudyHref(otherActivity.href)}>
                  Continue learning
                  <Icon name="arrow" />
                </Link>
              </Button>
            </div>
          ) : null}
          <div className="grid gap-1.5">
            <h2
              className="m-0 text-[clamp(3.25rem,11vw,6rem)] font-medium leading-[1.1] tracking-[0.03em] text-glow"
              lang="zh-Hans"
            >
              {current.title.zh}
            </h2>
            {current.title.pinyin ? (
              <p className="pinyin m-0 text-(length:--type-title-compact)!">
                <PinyinText>{current.title.pinyin}</PinyinText>
              </p>
            ) : null}
            <p className="m-0 text-(length:--type-title) text-on-night">{current.title.en}</p>
            <p className="mt-1 mb-0 text-(length:--type-label) text-on-night-muted">
              Lesson {current.lesson_number}
            </p>
            <Button
              asChild
              variant={otherActivity ? "secondary" : "default"}
              data-tone={otherActivity ? undefined : "gold"}
              className="mt-5 w-full justify-between!"
            >
              <Link
                href={
                  recent && recent !== "unavailable" && recent.id === "lesson"
                    ? resumeStudyHref(recent.href)
                    : `/lessons/${current.lesson_number}${progress ? "?resume=1" : ""}`
                }
              >
                {progress
                  ? otherActivity
                    ? "Continue textbook lesson"
                    : "Continue learning"
                  : `Start Lesson ${current.lesson_number}`}
                <Icon name="arrow" />
              </Link>
            </Button>
          </div>
        </NightPanel>
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-0 mb-1.5">
            <h2 className="m-0">Explore lessons</h2>
            <Button asChild variant="ghost">
              <Link href="/lessons">View all</Link>
            </Button>
          </div>
          <LessonCatalog lessons={exploreWindow(lessons, lessons.indexOf(current))} />
          <Button asChild variant="ghost">
            <Link href="/vocabulary">
              <Icon name="search" />
              Explore vocabulary
            </Link>
          </Button>
        </section>
      </div>
      {recent === "unavailable" ? (
        <StudyAlert variant="error">
          Your latest study activity could not be read. Check browser storage.
        </StudyAlert>
      ) : null}
      <div className="grid gap-3.5 mt-2 mb-7 md:grid-cols-3">
        <HubTile
          href="/review"
          title="Review"
          icon={<History aria-hidden="true" />}
          glyph={reviewMark}
          attention={Boolean(review?.due.length)}
          description={reviewNote}
          detail={review?.due.length ? `${review.due.length} due` : undefined}
        />
        <HubTile
          href="/quiz"
          title="Quiz"
          icon={<Gamepad2 aria-hidden="true" />}
          glyph={quizMark}
          description="Play a round on the chapters you choose."
        />
        <HubTile
          href="/express/flagged"
          title="Flagged material"
          icon={<Bookmark aria-hidden="true" />}
          glyph={savedMark}
          description="Return to what you saved for later."
        />
      </div>
      <BackupStatus reminder />
    </>
  );
}
