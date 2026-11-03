"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type ReviewCard, type ReviewSession } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { LabeledField } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CircleCheck } from "lucide-react";
import { Rating } from "ts-fsrs";
import { pauseCard, rateCard, undoLastRating } from "@/lib/review/fsrs";
import { summarizeReviewCards } from "@/lib/review/summary";
import { PinyinText } from "@/components/ui/pinyin-text";
import { useStudyDestination } from "@/lib/navigation/use-study-destination";
import { writingHref } from "@/lib/navigation/return-context";
import { sessionHeadingClass, studyFilterRowClass, studyEmptyClass } from "@/components/ui/class-names";
import { cn } from "@/lib/utils";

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

export function ReviewPage({
  initialKind,
  initialWritingMode = "guided",
}: { initialKind?: ReviewSession["kind"]; initialWritingMode?: "guided" | "recall" } = {}) {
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
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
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
      ? { id: "review", href: reviewRoute, label: "Vocabulary review", itemId: current.sourceItemId }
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
      setNow(Date.now());
      setFailed(false);
      setMessage(success);
    } catch (error) {
      setFailed(true);
      setMessage(
        error instanceof Error && /changed|paused|Undo is unavailable|No rating/u.test(error.message)
          ? error.message
          : "Your review change could not be saved. Check browser storage and retry.",
      );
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
      setFailed(false);
      setMessage("Rating saved. The next review is scheduled on this device.");
    } catch (error) {
      setFailed(true);
      setMessage(
        error instanceof Error && /changed|paused/u.test(error.message)
          ? error.message
          : "Rating could not be saved. Check browser storage and retry.",
      );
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
  return (
    <div className="max-w-145">
      <div className="mb-7.5 page-intro">
        <h1>Vocabulary review</h1>
        <p>
          Your enrolled recognition and writing cards. Review up to ten cards at a time, then take a break.
        </p>
      </div>
      <div className={cn(studyFilterRowClass, "study-filter-row")}>
        <LabeledField label="Review type" htmlFor="review-kind">
          <Select
            value={filter}
            disabled={busy}
            onValueChange={(value) => changeFilter(value as ReviewSession["kind"])}
          >
            <SelectTrigger id="review-kind">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Recognition and writing</SelectItem>
              <SelectItem value="recognition">Recognition only</SelectItem>
              <SelectItem value="writing">Writing only</SelectItem>
            </SelectContent>
          </Select>
        </LabeledField>
        <LabeledField label="Writing mode" htmlFor="writing-mode">
          <Select value={writingMode} disabled={busy} onValueChange={changeWritingMode}>
            <SelectTrigger id="writing-mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="guided">Guided · character visible</SelectItem>
              <SelectItem value="recall">Recall · character hidden</SelectItem>
            </SelectContent>
          </Select>
        </LabeledField>
      </div>
      {message ? (
        <Alert variant={failed ? "error" : "success"} role={failed ? undefined : "status"}>
          {message}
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
          Undo last rating
        </Button>
      ) : null}
      {cards === null || stored === "unavailable" ? (
        <Alert variant="error">
          Your saved review cards could not be read. Check browser storage and retry.
          <Button variant="secondary" onClick={() => setAttempt((count) => count + 1)}>
            Retry
          </Button>
        </Alert>
      ) : cards === undefined || stored === undefined ? (
        <div role="status" aria-label="Checking your cards">
          <p>Checking your cards...</p>
          <Skeleton className="data-[slot=skeleton]:h-50" />
        </div>
      ) : current ? (
        <>
          <p className="small muted mt-5 mb-2.5" role="status">
            {session.completedIds.length} of {session.cardIds.length}{" "}
            {session.cardIds.length === 1 ? "card" : "cards"} rated this session
          </p>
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
        </>
      ) : (
        <>
          {sessionDone ? (
            <div className="py-6">
              <h2>Review session complete</h2>
              <p>
                {session.completedIds.length} {session.completedIds.length === 1 ? "card" : "cards"} rated.
                Paused or unavailable cards were left out.
              </p>
              {summary?.due.length ? (
                <Button disabled={busy} onClick={() => void startSession()}>
                  Review another {Math.min(10, summary.due.length)}{" "}
                  {summary.due.length === 1 ? "card" : "cards"}
                </Button>
              ) : null}
            </div>
          ) : null}
          {!scoped.length ? (
            <Empty className={studyEmptyClass}>
              <h2>{cards.length ? "No cards of this type" : "No review cards yet"}</h2>
              <p>
                Enrollment is always your choice. Add a source vocabulary entry to review from its detail
                sheet.
              </p>
              <Button asChild>
                <Link href="/vocabulary">Explore vocabulary</Link>
              </Button>
            </Empty>
          ) : summary?.paused === scoped.length ? (
            <Empty className={studyEmptyClass}>
              <h2>All cards are paused</h2>
              <p>Open Manage cards to resume any card with its existing schedule.</p>
            </Empty>
          ) : !summary?.due.length ? (
            <Empty className={studyEmptyClass}>
              <h2 className="flex items-center justify-center flex-wrap gap-2">
                <CircleCheck
                  aria-hidden="true"
                  className="flex-none w-[1.35rem] h-[1.35rem] text-success-text"
                />
                All caught up
              </h2>
              <p>
                {summary?.nextDueAt
                  ? `Your next review opens ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(summary.nextDueAt))}.`
                  : "Your next review opens when a scheduled card is due."}
              </p>
            </Empty>
          ) : null}
        </>
      )}
      {cards ? (
        <details
          className="mt-7 border-t border-t-border pt-4 review-manager"
          onToggle={(event) => setManage(event.currentTarget.open)}
        >
          <summary>Manage cards · {cards.length} enrolled</summary>
          {manage ? <CardBrowser cards={cards} /> : null}
        </details>
      ) : null}
    </div>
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
  const [revealed, setRevealed] = useState(false);
  const back = card.back.split("\n");
  const recall = card.kind === "writing" && writingMode === "recall";
  return (
    <Card
      className="block gap-0 bg-card rounded-(--radius) p-6 mb-6.5 review-card"
      data-state={revealed ? "revealed" : "front"}
    >
      <div className={cn(sessionHeadingClass, "session-heading")}>
        <span className="small muted">
          {due} {due === 1 ? "card" : "cards"} due · {enrolled} enrolled ·{" "}
          {card.kind === "writing" ? "Writing" : "Recognition"}
        </span>
        <Button variant="ghost" disabled={busy} onClick={onPause}>
          Pause this card
        </Button>
      </div>
      {recall ? (
        <WritingRecall card={card} revealed={revealed} onReveal={() => setRevealed(true)} />
      ) : (
        <>
          <div
            className="text-(length:--type-review) text-center my-7 mx-0 font-[450] review-front"
            lang="zh-Hans"
          >
            {card.front}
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
                  back[0] || "No additional source text is supplied."
                )}
              </div>
              {card.kind === "writing" ? (
                <Button asChild variant="secondary" className="w-full button-block">
                  <Link href={writingHref(card.front, { sourceId: card.sourceItemId, returnTo: "/review" })}>
                    Open writing practice
                  </Link>
                </Button>
              ) : null}
            </div>
          ) : (
            <Button className="w-full button-block" onClick={() => setRevealed(true)}>
              {card.kind === "writing" ? "Show writing review actions" : "Reveal source meaning"}
            </Button>
          )}
        </>
      )}
      {revealed ? (
        <>
          <ul className={cn(ratingGuideClass, "rating-guide")} id="rating-guide">
            {ratings.map((item) => (
              <li key={item.rating}>
                <strong>{item.label}:</strong> {item.recall}
              </li>
            ))}
          </ul>
          <div
            className="grid [grid-template-columns:1fr_1fr] gap-2.5 rating-buttons"
            role="group"
            aria-label="How well did you recall it?"
            aria-describedby="rating-guide"
          >
            {ratings.map((item) => (
              <Button
                key={item.rating}
                variant="secondary"
                disabled={busy}
                data-rating={item.label.toLowerCase()}
                onClick={() => void onRate(item.rating)}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </>
      ) : null}
      <p className="small muted mt-5">
        Writing mistakes do not determine this rating. Recognition review is separate from writing practice.
      </p>
    </Card>
  );
}
