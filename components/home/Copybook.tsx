"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type MouseEvent } from "react";
import type { CopybookLevel } from "@/lib/corpus/copybook";
import { lessonPath } from "@/lib/corpus/ids";
import { useT } from "@/lib/i18n/LanguageProvider";
import { countInk, inkByCharacter, NO_INK, type Ink } from "@/lib/review/ink";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { Button } from "@/components/ui/button";

type CopybookProps = {
  levels: readonly CopybookLevel[];
  /** The level of the lesson being read; the page opens on it. */
  openLevel: number;
  /** Lessons the learner has opened: their untraced characters are red, later ones grey. */
  startedLessonIds: ReadonlySet<string>;
  words: ReadonlyMap<string, Ink>;
  /** Printed lesson titles by lesson id. */
  titles: ReadonlyMap<string, string>;
};

/** Lessons a phone shows before the learner asks for the rest. */
const NEARBY = 3;

/** One textbook as a page of characters, each in the ink the learner has given it. */
export function Copybook({ levels, openLevel, startedLessonIds, words, titles }: CopybookProps) {
  const t = useT();
  const router = useRouter();
  const [chosen, setChosen] = useState<number>();
  const [whole, setWhole] = useState(false);
  const level = levels.find((entry) => entry.level === (chosen ?? openLevel)) ?? levels[0];
  const characters = useMemo(() => inkByCharacter(words), [words]);
  if (!level) return null;

  // A phone opens on the lesson being read and its neighbours, not on the whole book.
  const reading = level.lessons.findLastIndex((lesson) => startedLessonIds.has(lesson.id));
  const first = Math.max(0, Math.min(reading - 1, level.lessons.length - NEARBY));
  const isFar = (index: number) => index < first || index >= first + NEARBY;

  const counts = countInk(level.lessons, characters);
  const hasLater = level.lessons.some(
    (lesson) => !startedLessonIds.has(lesson.id) && Array.from(lesson.characters).some((character) => !characters.get(character)?.step),
  );
  function lookUp(event: MouseEvent<HTMLElement>) {
    const character = (event.target as HTMLElement).closest<HTMLElement>("[data-character]")?.dataset.character;
    if (character) router.push(`/vocabulary?q=${encodeURIComponent(character)}`);
  }

  return (
    <section className="copybook" data-whole={whole ? "" : undefined} aria-labelledby="copybook-title">
      <div className="copybook-head">
        <h2 id="copybook-title">{t("Your copybook")}</h2>
        {levels.length > 1 ? (
          <SlidingGroup segmented role="group" aria-label={t("Book")}>
            {levels.map((entry) => (
              <Button
                key={entry.level}
                type="button"
                variant="ghost"
                aria-pressed={entry.level === level.level}
                onClick={() => setChosen(entry.level)}
              >
                {t("HSK {level}", { level: entry.level })}
              </Button>
            ))}
          </SlidingGroup>
        ) : null}
      </div>
      <p className="copybook-counts">
        <strong>{t("{count} in ink", { count: counts.inked })}</strong>
        <strong data-ink="1">{t("{count} of them fading", { count: counts.fading })}</strong>
        <strong data-ink="0">{t("{count} to trace", { count: counts.trace })}</strong>
        <span>{hasLater
          ? t("Grey: lesson not started. Short bar: faint ink. Long bar: darker ink.")
          : t("Short bar: faint ink. Long bar: darker ink. No bar: full ink.")}</span>
      </p>
      {/* The pointer shortcut to a character's entry. Search opens the same page from the keyboard. */}
      <ul className="copybook-page" onClick={lookUp}>
        {level.lessons.map((lesson, index) => (
          <li key={lesson.id} data-far={isFar(index) ? "" : undefined}>
            <Link
              href={lessonPath(lesson.id)}
              className="copybook-lesson"
              aria-label={t("Lesson {number}, {count} of {total} characters in ink", {
                number: lesson.number,
                count: counts.byLesson.get(lesson.id) ?? 0,
                total: Array.from(lesson.characters).length,
              })}
            >
              <span className="copybook-number">{lesson.number}</span>
              <span className="copybook-title" lang="zh-Hans">{titles.get(lesson.id)}</span>
              <span className="copybook-count">
                {t("{count} of {total} in ink", { count: counts.byLesson.get(lesson.id) ?? 0, total: Array.from(lesson.characters).length })}
              </span>
            </Link>
            <div className="copybook-characters">
            {Array.from(lesson.characters).map((character) => {
              const { step } = characters.get(character) ?? NO_INK;
              return (
                <span
                  key={character}
                  lang="zh-Hans"
                  data-character={character}
                  data-ink={step === 0 && !startedLessonIds.has(lesson.id) ? "later" : step}
                >
                  {character}
                </span>
              );
            })}
            </div>
          </li>
        ))}
      </ul>
      {!whole && level.lessons.length > NEARBY ? (
        <Button type="button" variant="secondary" className="copybook-more" onClick={() => setWhole(true)}>
          {t("Show all {count} lessons", { count: level.lessons.length })}
        </Button>
      ) : null}
    </section>
  );
}
