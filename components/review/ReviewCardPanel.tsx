"use client";
import { Seal } from "@/components/ui/seal";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Rating } from "ts-fsrs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PinyinText } from "@/components/ui/pinyin-text";
import { SessionHeading } from "@/components/ui/SessionHeading";
import { T } from "@/components/ui/T";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { isGrammarCard } from "@/lib/review/choices";
import { ratingPreview } from "@/lib/review/insights";
import { writingHref } from "@/lib/navigation/return-context";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { ReviewCard } from "@/lib/storage/db.client";
import { cn } from "cn";
import { inkOf, type InkStep } from "@/lib/review/ink";

const ratingGuideClass =
  "grid gap-1 mt-4 mb-0 mx-0 p-0 list-none text-(length:--type-label) text-muted-foreground md:sr-only";

const reviewAnswerClass =
  "[transform-origin:top_center] [animation:review-unfold_var(--motion-reveal)_var(--motion-ease-out)]";

const WritingRecall = dynamic(() => import("./WritingRecall"));
const ratings = [
  { rating: Rating.Again, label: "Again", recall: "I could not recall it." },
  { rating: Rating.Hard, label: "Hard", recall: "I recalled it, but only with effort." },
  { rating: Rating.Good, label: "Good", recall: "I recalled it correctly." },
  { rating: Rating.Easy, label: "Easy", recall: "I recalled it immediately." },
] as const satisfies readonly { rating: Rating; label: string; recall: string }[];

const DAY = 86_400_000;

/** What stands on the rating buttons: a short word whole, a longer one by its first character. */
function ratingGlyph(front: string) {
  const characters = Array.from(front);
  return characters.length <= 2 ? front : characters[0];
}

export function ReviewCardPanel({
  card,
  due,
  enrolled,
  writingMode,
  choices = null,
  busy,
  onRate,
  onPause,
}: {
  card: ReviewCard;
  due: number;
  enrolled: number;
  writingMode: string;
  /** Meanings to pick from before the answer shows; null falls back to a plain reveal. */
  choices?: { answer: string; options: string[] } | null;
  busy: boolean;
  /** `show` holds the word while its new ink settles. Resolves false when the rating was not saved. */
  onRate: (rating: Rating, show?: boolean) => Promise<boolean>;
  onPause: () => void;
}) {
  const t = useT();
  const [revealed, setRevealed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  // The pressed button goes away with the question. The answer takes the focus, and not a
  // rating, so a second press of Enter rates nothing.
  const answer = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  const reveal = useCallback(() => {
    pressed.current = document.activeElement instanceof HTMLButtonElement;
    setRevealed(true);
  }, []);
  const pick = useCallback((option: string) => {
    setPicked(option);
    reveal();
  }, [reveal]);
  useEffect(() => {
    if (revealed && pressed.current) answer.current?.focus({ preventScroll: true });
  }, [revealed]);
  const back = card.back.split("\n");
  const recall = card.kind === "writing" && writingMode === "recall";
  const [opened] = useState(() => Date.now());
  const [settled, setSettled] = useState<InkStep | null>(null);
  const ink = settled ?? inkOf(card, opened).step;
  const lastReview = card.card.last_review ? Math.floor((opened - new Date(card.card.last_review).getTime()) / DAY) : null;
  let preview: ReturnType<typeof ratingPreview> | null = null;
  try {
    preview = ratingPreview(card, opened);
  } catch {
    preview = null;
  }
  async function press(rating: (typeof ratings)[number]["rating"]) {
    if (preview) setSettled(preview[rating].ink);
    if (!(await onRate(rating, true))) setSettled(null);
  }
  // Space or Enter reveals; 1 to 4 rate. Typing in a field or pressing a
  // focused control keeps its own meaning.
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || busy) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable], [role='combobox'], [role='listbox']")) return;
      if (!revealed && !recall && choices && /^[1-4]$/.test(event.key) && choices.options[Number(event.key) - 1]) {
        event.preventDefault();
        pick(choices.options[Number(event.key) - 1]);
      } else if (!revealed && !recall && (event.key === " " || event.key === "Enter")) {
        if (target?.closest("button, a")) return;
        event.preventDefault();
        reveal();
      } else if (revealed && /^[1-4]$/.test(event.key)) {
        event.preventDefault();
        void onRate(ratings[Number(event.key) - 1].rating);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [busy, choices, onRate, pick, recall, reveal, revealed]);
  return (
    <Card
      className="review-card"
      data-state={revealed ? "revealed" : "front"}
    >
      <SessionHeading>
        <span className="small muted">
          <T params={{ count: due, enrolled }}>{enrolled === 1 ? "{count} of {enrolled} card due ·" : "{count} of {enrolled} cards due ·"}</T>{" "}
          {card.kind === "writing" ? <T>Writing</T> : <T>Recognition</T>}
        </span>
        <Button variant="ghost" disabled={busy} onClick={onPause}>
          <T>Pause this card</T>
        </Button>
      </SessionHeading>
      {recall ? (
        <WritingRecall card={card} revealed={revealed} onReveal={reveal} />
      ) : (
        <>
          <div className="review-sheet trace-sheet">
            <div className="review-front" data-review-start tabIndex={-1} lang="zh-Hans" data-ink={ink} data-long={Array.from(card.front).length > 4 ? "" : undefined}>
              {card.front}
            </div>
            <SoundButton id={`review:${card.id}`} hanzi={card.front} />
          </div>
          {revealed ? (
            <div ref={answer} tabIndex={-1} className={reviewAnswerClass}>
              <div className="review-answer">
                {!isGrammarCard(card) && back.length > 1 ? (
                  <>
                    <div className="pinyin">
                      <PinyinText>{back[0]}</PinyinText>
                    </div>
                    <div>{back.slice(1).join("\n")}</div>
                  </>
                ) : (
                  card.back || t("This card has no meaning saved.")
                )}
                {lastReview !== null && lastReview >= 0 ? (
                  <p className="small muted">
                    {lastReview === 0
                      ? t("Last reviewed today.")
                      : t(lastReview === 1 ? "Last reviewed {count} day ago." : "Last reviewed {count} days ago.", { count: lastReview })}
                  </p>
                ) : null}
              </div>
              {card.kind === "writing" ? (
                <Button asChild variant="secondary" className="w-full button-block">
                  <Link href={writingHref(card.front, { sourceId: card.sourceItemId, returnTo: "/review" })}>
                    <T>Open writing practice</T>
                  </Link>
                </Button>
              ) : null}
            </div>
          ) : choices ? (
            <div className="grid gap-2.5" role="group" aria-label={t("Which meaning is it?")}>
              <p className="m-0 mx-auto text-center text-(length:--type-label) text-muted-foreground">
                <T>Which meaning is it?</T>
              </p>
              {choices.options.map((option, index) => (
                <Button
                  key={option}
                  variant="outline"
                  className="w-full justify-start! text-left"
                  aria-keyshortcuts={String(index + 1)}
                  onClick={() => pick(option)}
                >
                  {option}
                </Button>
              ))}
              <Button variant="link" data-review-primary onClick={reveal}>
                <T>Show the answer</T>
              </Button>
            </div>
          ) : (
            <Button className="w-full button-block" data-review-primary onClick={reveal}>
              {card.kind === "writing" ? t("Show answer") : t("Show meaning")}
            </Button>
          )}
        </>
      )}
      {revealed && picked && choices ? (
        <p
          role="status"
          className={cn(
            "my-3 flex items-center justify-center gap-2 text-(length:--type-label) font-semibold",
            picked === choices.answer ? "text-success-text" : "text-warning-text",
          )}
        >
          {picked === choices.answer ? <Seal data-size="sm">对</Seal> : null}
          {picked === choices.answer
            ? t("You picked the right meaning. Good or Easy fits.")
            : t("You picked “{choice}”. Again or Hard fits.", { choice: picked })}
        </p>
      ) : null}
      {revealed ? (
        <>
          <div
            className="rating-buttons"
            role="group"
            aria-label={t("How well did you recall it?")}
            aria-describedby="rating-guide"
          >
            {ratings.map((item, index) => (
              <Button
                key={item.rating}
                variant="secondary"
                disabled={busy}
                data-rating={item.label.toLowerCase()}
                aria-label={t(item.label)}
                aria-keyshortcuts={String(index + 1)}
                onClick={() => void press(item.rating)}
              >
                <span className="rating-glyph" lang="zh-Hans" data-ink={preview?.[item.rating].ink} aria-hidden="true">{ratingGlyph(card.front)}</span>
                <span className="rating-name"><T>{item.label}</T></span>
                <span className="rating-recall" aria-hidden="true"><T>{item.recall}</T></span>
                {preview ? (
                  <span aria-hidden="true" className="rating-interval">
                    {preview[item.rating].interval}
                  </span>
                ) : null}
              </Button>
            ))}
          </div>
          <ul className={cn(ratingGuideClass, "rating-guide")} id="rating-guide">
            {ratings.map((item) => (
              <li key={item.rating}>
                <strong><T>{item.label}</T>:</strong> <T>{item.recall}</T>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="small muted mt-5">
        <T>Your rating sets when this word comes back. Writing practice does not change it.</T>
        <span className="max-md:hidden"> <T>Keys: Space reveals, 1–4 choose or rate.</T></span>
      </p>
    </Card>
  );
}
