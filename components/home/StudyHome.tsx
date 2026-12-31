"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import type { LessonSummary } from "@/lib/corpus/repository";
import type { CopybookLevel, OpeningWord } from "@/lib/corpus/copybook";
import { lessonPath } from "@/lib/corpus/ids";
import { hskLevelOf, lessonLabel } from "@/lib/lessons/books";
import { studiedSectionCount } from "@/lib/lessons/hidden-sections";
import { isRemovedStudyPath, isStudyPath, resumeStudyHref } from "@/lib/navigation/study-destination";
import { inkByWord, inkOf } from "@/lib/review/ink";
import { summarizeReviewCards, type ReviewSummary } from "@/lib/review/summary";
import { useNow, useReviewCards } from "@/lib/review/use-ink";
import { FloatingFunFact } from "@/components/express/FloatingFunFact";
import { LessonCover } from "@/components/lessons/LessonCover";
import { StudyAlert } from "@/components/ui/study-alert";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { useT } from "@/lib/i18n/LanguageProvider";
import { Copybook } from "./Copybook";
import { WordToInk, type HomeWord } from "./WordToInk";

/** Words longer than this do not fit the sheet at a size worth tracing. */
const LONGEST_WORD = 4;

/** The due vocabulary words, the one that has waited longest first. */
function dueWords(review: ReviewSummary | null, now: number): HomeWord[] {
  return (review?.due ?? [])
    .filter(({ id, kind, front }) => kind === "recognition" && id.startsWith("vocab:") && Array.from(front).length <= LONGEST_WORD)
    .map((card) => {
      const [pinyin, ...meaning] = card.back.split("\n");
      return {
        hanzi: card.front,
        pinyin: meaning.length ? pinyin : null,
        meaning: meaning.length ? meaning.join("\n") : card.back,
        fadingSince: inkOf(card, now).fading ? card.due : null,
      };
    });
}

/** What Home offers to ink, each word once: the due words, then the first words of the open lesson. */
function wordsToInk(due: readonly HomeWord[], openings: readonly OpeningWord[]): HomeWord[] {
  const words = new Map<string, HomeWord>();
  for (const word of [...due, ...openings.map((opening) => ({ ...opening, fadingSince: null }))])
    if (!words.has(word.hanzi)) words.set(word.hanzi, word);
  return [...words.values()];
}

export function StudyHome({ lessons, copybook }: { lessons: LessonSummary[]; copybook: CopybookLevel[] }) {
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
  const flagged = useLiveQuery(async () => {
    try {
      return await db.studyMarks.filter((mark) => mark.flagged).count();
    } catch {
      return null;
    }
  }, []);
  const lessonProgress = useLiveQuery(() => db.lessonProgress.orderBy("updatedAt").toArray(), []);
  const progress = lessonProgress?.at(-1);
  const now = useNow();
  const cards = useReviewCards();
  const review = useMemo(() => (cards ? summarizeReviewCards(cards, now) : null), [cards, now]);
  const [chosenWord, setChosenWord] = useState<string>();
  const words = useMemo(() => inkByWord(cards ?? [], now), [cards, now]);

  const recentEntry = recent && recent !== "unavailable" ? recent : null;
  const recentLesson = recentEntry?.id === "lesson" ? recentEntry : null;
  const otherActivity = recentEntry && !recentLesson ? recentEntry : null;
  const current =
    (recentLesson ? lessons.find((lesson) => recentLesson.href.split("?")[0] === lessonPath(lesson.id)) : undefined) ??
    lessons.find((lesson) => lesson.id === progress?.lessonId) ??
    lessons[0];
  const startedLessonIds = useMemo(
    () => new Set([...(lessonProgress ?? []).map(({ lessonId }) => lessonId), ...(current ? [current.id] : [])]),
    [lessonProgress, current],
  );
  const titles = useMemo(() => new Map(lessons.map((lesson) => [lesson.id, lesson.title.zh])), [lessons]);
  if (!current)
    return (
      <StudyEmpty>
        <h1>{t("Your study space")}</h1>
        <p>{t("Your lessons could not be loaded right now. Check your connection and try reloading.")}</p>
      </StudyEmpty>
    );

  const openings = copybook.flatMap((level) => level.lessons).find(({ id }) => id === current.id)?.openings ?? [];
  // Undefined while the records load, so the sheet does not show one word and then swap it.
  const offered = cards === undefined ? [] : wordsToInk(dueWords(review, now), openings);
  const place = Math.max(0, offered.findIndex(({ hanzi }) => hanzi === chosenWord));
  const word = offered[place];
  const studied = studiedSectionCount(current.id, lessonProgress?.find(({ lessonId }) => lessonId === current.id)?.completedSectionIds);
  const due = review?.due.length ?? 0;
  return (
    <div className="home-page">
      <h1 className="sr-only">{t("Your study space")}</h1>
      <div className="home-top">
        {word ? (
          <WordToInk
            word={word}
            now={now}
            onNext={offered.length > 1 ? () => setChosenWord(offered[(place + 1) % offered.length].hanzi) : undefined}
          />
        ) : <div className="word-to-ink" aria-hidden="true" />}
        <div className="home-rows">
          {due ? (
            <Link href="/review" className="home-row">
              <strong>{t(due === 1 ? "Review the {count} that is due" : "Review the {count} that are due", { count: due })}</strong>
              <strong>{t("Start")}</strong>
            </Link>
          ) : (
            <Link href="/review" className="home-row">
              <span>{t("Nothing is due for review.")}</span>
              <strong>{t("Review")}</strong>
            </Link>
          )}
          {otherActivity ? (
            <Link href={resumeStudyHref(otherActivity.href)} className="home-row recent-study">
              <span>{t(otherActivity.label)}</span>
              <strong>{t("Continue learning")}</strong>
            </Link>
          ) : null}
          <Link
            prefetch
            href={recentLesson ? resumeStudyHref(recentLesson.href) : `${lessonPath(current.id)}${progress ? "?resume=1" : ""}`}
            className="home-row home-continue"
          >
            <LessonCover lessonId={current.id} className="home-continue-cover" />
            <span className="home-continue-text">
              <strong>
                {progress
                  ? otherActivity
                    ? t("Continue textbook lesson")
                    : t("Continue learning")
                  : t("Start Lesson {number}", { number: current.lesson_number })}
              </strong>
              <span lang="zh-Hans">{current.title.zh}</span>
              <span className="home-continue-place">
                {lessonLabel(t, current.id)}
                {studied ? ` · ${t("{count} of {total} sections studied", { count: studied, total: current.sectionCount })}` : null}
              </span>
            </span>
          </Link>
          <Link href="/express/flagged" className="home-row">
            <span>{t("Flagged material")}</span>
            <span className="tabular-nums">{flagged ?? null}</span>
          </Link>
        </div>
      </div>
      {recent === "unavailable" ? (
        <StudyAlert variant="error">
          {t("Your latest study activity could not be read. Check that this browser allows site data.")}
        </StudyAlert>
      ) : null}
      <Copybook levels={copybook} openLevel={hskLevelOf(current.id) ?? 0} startedLessonIds={startedLessonIds} words={words} titles={titles} />
      <FloatingFunFact />
    </div>
  );
}
