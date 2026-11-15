"use client";
import { FlameIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { NightPanel } from "@/components/ui/night-panel";
import type { ReactNode } from "react";
import { cn } from "cn";
import { T } from "@/components/ui/T";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { REVIEW_ROUND_CAP } from "@/lib/review/auto-queue";

type Forecast = { start: number; count: number }[];


export function ReviewHero({
  state,
  due,
  inSession,
  sessionLeft,
  nextDueAt,
  streak,
  forecast,
  onStart,
  busy,
  deck,
}: {
  state: "loading" | "failed" | "empty" | "due" | "caught-up";
  due: number;
  inSession: boolean;
  sessionLeft: number;
  nextDueAt: number | null;
  streak: number;
  forecast: Forecast;
  onStart: () => void;
  busy: boolean;
  /** The Deck button: cards, adding a chapter and flagged material live in its sheet. */
  deck?: ReactNode;
}) {
  const { t, language } = useLanguage();
  const dateTime = new Intl.DateTimeFormat(language, { weekday: "short", hour: "numeric", minute: "2-digit" });
  const weekday = new Intl.DateTimeFormat(language, { weekday: "short" });
  const peak = Math.max(1, ...forecast.map((entry) => entry.count));
  const round = Math.min(due, REVIEW_ROUND_CAP);
  const minutes = Math.max(1, Math.round((round * 9) / 60));
  const status =
    state === "loading"
      ? t("Checking your cards…")
      : state === "failed"
        ? t("Your review cards could not be read on this device.")
        : state === "empty"
          ? t("Nothing to review yet. Study a lesson, or add a chapter from Deck, and cards are ready at once.")
          : state === "due"
            ? t(due === 1
              ? (minutes === 1 ? "{count} card is ready. A round of {round} takes about {minutes} minute." : "{count} card is ready. A round of {round} takes about {minutes} minutes.")
              : (minutes === 1 ? "{count} cards are ready. A round of {round} takes about {minutes} minute." : "{count} cards are ready. A round of {round} takes about {minutes} minutes."), { count: due, round, minutes })
            : nextDueAt
              ? t("All caught up. The next card returns {date}.", { date: dateTime.format(new Date(nextDueAt)) })
              : t("All caught up.");
  return (
    <NightPanel className="mb-7 grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:items-end">
      <div className="grid gap-4">
        <h1 className="m-0"><T>Vocabulary review</T></h1>
        <p className="m-0 max-w-[46ch] text-on-night">{status}</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          {state === "due" ? (
            <Button data-tone="gold" disabled={busy} onClick={onStart}>
              {inSession ? `Continue · ${sessionLeft} left` : `Start a round of ${round}`}
            </Button>
          ) : null}
          {deck}
          {streak ? (
            <span className="inline-flex items-center gap-1.5 text-(length:--type-label) font-semibold text-glow">
              <FlameIcon aria-hidden="true" className="size-[18px]" />
              <T params={{ count: streak }}>{"{count}-day review streak"}</T>
            </span>
          ) : null}
        </div>
      </div>
      {state === "due" || state === "caught-up" ? (
        <div>
          <p id="review-forecast-title" className="m-0 mb-2 text-(length:--type-label) text-on-night-muted">
            <T>Due this week</T>
          </p>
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
                  <span aria-hidden="true" className="text-(length:--type-micro) tabular-nums text-on-night-muted">
                    {entry.count || ""}
                  </span>
                  <span aria-hidden="true" className="flex h-full items-end">
                    <span
                      className={cn(
                        "block w-full rounded-t-(--radius-control)",
                        entry.count ? (index === 0 ? "bg-gold" : "bg-on-night-muted/55") : "bg-on-night-muted/15",
                      )}
                      style={{ height: `${entry.count ? Math.max(8, (entry.count / peak) * 100) : 4}%` }}
                    />
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "text-(length:--type-micro) whitespace-nowrap",
                      index === 0 ? "font-semibold text-on-night" : "text-on-night-muted",
                    )}
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
    </NightPanel>
  );
}
