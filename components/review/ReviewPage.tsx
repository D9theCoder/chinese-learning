"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { CircleCheck } from "lucide-react";
import { Rating } from "ts-fsrs";
import { rateCard } from "@/lib/review/fsrs";
import { summarizeReviewCards } from "@/lib/review/summary";
import { PinyinText } from "@/components/ui/pinyin-text";

const ratings = [
  { rating: Rating.Again, label: "Again", recall: "I could not recall it." },
  {
    rating: Rating.Hard,
    label: "Hard",
    recall: "I recalled it, but only with effort.",
  },
  { rating: Rating.Good, label: "Good", recall: "I recalled it correctly." },
  { rating: Rating.Easy, label: "Easy", recall: "I recalled it immediately." },
] as const;
export function ReviewPage() {
  const [now, setNow] = useState(() => Date.now());
  const [attempt, setAttempt] = useState(0);
  // One snapshot of every enrolled card; due/caught-up states derive from it,
  // so loading is never presented as an empty enrollment.
  const cards = useLiveQuery(
    async () => {
      try { return await db.reviewCards.toArray(); }
      catch { return null; }
    },
    [attempt],
  );
  const cardsFailed = cards === null;
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const summary = cards === undefined || cards === null
    ? null
    : summarizeReviewCards(cards, now);
  const current = summary?.due[0];
  const back = (current?.back ?? "").split("\n");
  const nextDue = summary?.nextDueAt ?? null;
  async function rate(rating: Rating) {
    if (!current || rating === Rating.Manual) return;
    setBusy(true);
    try {
      const reviewedAt = await rateCard(current.id, rating);
      setRevealed(false);
      setNow(reviewedAt);
      setFailed(false);
      setMessage("Rating saved. The next review is scheduled on this device.");
    } catch {
      setFailed(true);
      setMessage("Rating could not be saved. Check browser storage and retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="practice-region">
      <div className="page-intro">
        <h1>Vocabulary review</h1>
        <p>
          Your enrolled recognition and writing cards. Choose a rating based on
          your recall.
        </p>
      </div>
      {message ? (
        <Alert
          variant={failed ? "error" : "success"}
          role={failed ? undefined : "status"}
        >
          {message}
        </Alert>
      ) : null}
      {cardsFailed ? (
        <Alert variant="error">
          Your saved review cards could not be read. Check browser storage and retry.
          <Button variant="secondary" onClick={() => setAttempt((count) => count + 1)}>
            Retry
          </Button>
        </Alert>
      ) : cards === undefined ? (
        <div role="status" aria-label="Checking your cards">
          <p>Checking your cards...</p>
          <Skeleton className="large" />
        </div>
      ) : current ? (
        <Card
          className="panel review-card"
          data-state={revealed ? "revealed" : "front"}
        >
          <span className="small muted">
            {summary?.due.length} cards due · {summary?.enrolled} enrolled ·{" "}
            {current.kind === "writing" ? "Writing" : "Recognition"}
          </span>
          <div className="review-front" lang="zh-Hans">
            {current.front}
          </div>
          {revealed ? (
            <div className="review-answer">
              <div className="review-back">
                {back.length > 1 ? (
                  <>
                    <div className="pinyin"><PinyinText>{back[0]}</PinyinText></div>
                    <div>{back.slice(1).join("\n")}</div>
                  </>
                ) : (
                  back[0] || "No additional source text is supplied."
                )}
              </div>
              {current.kind === "writing" ? (
                <Button
                  asChild
                  variant="secondary"
                  className="button-block"
                  style={{ marginBottom: 16 }}
                >
                  <a
                    href={`/writing?character=${encodeURIComponent(current.front)}&source=${current.sourceItemId}`}
                  >
                    Open writing practice
                  </a>
                </Button>
              ) : null}
              <ul className="rating-guide" id="rating-guide">
                {ratings.map((item) => (
                  <li key={item.rating}>
                    <strong>{item.label}:</strong> {item.recall}
                  </li>
                ))}
              </ul>
              <div
                className="rating-buttons"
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
                    onClick={() => void rate(item.rating)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <Button className="button-block" onClick={() => setRevealed(true)}>
              {current.kind === "writing"
                ? "Show writing review actions"
                : "Reveal source meaning"}
            </Button>
          )}
          <p className="small muted" style={{ marginTop: 20 }}>
            Writing mistakes do not determine this rating. Recognition review is
            separate from writing practice.
          </p>
        </Card>
      ) : summary && summary.enrolled === 0 ? (
        <Empty className="study-empty">
          <h2>No review cards yet</h2>
          <p>
            Enrollment is always your choice. Add a source vocabulary entry to
            review from its detail sheet.
          </p>
          <Button asChild>
            <a href="/vocabulary">Explore vocabulary</a>
          </Button>
        </Empty>
      ) : (
        <Empty className="study-empty">
          <h2 className="caught-up-heading">
            <CircleCheck aria-hidden="true" className="caught-up-check" />
            All caught up
          </h2>
          <p>
            {nextDue !== null
              ? `Your next review opens ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(nextDue))}.`
              : "Your next review opens when a scheduled card is due."}
          </p>
        </Empty>
      )}
    </div>
  );
}
