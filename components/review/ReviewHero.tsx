"use client";
import { FlameIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";
import { cn } from "cn";
import { T } from "@/components/ui/T";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { REVIEW_ROUND_CAP } from "@/lib/review/auto-queue";

export function ReviewHero({
  state,
  due,
  inSession,
  sessionLeft,
  nextDueAt,
  onStart,
  busy,
  deck,
}: {
  state: "loading" | "failed" | "empty" | "due" | "caught-up";
  due: number;
  inSession: boolean;
  sessionLeft: number;
  nextDueAt: number | null;
  onStart: () => void;
  busy: boolean;
  /** The Deck button: cards, adding a chapter and flagged material live in its sheet. */
  deck?: ReactNode;
}) {
  const { t, language } = useLanguage();
  const dateTime = new Intl.DateTimeFormat(language, { weekday: "short", hour: "numeric", minute: "2-digit" });
  const round = Math.min(due, REVIEW_ROUND_CAP);
  const minutes = Math.max(1, Math.round((round * 9) / 60));
  const status =
    state === "loading"
      ? t("Checking your cards…")
      : state === "failed"
        ? t("Your review cards could not be read on this device.")
        : state === "empty"
          ? t("Nothing in your review deck yet.")
          : state === "due"
            ? t(due === 1
              ? (minutes === 1 ? "{count} card is ready. A round of {round} takes about {minutes} minute." : "{count} card is ready. A round of {round} takes about {minutes} minutes.")
              : (minutes === 1 ? "{count} cards are ready. A round of {round} takes about {minutes} minute." : "{count} cards are ready. A round of {round} takes about {minutes} minutes."), { count: due, round, minutes })
            : nextDueAt
              ? t("All caught up. The next card returns {date}.", { date: dateTime.format(new Date(nextDueAt)) })
              : t("All caught up.");
  return (
    <section className="review-hero mb-7 grid gap-4" data-state={state}>
      <h1 className="m-0"><T>Vocabulary review</T></h1>
      <p className="review-hero-status m-0 max-w-[46ch] text-muted-foreground">{status}</p>
      <div className="review-hero-actions flex flex-wrap items-center gap-x-5 gap-y-3">
        {state === "due" ? (
          <Button className="review-hero-start" disabled={busy} onClick={onStart}>
            {inSession ? t("Continue · {count} left", { count: sessionLeft }) : t("Start a round of {count}", { count: round })}
          </Button>
        ) : null}
        {deck}
      </div>
    </section>
  );
}

/** How many cards return on each of the next seven days. */
export function ReviewForecast({ forecast, streak }: { forecast: { start: number; count: number }[]; streak: number }) {
  const { t, language } = useLanguage();
  const weekday = new Intl.DateTimeFormat(language, { weekday: "short" });
  const peak = Math.max(1, ...forecast.map((entry) => entry.count));
  return (
    <section className="mt-9 min-[1180px]:mt-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id="review-forecast-title">
              <T>Due this week</T>
            </h2>
            {streak ? (
              <span className="inline-flex items-center gap-1.5 text-(length:--type-label) font-semibold">
                <FlameIcon aria-hidden="true" size={18} />
                <T params={{ count: streak }}>{"{count}-day review streak"}</T>
              </span>
            ) : null}
          </div>
          <ol
            aria-labelledby="review-forecast-title"
            className="m-0 grid h-[88px] list-none grid-cols-7 items-end gap-1.5 p-0 md:h-[112px]"
          >
            {forecast.map((entry, index) => {
              const label = index === 0 ? t("Today") : weekday.format(new Date(entry.start));
              return (
                <li key={entry.start} className="grid h-full grid-rows-[auto_1fr_auto] items-end gap-1 text-center">
                  <span className="sr-only">
                    {label}: {entry.count} {entry.count === 1 ? "card" : "cards"}
                  </span>
                  <span aria-hidden="true" className="text-(length:--type-micro) tabular-nums text-muted-foreground">
                    {entry.count || ""}
                  </span>
                  <span aria-hidden="true" className="flex h-full items-end">
                    <span
                      className={cn(
                        "block w-full rounded-t-(--radius-control)",
                        entry.count ? (index === 0 ? "bg-primary" : "bg-muted-foreground/45") : "bg-muted",
                      )}
                      style={{ height: `${entry.count ? Math.max(8, (entry.count / peak) * 100) : 4}%` }}
                    />
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "text-(length:--type-micro) whitespace-nowrap",
                      index === 0 ? "font-semibold text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>
    </section>
  );
}
