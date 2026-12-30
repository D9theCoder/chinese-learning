"use client";
import { useCallback, useState } from "react";
import { CircleCheckIcon, DeckIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { LabeledField } from "@/components/ui/labeled-field";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { Skeleton } from "@/components/ui/skeleton";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { T } from "@/components/ui/T";
import { DevicePronunciationProvider, PronunciationNotice } from "@/components/pronunciation/Pronunciation";
import { ReviewForecast, ReviewHero } from "@/components/review/ReviewHero";
import { MemoryOverview } from "@/components/review/MemoryOverview";
import { pauseCard, undoLastRating } from "@/lib/review/fsrs";
import { dueForecast, memoryStages, reviewStreak, slippingCards } from "@/lib/review/insights";
import type { ReviewSession } from "@/lib/storage/db.client";
import { ReviewCardPanel } from "./ReviewCardPanel";
import { ReviewStrip } from "./ReviewStrip";
import { SmartQueue } from "./SmartQueue";
import { DeckSheet, type DeckTab } from "./DeckSheet";
import { meaningChoices } from "@/lib/review/choices";
import { REVIEW_ROUND_CAP } from "@/lib/review/auto-queue";
import { reviewNotices, useReviewSession } from "./use-review-session";

const kinds = [
  { value: "all", label: "All cards" },
  { value: "recognition", label: "Recognition" },
  { value: "writing", label: "Writing" },
] as const;

export function ReviewPage({
  initialKind,
  initialWritingMode = "guided",
}: { initialKind?: ReviewSession["kind"]; initialWritingMode?: "guided" | "recall" } = {}) {
  const {
    t,
    language,
    now,
    setNow,
    setAttempt,
    cards,
    logs,
    latestLog,
    stored,
    sessionRef,
    writingMode,
    busy,
    notice,
    scoped,
    summary,
    session,
    current,
    sessionDone,
    filter,
    destinationError,
    changeFilter,
    changeWritingMode,
    action,
    rate,
    startSession,
    startRound,
    unreadable,
    heroState,
    hasWriting,
  } = useReviewSession({ initialKind, initialWritingMode });
  const refresh = useCallback(() => setNow(Date.now()), [setNow]);
  const [deck, setDeck] = useState<{ open: boolean; tab: DeckTab }>({ open: false, tab: "cards" });
  const openDeck = (tab: DeckTab) => setDeck({ open: true, tab });
  return (
    <DevicePronunciationProvider scope="review">
    <div className="grid gap-x-14 min-[1180px]:grid-cols-[minmax(0,760px)_minmax(250px,320px)]">
    <div className="min-w-0">
      <ReviewHero
        state={heroState}
        due={summary?.due.length ?? 0}
        inSession={session.completedIds.length > 0 && Boolean(current)}
        sessionLeft={session.cardIds.length - session.completedIds.length}
        nextDueAt={summary?.nextDueAt ?? null}
        streak={logs ? reviewStreak(logs, now) : 0}
        busy={busy}
        onStart={startRound}
        deck={
          cards ? (
            <Button
              variant="secondary"
              className="review-deck-button"
              aria-haspopup="dialog"
              aria-label={t("Deck, {count} cards", { count: cards.length })}
              onClick={() => openDeck(cards.length ? "cards" : "add")}
            >
              <DeckIcon aria-hidden="true" />
              <T params={{ count: cards.length }}>{"Deck · {count}"}</T>
            </Button>
          ) : null
        }
      />
      {cards?.length ? (
        <div className="review-filters mb-5 flex flex-wrap items-end gap-x-6 gap-y-4">
          <div className="grid gap-2">
            <span id="review-kind-label" className="max-md:sr-only text-(length:--type-label) font-semibold">
              <T>Review</T>
            </span>
            <SlidingGroup segmented role="group" aria-labelledby="review-kind-label">
              {kinds.map((option) => (
                <Button
                  key={option.value}
                  variant="secondary"
                  disabled={busy}
                  aria-pressed={filter === option.value}
                  onClick={() => changeFilter(option.value)}
                >
                  <T>{option.label}</T>
                </Button>
              ))}
            </SlidingGroup>
          </div>
          {hasWriting && filter !== "recognition" ? (
            <LabeledField label={t("Writing mode")} htmlFor="writing-mode">
              <Select value={writingMode} disabled={busy} onValueChange={changeWritingMode}>
                <SelectTrigger id="writing-mode" className="min-w-[15rem]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="guided"><T>Guided · character visible</T></SelectItem>
                  <SelectItem value="recall"><T>Recall · character hidden</T></SelectItem>
                </SelectContent>
              </Select>
            </LabeledField>
          ) : null}
        </div>
      ) : null}
      <PronunciationNotice />
      {notice ? (
        <Alert variant={notice.failed ? "error" : "success"} role={notice.failed ? undefined : "status"}>
          {notice.text}
          {notice.text === t(reviewNotices.paused) ? (
            <Button variant="link" onClick={() => openDeck("cards")}>
              <T>Open Deck</T>
            </Button>
          ) : null}
        </Alert>
      ) : null}
      {destinationError ? <Alert variant="error">{t(destinationError)}</Alert> : null}
      {latestLog?.previousCard ? (
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() =>
            void action(undoLastRating, reviewNotices.undone)
          }
        >
          <T>Undo last rating</T>
        </Button>
      ) : null}
      {unreadable ? (
        <Alert variant="error">
          <T>Your saved review cards could not be read. Check browser storage and retry.</T>
          <Button variant="secondary" onClick={() => setAttempt((count) => count + 1)}>
            <T>Retry</T>
          </Button>
        </Alert>
      ) : cards === undefined || stored === undefined ? (
        <div role="status" aria-label={t("Checking your cards")}>
          <p><T>Checking your cards...</T></p>
          <Skeleton className="data-[slot=skeleton]:h-50" />
        </div>
      ) : current ? (
        <div ref={sessionRef} className="scroll-mt-6">
          <div className="review-round mt-5 mb-3 grid gap-2">
            <p className="small muted m-0" role="status">
              <T params={{ done: session.completedIds.length, total: session.cardIds.length }}>{session.cardIds.length === 1 ? "{done} of {total} card rated this session" : "{done} of {total} cards rated this session"}</T>
            </p>
            <Progress
              value={session.completedIds.length}
              max={session.cardIds.length}
              aria-label={t("Cards rated this session")}
            />
            <ReviewStrip
              cards={session.cardIds.flatMap((id) => cards?.find((card) => card.id === id) ?? [])}
              currentId={current.id}
              now={now}
            />
          </div>
          <ReviewCardPanel
            key={`${current.id}:${writingMode}`}
            card={current}
            due={summary?.due.length ?? 0}
            enrolled={scoped.length}
            writingMode={writingMode}
            choices={cards ? meaningChoices(current, cards) : null}
            busy={busy}
            onRate={rate}
            onPause={() =>
              void action(
                () => pauseCard(current.id, true),
                reviewNotices.paused,
              )
            }
          />
        </div>
      ) : (
        <>
          {sessionDone ? (
            <div className="py-6">
              <h2><T>Review session complete</T></h2>
              <p>
                <T params={{ count: session.completedIds.length }}>{session.completedIds.length === 1 ? "{count} card rated. Paused or unavailable cards were left out." : "{count} cards rated. Paused or unavailable cards were left out."}</T>
              </p>
              {summary?.due.length ? (
                <Button disabled={busy} onClick={() => void startSession()}>
                  <T params={{ count: Math.min(REVIEW_ROUND_CAP, summary.due.length) }}>{summary.due.length === 1 ? t("Review another {count} card") : t("Review another {count} cards")}</T>
                </Button>
              ) : null}
            </div>
          ) : null}
          {!scoped.length ? (
            <StudyEmpty mascot>
              <h2>{cards?.length ? t("No cards of this type") : t("No review cards yet")}</h2>
              <p>
                {cards?.length ? (
                  <T>Show all card types, or add another chapter from Deck.</T>
                ) : (
                  <T>Review fills itself from quiz misses, flags, handwriting mistakes and lessons you study. You can also add a chapter now.</T>
                )}
              </p>
              {cards?.length ? (
                <Button variant="secondary" onClick={() => changeFilter("all")}>
                  <T>Show all cards</T>
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => openDeck("add")}>
                  <T>Add a chapter</T>
                </Button>
              )}
            </StudyEmpty>
          ) : summary?.paused === scoped.length ? (
            <StudyEmpty>
              <h2><T>All cards are paused</T></h2>
              <p><T>Resume any card from Deck; it keeps its existing schedule.</T></p>
              <Button variant="secondary" onClick={() => openDeck("cards")}>
                <T>Open Deck</T>
              </Button>
            </StudyEmpty>
          ) : !summary?.due.length ? (
            <StudyEmpty>
              <h2 className="flex items-center justify-center flex-wrap gap-2">
                <CircleCheckIcon
                  aria-hidden="true"
                  className="flex-none size-5 text-success-text"
                />
                <T>All caught up</T>
              </h2>
              <p>
                {summary?.nextDueAt
                  ? t("Your next review opens {date}.", { date: new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(new Date(summary.nextDueAt)) })
                  : t("Your next review opens when a scheduled card is due.")}
              </p>
            </StudyEmpty>
          ) : null}
        </>
      )}
      {cards ? (
          <DeckSheet
            open={deck.open}
            tab={deck.tab}
            cards={cards}
            onOpenChange={(open) => setDeck((value) => ({ ...value, open }))}
            onTabChange={(tab) => setDeck((value) => ({ ...value, tab }))}
            onChange={refresh}
          />
      ) : null}
    </div>
    {cards ? (
      <aside className="min-w-0" aria-label={t("Your review records")}>
        <SmartQueue onChange={refresh} hideIntro={!cards.length} />
        {cards.length ? (
          <>
            <ReviewForecast forecast={dueForecast(scoped, now)} />
            <MemoryOverview counts={memoryStages(scoped)} slipping={slippingCards(scoped)} />
          </>
        ) : null}
      </aside>
    ) : null}
    </div>
    </DevicePronunciationProvider>
  );
}
