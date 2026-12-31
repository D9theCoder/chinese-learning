"use client";
import { expressUrl } from "@/lib/express/routes";
import { chapterWords, json, type Overview, type Word } from "@/lib/review/words.client";
import { useEffect, useMemo, useState } from "react";
import { PlusIcon, UndoIcon } from "@/components/icons";
import type { ReviewCard } from "@/lib/storage/db.client";
import { enrollVocabularyBatch, withdrawUnrated } from "@/lib/review/fsrs";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { lessonIdOf } from "@/lib/corpus/ids";
import { hskLevelOf, lessonLabel } from "@/lib/lessons/books";

/** Explicit, undoable enrollment of a whole chapter's vocabulary. */
export function AddWords({
  cards,
  onChange,
}: {
  cards: ReviewCard[];
  /** Called after cards are added or taken back, so due counts use a fresh clock. */
  onChange: () => void;
}) {
  const t = useT();
  const [overview, setOverview] = useState<Overview | null | "failed">(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [words, setWords] = useState<{ lessonId: string; list: Word[]; revision: string } | "loading" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ids: string[]; chapter: string } | null>(null);
  const [message, setMessage] = useState<{ text: string; failed?: boolean } | null>(null);

  useEffect(() => {
    let live = true;
    json<Overview>(expressUrl({ kind: "overview" }))
      .then((value) => live && setOverview(value))
      .catch(() => live && setOverview("failed"));
    return () => {
      live = false;
    };
  }, []);
  const books = overview && overview !== "failed" ? overview.data.books : [];
  const enrolledByLesson = useMemo(() => {
    const counts = new Map<string, number>();
    for (const card of cards) {
      if (card.kind !== "recognition") continue;
      const lesson = lessonIdOf(card.sourceItemId);
      if (lesson) counts.set(lesson, (counts.get(lesson) ?? 0) + 1);
    }
    return counts;
  }, [cards]);
  const chapter = books.flatMap((book) => book.chapters).find((entry) => entry.lessonId === chosen) ?? null;

  useEffect(() => {
    if (!chapter) return;
    let live = true;
    queueMicrotask(() => live && setWords("loading"));
    chapterWords(chapter)
      .then(({ words: list, revision }) => live && setWords({ lessonId: chapter.lessonId, list, revision }))
      .catch(() => live && setWords("failed"));
    return () => {
      live = false;
    };
  }, [chapter]);

  const levelTitle = (bookId: string) => t("HSK {level}", { level: hskLevelOf(bookId) ?? "" });
  const enrolled = new Set(cards.map((card) => card.id));
  const loaded = words && typeof words === "object" && words.lessonId === chosen ? words : null;
  const fresh = loaded ? loaded.list.filter((word) => !enrolled.has(`vocab:${word.id}:recognition`)) : [];

  async function add() {
    if (!loaded || !chapter || !fresh.length) return;
    setBusy(true);
    setMessage(null);
    try {
      const ids = await enrollVocabularyBatch(fresh, loaded.revision);
      setResult({ ids, chapter: lessonLabel(t, chapter.lessonId) });
      onChange();
      setMessage({
        text: t(ids.length === 1 ? "Added {count} word from {lesson}. It is ready to review." : "Added {count} words from {lesson}. They are ready to review.", { count: ids.length, lesson: lessonLabel(t, chapter.lessonId) }),
      });
    } catch {
      setMessage({ text: t("The words could not be added. Check that this browser can save site data, then retry."), failed: true });
    } finally {
      setBusy(false);
    }
  }
  async function undo() {
    if (!result) return;
    setBusy(true);
    try {
      const removed = await withdrawUnrated(result.ids);
      onChange();
      setMessage({ text: t(removed === 1 ? "Removed {count} word from {lesson}." : "Removed {count} words from {lesson}.", { count: removed, lesson: result.chapter }) });
      setResult(null);
    } catch {
      setMessage({ text: t("The words could not be removed. Check that this browser can save site data, then retry."), failed: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="review-add">
      <p className="mt-0 mb-4 max-w-[60ch] text-muted-foreground">
        <T>Choose a chapter to add its words to review. Words already in review keep their schedule. Names are left out.</T>
      </p>
      {overview === null ? (
        <Skeleton className="data-[slot=skeleton]:h-24" />
      ) : overview === "failed" ? (
        <StudyAlert variant="error"><T>Chapters could not be loaded. Check your connection and reopen this page.</T></StudyAlert>
      ) : (
        books.map((book) => (
          <section key={book.id} className="mb-5 last:mb-0">
            <h3 className="mt-0 mb-2 text-(length:--type-label) font-semibold">{levelTitle(book.id)}</h3>
            <div
              className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-2"
              role="group"
              aria-label={`${t("Chapters")}, ${levelTitle(book.id)}`}
            >
              {book.chapters.map((entry) => {
                const count = enrolledByLesson.get(entry.lessonId) ?? 0;
                const ratio = entry.wordCount ? Math.min(1, count / entry.wordCount) : 0;
                return (
                  <Button
                    key={entry.lessonId}
                    variant="secondary"
                    aria-pressed={chosen === entry.lessonId}
                    className={cn(
                      "relative! h-auto! flex-col! items-start! gap-0.5! overflow-hidden px-3! py-2.5! text-left",
                      "aria-pressed:border-primary! aria-pressed:bg-accent!",
                    )}
                    onClick={() => setChosen(entry.lessonId)}
                  >
                    <span className="text-(length:--type-label) font-semibold whitespace-nowrap"><T>Chapter</T> {entry.lessonNumber}</span>
                    <span className="text-(length:--type-micro) font-normal whitespace-nowrap tabular-nums text-muted-foreground">
                      {count ? t("{count} in review", { count }) : t("{count} words", { count: entry.wordCount })}
                    </span>
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-success-text"
                      style={{ transform: `scaleX(${ratio})` }}
                    />
                  </Button>
                );
              })}
            </div>
          </section>
        ))
      )}
      {chapter ? (
        <div className="mt-5 grid gap-3" aria-live="polite">
          {words === "loading" || (!loaded && words !== "failed") ? (
            <p className="m-0 text-muted-foreground"><T params={{ lesson: lessonLabel(t, chapter.lessonId) }}>{"Reading {lesson}…"}</T></p>
          ) : words === "failed" ? (
            <StudyAlert variant="error"><T>This chapter could not be loaded. Check your connection and try again.</T></StudyAlert>
          ) : loaded ? (
            <>
              <p className="m-0 flex flex-wrap gap-x-2.5 gap-y-1" lang="zh-Hans">
                {loaded.list.map((word) => (
                  <span
                    key={word.id}
                    className={cn(
                      "zh m-0 text-(length:--type-chinese-compact)!",
                      enrolled.has(`vocab:${word.id}:recognition`) ? "text-muted-foreground" : undefined,
                    )}
                    title={[word.pinyin, word.meaning].filter(Boolean).join(" · ")}
                  >
                    {word.hanzi}
                  </span>
                ))}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button disabled={busy || !fresh.length} onClick={() => void add()}>
                  <PlusIcon aria-hidden="true" />
                  {fresh.length
                    ? t(fresh.length === 1 ? "Add {count} word from {lesson}" : "Add {count} words from {lesson}", { count: fresh.length, lesson: lessonLabel(t, chapter.lessonId) })
                    : t("{lesson} is already in review", { lesson: lessonLabel(t, chapter.lessonId) })}
                </Button>
                {result ? (
                  <Button variant="ghost" disabled={busy} onClick={() => void undo()}>
                    <UndoIcon aria-hidden="true" />
                    <T>Undo</T>
                  </Button>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      ) : null}
      {message ? (
        <StudyAlert variant={message.failed ? "error" : "success"} role={message.failed ? undefined : "status"} className="mt-4">
          {message.text}
        </StudyAlert>
      ) : null}
    </div>
  );
}
