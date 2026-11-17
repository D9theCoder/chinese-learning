"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import type { LessonSummary } from "@/lib/corpus/repository";
import { LessonCatalog } from "@/components/lessons/LessonCatalog";
import { HubTile, InkLayers, useInkParts } from "@/components/ui/hub-tile";
import { useInkCarve } from "@/components/ui/ink-carve";
import { reviewMark, quizMark, savedMark, studyMark } from "@/components/ui/hub-glyphs.generated";
import { NightPanel } from "@/components/ui/night-panel";
import { HanziCells } from "@/components/ui/hanzi-cells";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { Icon } from "@/components/layout/Icon";
import { PinyinText } from "@/components/ui/pinyin-text";
import { exploreWindow } from "@/lib/learning/explore";
import { summarizeReviewCards } from "@/lib/review/summary";
import { isRemovedStudyPath, isStudyPath, resumeStudyHref } from "@/lib/navigation/study-destination";
import { BackupStatus } from "@/components/settings/BackupStatus";
import { BookmarkIcon, QuizIcon, ReviewIcon } from "@/components/icons";
import { useT } from "@/lib/i18n/LanguageProvider";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { FloatingFunFact } from "@/components/express/FloatingFunFact";

export function StudyHome({ lessons }: { lessons: LessonSummary[] }) {
  const t = useT();
  const recent = useLiveQuery(async () => {
    try {
      return (
        (await db.studyDestinations.orderBy("updatedAt").reverse().toArray()).find((entry) =>
          isStudyPath(entry.href) && !isRemovedStudyPath(entry.href),
        ) ?? null
      );
    } catch {
      return "unavailable" as const;
    }
  }, []);
  const otherActivity = recent && recent !== "unavailable" && recent.id !== "lesson" ? recent : null;
  const { parts: heroInk, setSurface: setHeroSurface, bind: heroBind } = useInkParts();
  const heroHandlers = useInkCarve(heroInk);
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
      ? t("Saved review cards could not be read. Open review to retry.")
      : review
        ? review.due.length
          ? t(review.due.length === 1 ? "{count} enrolled card is due." : "{count} enrolled cards are due.", { count: review.due.length })
          : review.enrolled
            ? review.paused === review.enrolled
              ? t("{count} enrolled. All cards are paused.", { count: review.enrolled })
              : t("{count} enrolled. All caught up for now.", { count: review.enrolled }) +
                (review.paused ? " " + t("{count} paused.", { count: review.paused }) : "")
            : t("Add vocabulary to review when you want to revisit it.")
        : t("Checking your review cards...");
  if (!current)
    return (
      <StudyEmpty>
        <h1>{t("Your study space")}</h1>
        <p>{t("Your lessons could not be loaded. Check that the textbook files are connected, then reload.")}</p>
      </StudyEmpty>
    );
  return (
    <>
      <div className="mb-[30px]">
        <h1>{t("Your study space")}</h1>
        <p className="text-muted-foreground">{t("Read at your pace. Practice what you learn.")}</p>
      </div>
      <div className="mb-7 lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-9 lg:items-stretch">
        <NightPanel
          ref={setHeroSurface}
          className="study-hero relative isolate flex flex-col justify-end gap-6 overflow-hidden p-7 pt-28 mb-7 lg:mb-0 lg:p-9 lg:pt-24"
          {...heroHandlers}
        >
          <InkLayers glyph={studyMark} bind={heroBind} />
          <span
            className="study-hero-reading text-(length:--type-label) tracking-[0.08em] text-(color:--on-night-muted) pointer-events-none"
            aria-hidden="true"
          >
            xuéxí
          </span>
          {otherActivity ? (
            <div className="recent-study pb-6 mb-6 border-b border-(color:--border) [.night-panel_&]:border-b-[rgb(255_255_255/0.18)]">
              <h2>{t(otherActivity.label)}</h2>
              <p className="text-(length:--type-label) text-on-night-muted">
                {t("Your latest study activity. Return to your saved place.")}
              </p>
              <Button asChild data-tone="gold" className="mt-5 w-full justify-between!">
                <Link href={resumeStudyHref(otherActivity.href)}>
                  {t("Continue learning")}
                  <Icon name="arrow" />
                </Link>
              </Button>
            </div>
          ) : null}
          <div className="grid gap-1.5">
            <h2
              className="m-0 mb-2 text-[clamp(2.5rem,9vw,4.25rem)] font-medium text-on-night"
            >
              <HanziCells text={current.title.zh} />
            </h2>
            {current.title.pinyin ? (
              <p className="pinyin m-0 text-(length:--type-title-compact)!">
                <PinyinText>{current.title.pinyin}</PinyinText>
              </p>
            ) : null}
            <p className="m-0 text-(length:--type-title) text-on-night">{current.title.en}</p>
            <p className="mt-1 mb-0 text-(length:--type-label) text-on-night-muted">
              {t("Lesson {number}", { number: current.lesson_number })}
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
                    ? t("Continue textbook lesson")
                    : t("Continue learning")
                  : t("Start Lesson {number}", { number: current.lesson_number })}
                <Icon name="arrow" />
              </Link>
            </Button>
          </div>
        </NightPanel>
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-0 mb-1.5">
            <h2 className="m-0">{t("Explore lessons")}</h2>
            <Button asChild variant="ghost">
              <Link href="/lessons">{t("View all")}</Link>
            </Button>
          </div>
          <LessonCatalog lessons={exploreWindow(lessons, lessons.indexOf(current))} />
          <Button asChild variant="ghost">
            <Link href="/vocabulary">
              <Icon name="search" />
              {t("Explore vocabulary")}
            </Link>
          </Button>
        </section>
      </div>
      {recent === "unavailable" ? (
        <StudyAlert variant="error">
          {t("Your latest study activity could not be read. Check browser storage.")}
        </StudyAlert>
      ) : null}
      <div className="grid gap-3.5 mt-2 mb-7 md:grid-cols-3">
        <HubTile
          area="review"
          href="/review"
          title={t("Review")}
          icon={<ReviewIcon aria-hidden="true" />}
          glyph={reviewMark}
          attention={Boolean(review?.due.length)}
          description={reviewNote}
          detail={review?.due.length ? t("{count} due", { count: review.due.length }) : undefined}
        />
        <HubTile
          area="quiz"
          href="/quiz"
          title={t("Quiz")}
          icon={<QuizIcon aria-hidden="true" />}
          glyph={quizMark}
          description={t("Play a round on the chapters you choose.")}
        />
        <HubTile
          area="saved"
          href="/express/flagged"
          title={t("Flagged material")}
          icon={<BookmarkIcon aria-hidden="true" />}
          glyph={savedMark}
          description={t("Return to what you saved for later.")}
        />
      </div>
      <BackupStatus reminder />
      <FloatingFunFact />
    </>
  );
}
