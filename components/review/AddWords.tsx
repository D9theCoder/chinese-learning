"use client";
import { expressUrl } from "@/lib/express/routes";
import { useEffect, useMemo, useState } from "react";
import { Plus, Undo2 } from "lucide-react";
import type { ReviewCard } from "@/lib/storage/db.client";
import { enrollVocabularyBatch, withdrawUnrated } from "@/lib/review/fsrs";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { lessonIdFor, lessonNumberOf } from "@/lib/corpus/ids";

type Chapter = { bookId: string; lessonId: string; lessonNumber: number; wordCount: number; title?: { zh?: string; en?: string } };
type Word = { id: string; hanzi: string; pinyin?: string; meaning?: string };
type Overview = { corpus_revision: string; data: { books: { id: string; chapters: Chapter[] }[] } };
type WordsPage = {
  corpus_revision: string;
  data: {
    entries: { record: { id: string; hanzi?: string; pinyin?: string | null; group?: string }; english?: { text?: string } | null }[];
    next_cursor: string | null;
  };
};

async function json<T>(url: string) {
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(String(response.status));
  return (await response.json()) as T;
}

/** Every drillable word of one chapter, in source order. Proper names stay out. */
async function chapterWords(chapter: Chapter) {
  const words: Word[] = [];
  let revision = "";
  let after: string | null = null;
  do {
    const params = new URLSearchParams({ book: chapter.bookId, lesson: String(chapter.lessonNumber), limit: "100" });
    if (after) params.set("after", after);
    const page: WordsPage = await json<WordsPage>(expressUrl({ kind: "words" }, params));
    revision = page.corpus_revision;
    for (const entry of page.data.entries) {
      const record = entry.record;
      if (!record.hanzi || record.group === "proper_name") continue;
      words.push({
        id: record.id,
        hanzi: record.hanzi,
        pinyin: record.pinyin ?? undefined,
        meaning: entry.english?.text ?? undefined,
      });
    }
    after = page.data.next_cursor;
  } while (after);
  return { words, revision };
}

/** Explicit, undoable enrollment of a whole chapter's vocabulary. */
export function AddWords({
  cards,
  open,
  onChange,
}: {
  cards: ReviewCard[];
  open: boolean;
  /** Called after cards are added or taken back, so due counts use a fresh clock. */
  onChange: () => void;
}) {
  const t = useT();
  const [overview, setOverview] = useState<Overview | null | "failed">(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [words, setWords] = useState<{ lessonId: string; list: Word[]; revision: string } | "loading" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ids: string[]; chapter: number } | null>(null);
  const [message, setMessage] = useState<{ text: string; failed?: boolean } | null>(null);
  // Open on arrival when the deck is empty; afterwards the learner decides.
  const [startOpen] = useState(open);

  useEffect(() => {
    let live = true;
    json<Overview>(expressUrl({ kind: "overview" }))
      .then((value) => live && setOverview(value))
      .catch(() => live && setOverview("failed"));
    return () => {
      live = false;
    };
  }, []);
  const chapters = useMemo(
    () => (overview && overview !== "failed" ? overview.data.books.flatMap((book) => book.chapters) : []),
    [overview],
  );
  const enrolledByLesson = useMemo(() => {
    const counts = new Map<string, number>();
    for (const card of cards) {
      if (card.kind !== "recognition") continue;
      const lesson = lessonNumberOf(card.sourceItemId);
      if (lesson) counts.set(lessonIdFor(lesson), (counts.get(lessonIdFor(lesson)) ?? 0) + 1);
    }
    return counts;
  }, [cards]);
  const chapter = chapters.find((entry) => entry.lessonId === chosen) ?? null;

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

  const enrolled = new Set(cards.map((card) => card.id));
  const loaded = words && typeof words === "object" && words.lessonId === chosen ? words : null;
  const fresh = loaded ? loaded.list.filter((word) => !enrolled.has(`vocab:${word.id}:recognition`)) : [];

  async function add() {
    if (!loaded || !chapter || !fresh.length) return;
    setBusy(true);
    setMessage(null);
    try {
      const ids = await enrollVocabularyBatch(fresh, loaded.revision);
      setResult({ ids, chapter: chapter.lessonNumber });
      onChange();
      setMessage({
        text: `Added ${ids.length} ${ids.length === 1 ? "word" : "words"} from Chapter ${chapter.lessonNumber}. They are ready to review now.`,
      });
    } catch {
      setMessage({ text: t("The words could not be added. Check browser storage and retry."), failed: true });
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
      setMessage({ text: `Took back ${removed} ${removed === 1 ? "word" : "words"} from Chapter ${result.chapter}.` });
      setResult(null);
    } catch {
      setMessage({ text: t("The words could not be taken back. Check browser storage and retry."), failed: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="mt-9 border-t border-t-border pt-4 review-add" open={startOpen || undefined}>
      <summary className="min-h-11 cursor-pointer py-2.5 font-semibold"><T>Add words from a chapter</T></summary>
      <p className="mt-1 mb-4 max-w-[60ch] text-muted-foreground">
        <T>Pick a chapter to put its vocabulary into review. Words already in review keep their schedule; proper names stay out.</T>
      </p>
      {overview === null ? (
        <Skeleton className="data-[slot=skeleton]:h-24" />
      ) : overview === "failed" ? (
        <StudyAlert variant="error"><T>Chapters could not be loaded. Check your connection and reopen this page.</T></StudyAlert>
      ) : (
        <div
          className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-2"
          role="group"
          aria-label={t("Chapters")}
        >
          {chapters.map((entry) => {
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
      )}
      {chapter ? (
        <div className="mt-5 grid gap-3" aria-live="polite">
          {words === "loading" || (!loaded && words !== "failed") ? (
            <p className="m-0 text-muted-foreground"><T params={{ number: chapter.lessonNumber }}>{"Reading Chapter {number}…"}</T></p>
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
                  <Plus aria-hidden="true" />
                  {fresh.length
                    ? `Add ${fresh.length} ${fresh.length === 1 ? "word" : "words"} from Chapter ${chapter.lessonNumber}`
                    : `Chapter ${chapter.lessonNumber} is already in review`}
                </Button>
                {result ? (
                  <Button variant="ghost" disabled={busy} onClick={() => void undo()}>
                    <Undo2 aria-hidden="true" />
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
    </details>
  );
}
