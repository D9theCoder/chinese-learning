"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type ReviewCard, type ReviewSession } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LabeledField } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { Progress } from "@/components/ui/progress";
import { CircleCheck } from "lucide-react";
import { Rating } from "ts-fsrs";
import { pauseCard, rateCard, undoLastRating } from "@/lib/review/fsrs";
import { summarizeReviewCards } from "@/lib/review/summary";
import { dueForecast, intervalPreview, memoryStages, reviewStreak, slippingCards } from "@/lib/review/insights";
import { DevicePronunciationProvider, PronunciationNotice, SoundButton } from "@/components/express/Pronunciation";
import { ReviewHero } from "@/components/review/ReviewHero";
import { MemoryOverview } from "@/components/review/MemoryOverview";
import { AddWords } from "@/components/review/AddWords";
import { PinyinText } from "@/components/ui/pinyin-text";
import { useStudyDestination } from "@/lib/navigation/use-study-destination";
import { writingHref } from "@/lib/navigation/return-context";
import { cn } from "@/lib/utils";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { SessionHeading } from "@/components/review/SessionHeading";
import { useLanguage, useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

const ratingGuideClass =
  "grid gap-1 mt-0 mb-3.5 mx-0 p-0 list-none text-(length:--type-label) text-muted-foreground";

const reviewAnswerClass =
  "[transform-origin:top_center] [animation:review-unfold_var(--motion-reveal)_var(--motion-ease-out)]";

const CardBrowser = dynamic(() => import("./CardBrowser"));
const WritingRecall = dynamic(() => import("./WritingRecall"));
const ratings = [
  { rating: Rating.Again, label: "Again", recall: "I could not recall it." },
  { rating: Rating.Hard, label: "Hard", recall: "I recalled it, but only with effort." },
  { rating: Rating.Good, label: "Good", recall: "I recalled it correctly." },
  { rating: Rating.Easy, label: "Easy", recall: "I recalled it immediately." },
] as const;
const kinds = [
  { value: "all", label: "All cards" },
  { value: "recognition", label: "Recognition" },
  { value: "writing", label: "Writing" },
] as const;

export function ReviewPage({
  initialKind,
  initialWritingMode = "guided",
}: { initialKind?: ReviewSession["kind"]; initialWritingMode?: "guided" | "recall" } = {}) {
  const { t, language } = useLanguage();
  const [now, setNow] = useState(() => Date.now());
  const [attempt, setAttempt] = useState(0);
  const cards = useLiveQuery(async () => {
    try {
      return await db.reviewCards.toArray();
    } catch {
      return null;
    }
  }, [attempt]);
  const stored = useLiveQuery(async () => {
    try {
      return (await db.reviewSessions.get("current")) ?? null;
    } catch {
      return "unavailable" as const;
    }
  }, [attempt]);
  const logs = useLiveQuery(async () => {
    try {
      return await db.reviewLogs.orderBy("reviewedAt").reverse().limit(400).toArray();
    } catch {
      return [];
    }
  }, [attempt]);
  const sessionRef = useRef<HTMLDivElement>(null);
  const latestLog = useLiveQuery(async () => {
    try {
      return (await db.reviewLogs.orderBy("reviewedAt").last()) ?? null;
    } catch {
      return null;
    }
  }, [attempt]);
  const [kind, setKind] = useState<ReviewSession["kind"] | null>(initialKind ?? null);
  const [writingMode, setWritingMode] = useState<string>(initialWritingMode);
  const [manage, setManage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const saved = stored && stored !== "unavailable" ? stored : null;
  const filter = kind ?? saved?.kind ?? "all";
  const scoped = cards?.filter((card) => filter === "all" || card.kind === filter) ?? [];
  const summary = cards ? summarizeReviewCards(scoped, now) : null;
  const session: ReviewSession =
    saved?.kind === filter && saved.cardIds.some((id) => cards?.some((card) => card.id === id))
      ? saved
      : {
          id: "current",
          cardIds: summary?.due.slice(0, 10).map((card) => card.id) ?? [],
          completedIds: [],
          kind: filter,
          updatedAt: "",
        };
  const dueById = new Map(summary?.due.map((card) => [card.id, card]));
  const current = session.cardIds
    .filter((id) => !session.completedIds.includes(id))
    .map((id) => dueById.get(id))
    .find(Boolean);
  const sessionDone = session.cardIds.length > 0 && !current;
  const reviewRoute = `/review?kind=${filter}&mode=${writingMode}`;
  const destinationError = useStudyDestination(
    cards && current
      ? { id: "review", href: reviewRoute, label: t("Vocabulary review"), itemId: current.sourceItemId }
      : null,
  );
  function changeFilter(value: ReviewSession["kind"]) {
    setKind(value);
    window.history.replaceState(null, "", `/review?kind=${value}&mode=${writingMode}`);
  }
  function changeWritingMode(value: string) {
    setWritingMode(value);
    window.history.replaceState(null, "", `/review?kind=${filter}&mode=${value}`);
  }
  async function action(run: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await run();
      setNow(new Date().getTime());
      setNotice({ text: success, failed: false });
    } catch (error) {
      setNotice({
        text:
          error instanceof Error && /changed|paused|Undo is unavailable|No rating/u.test(error.message)
            ? error.message
            : t("Your review change could not be saved. Check browser storage and retry."),
        failed: true,
      });
    } finally {
      setBusy(false);
    }
  }
  async function rate(rating: Rating) {
    if (!current || rating === Rating.Manual) return;
    setBusy(true);
    try {
      const at = await rateCard(current.id, rating, session, current, saved);
      setNow(at);
      setNotice({ text: t("Rating saved. The next review is scheduled on this device."), failed: false });
    } catch (error) {
      setNotice({
        text:
          error instanceof Error && /changed|paused/u.test(error.message)
            ? error.message
            : t("Rating could not be saved. Check browser storage and retry."),
        failed: true,
      });
    } finally {
      setBusy(false);
    }
  }
  const startSession = () =>
    action(
      () =>
        db.reviewSessions.put({
          id: "current",
          cardIds: summary?.due.slice(0, 10).map((card) => card.id) ?? [],
          completedIds: [],
          kind: filter,
          updatedAt: new Date().toISOString(),
        }),
      "A new review session is ready.",
    );
  const heroState =
    cards === null || stored === "unavailable"
      ? "failed"
      : cards === undefined || stored === undefined
        ? "loading"
        : !scoped.length
          ? "empty"
          : summary?.due.length
            ? "due"
            : "caught-up";
  function startRound() {
    if (current) goToCard();
    else void startSession().then(goToCard);
  }
  function goToCard() {
    const panel = sessionRef.current;
    panel?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    panel?.querySelector<HTMLElement>("[data-review-primary]")?.focus({ preventScroll: true });
  }
  const hasWriting = Boolean(cards?.some((card) => card.kind === "writing"));
  return (
    <DevicePronunciationProvider scope="review">
    <div className="max-w-215">
      <ReviewHero
        state={heroState}
        due={summary?.due.length ?? 0}
        inSession={session.completedIds.length > 0 && Boolean(current)}
        sessionLeft={session.cardIds.length - session.completedIds.length}
        nextDueAt={summary?.nextDueAt ?? null}
        streak={logs ? reviewStreak(logs, now) : 0}
        forecast={cards ? dueForecast(scoped, now) : []}
        busy={busy}
        onStart={startRound}
      />
      {cards?.length ? (
        <div className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-4">
          <div className="grid gap-2">
            <span id="review-kind-label" className="text-(length:--type-label) font-semibold">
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
        </Alert>
      ) : null}
      {destinationError ? <Alert variant="error">{destinationError}</Alert> : null}
      {latestLog?.previousCard ? (
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() =>
            void action(undoLastRating, "Last rating undone. The previous schedule was restored.")
          }
        >
          <T>Undo last rating</T>
        </Button>
      ) : null}
      {cards === null || stored === "unavailable" ? (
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
          <div className="mt-5 mb-3 grid gap-2">
            <p className="small muted m-0" role="status">
              <T params={{ done: session.completedIds.length, total: session.cardIds.length }}>{session.cardIds.length === 1 ? "{done} of {total} card rated this session" : "{done} of {total} cards rated this session"}</T>
            </p>
            <Progress
              value={session.completedIds.length}
              max={session.cardIds.length}
              aria-label={t("Cards rated this session")}
            />
          </div>
          <ReviewCardPanel
            key={`${current.id}:${writingMode}`}
            card={current}
            due={summary?.due.length ?? 0}
            enrolled={scoped.length}
            writingMode={writingMode}
            busy={busy}
            onRate={rate}
            onPause={() =>
              void action(
                () => pauseCard(current.id, true),
                "Card paused. Resume it in Manage cards whenever you want.",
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
                  <T params={{ count: Math.min(10, summary.due.length) }}>{summary.due.length === 1 ? t("Review another {count} card") : t("Review another {count} cards")}</T>
                </Button>
              ) : null}
            </div>
          ) : null}
          {!scoped.length ? (
            <StudyEmpty>
              <h2>{cards.length ? t("No cards of this type") : t("No review cards yet")}</h2>
              <p>
                <T>Enrollment is always your choice. Add a whole chapter below, or a single entry from its detail sheet in any word list.</T>
              </p>
              <Button asChild variant="secondary">
                <Link href="/vocabulary"><T>Explore vocabulary</T></Link>
              </Button>
            </StudyEmpty>
          ) : summary?.paused === scoped.length ? (
            <StudyEmpty>
              <h2><T>All cards are paused</T></h2>
              <p><T>Open Manage cards to resume any card with its existing schedule.</T></p>
            </StudyEmpty>
          ) : !summary?.due.length ? (
            <StudyEmpty>
              <h2 className="flex items-center justify-center flex-wrap gap-2">
                <CircleCheck
                  aria-hidden="true"
                  className="flex-none w-[1.35rem] h-[1.35rem] text-success-text"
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
        <>
          <MemoryOverview counts={memoryStages(scoped)} slipping={slippingCards(scoped)} />
          <AddWords cards={cards} open={!cards.length} onChange={() => setNow(new Date().getTime())} />
        </>
      ) : null}
      {cards ? (
        <details
          className="mt-7 border-t border-t-border pt-4 review-manager"
          onToggle={(event) => setManage(event.currentTarget.open)}
        >
          <summary><T params={{ count: cards.length }}>{"Manage cards · {count} enrolled"}</T></summary>
          {manage ? <CardBrowser cards={cards} /> : null}
        </details>
      ) : null}
    </div>
    </DevicePronunciationProvider>
  );
}

function ReviewCardPanel({
  card,
  due,
  enrolled,
  writingMode,
  busy,
  onRate,
  onPause,
}: {
  card: ReviewCard;
  due: number;
  enrolled: number;
  writingMode: string;
  busy: boolean;
  onRate: (rating: Rating) => Promise<void>;
  onPause: () => void;
}) {
  const t = useT();
  const [revealed, setRevealed] = useState(false);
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
      if (!revealed && !recall && (event.key === " " || event.key === "Enter")) {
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
  }, [busy, onRate, recall, revealed]);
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
                {back.length > 1 ? (
                  <>
                    <div className="pinyin">
                      <PinyinText>{back[0]}</PinyinText>
                    </div>
                    <div>{back.slice(1).join("\n")}</div>
                  </>
                ) : (
                  back[0] || t("No additional source text is supplied.")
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
          ) : (
            <Button className="w-full button-block" data-review-primary onClick={() => setRevealed(true)}>
              {card.kind === "writing" ? t("Show writing review actions") : t("Reveal source meaning")}
            </Button>
          )}
        </>
      )}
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
        <span className="max-md:hidden"> <T>Keys: Space reveals, 1–4 rate.</T></span>
      </p>
    </Card>
  );
}
