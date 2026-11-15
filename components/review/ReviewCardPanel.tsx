"use client";
import { Seal } from "@/components/ui/seal";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Rating } from "ts-fsrs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PinyinText } from "@/components/ui/pinyin-text";
import { SessionHeading } from "@/components/ui/SessionHeading";
import { T } from "@/components/ui/T";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { isGrammarCard } from "@/lib/review/choices";
import { intervalPreview } from "@/lib/review/insights";
import { writingHref } from "@/lib/navigation/return-context";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { ReviewCard } from "@/lib/storage/db.client";
import { cn } from "cn";

const ratingGuideClass =
  "grid gap-1 mt-0 mb-3.5 mx-0 p-0 list-none text-(length:--type-label) text-muted-foreground";

const reviewAnswerClass =
  "[transform-origin:top_center] [animation:review-unfold_var(--motion-reveal)_var(--motion-ease-out)]";

const WritingRecall = dynamic(() => import("./WritingRecall"));
const ratings = [
  { rating: Rating.Again, label: "Again", recall: "I could not recall it." },
  { rating: Rating.Hard, label: "Hard", recall: "I recalled it, but only with effort." },
  { rating: Rating.Good, label: "Good", recall: "I recalled it correctly." },
  { rating: Rating.Easy, label: "Easy", recall: "I recalled it immediately." },
] as const;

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
  onRate: (rating: Rating) => Promise<void>;
  onPause: () => void;
}) {
  const t = useT();
  const [revealed, setRevealed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const pick = (option: string) => {
    setPicked(option);
    setRevealed(true);
  };
  const back = card.back.split("\n");
  const recall = card.kind === "writing" && writingMode === "recall";
  const [opened] = useState(() => Date.now());
  let intervals: ReturnType<typeof intervalPreview> | null = null;
  try {
    intervals = intervalPreview(card, opened);
  } catch {
    intervals = null;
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
        setPicked(choices.options[Number(event.key) - 1]);
        setRevealed(true);
      } else if (!revealed && !recall && (event.key === " " || event.key === "Enter")) {
        if (target?.closest("button, a")) return;
        event.preventDefault();
        setRevealed(true);
      } else if (revealed && /^[1-4]$/.test(event.key)) {
        event.preventDefault();
        void onRate(ratings[Number(event.key) - 1].rating);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [busy, choices, onRate, recall, revealed]);
  return (
    <Card
      className="block gap-0 bg-card rounded-(--radius) p-6 mb-6.5 review-card"
      data-state={revealed ? "revealed" : "front"}
    >
      <SessionHeading>
        <span className="small muted">
          <T params={{ count: due, enrolled }}>{due === 1 ? "{count} card due · {enrolled} enrolled ·" : "{count} cards due · {enrolled} enrolled ·"}</T>{" "}
          {card.kind === "writing" ? <T>Writing</T> : <T>Recognition</T>}
        </span>
        <Button variant="ghost" disabled={busy} onClick={onPause}>
          <T>Pause this card</T>
        </Button>
      </SessionHeading>
      {recall ? (
        <WritingRecall card={card} revealed={revealed} onReveal={() => setRevealed(true)} />
      ) : (
        <>
          <div className="relative my-7 flex items-center justify-center gap-3">
            <div className="text-(length:--type-review) text-center font-[450] review-front" lang="zh-Hans">
              {card.front}
            </div>
            <SoundButton id={`review:${card.id}`} hanzi={card.front} />
          </div>
          {revealed ? (
            <div className={reviewAnswerClass}>
              <div className="text-center whitespace-pre-wrap min-h-17.5">
                {!isGrammarCard(card) && back.length > 1 ? (
                  <>
                    <div className="pinyin">
                      <PinyinText>{back[0]}</PinyinText>
                    </div>
                    <div>{back.slice(1).join("\n")}</div>
                  </>
                ) : (
                  card.back || t("No additional source text is supplied.")
                )}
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
              <p className="m-0 text-center text-(length:--type-label) text-muted-foreground">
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
              <Button variant="link" data-review-primary onClick={() => setRevealed(true)}>
                <T>Reveal without choosing</T>
              </Button>
            </div>
          ) : (
            <Button className="w-full button-block" data-review-primary onClick={() => setRevealed(true)}>
              {card.kind === "writing" ? t("Show writing review actions") : t("Reveal source meaning")}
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
          <ul className={cn(ratingGuideClass, "rating-guide")} id="rating-guide">
            {ratings.map((item) => (
              <li key={item.rating}>
                <strong><T>{item.label}</T>:</strong> <T>{item.recall}</T>
              </li>
            ))}
          </ul>
          <div
            className="grid [grid-template-columns:1fr_1fr] gap-2.5 rating-buttons"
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
                className="flex-col! gap-0!"
                onClick={() => void onRate(item.rating)}
              >
                <span><T>{item.label}</T></span>
                {intervals ? (
                  <span aria-hidden="true" className="text-(length:--type-micro) font-normal tabular-nums opacity-80">
                    {intervals[item.rating]}
                  </span>
                ) : null}
              </Button>
            ))}
          </div>
        </>
      ) : null}
      <p className="small muted mt-5">
        <T>Writing mistakes do not determine this rating. Recognition review is separate from writing practice.</T>
        <span className="max-md:hidden"> <T>Keys: Space reveals, 1–4 choose or rate.</T></span>
      </p>
    </Card>
  );
}
