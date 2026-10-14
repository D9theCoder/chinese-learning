"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { Rating } from "ts-fsrs";
import { rateCard } from "@/lib/review/fsrs";

export function ReviewPage() {
  const [now, setNow] = useState(() => Date.now());
  const cards = useLiveQuery(
    () => db.reviewCards.where("due").belowOrEqual(now).sortBy("due"),
    [now],
  );
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const current = cards?.[0];
  async function rate(rating: Rating) {
    if (!current || rating === Rating.Manual) return;
    setBusy(true);
    try {
      const reviewedAt = await rateCard(current.id, rating);
      setRevealed(false);
      setNow(reviewedAt);
      setMessage("Rating saved. The next review is scheduled on this device.");
    } catch {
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
        <p className="notice" role="status">
          {message}
        </p>
      ) : null}
      {current ? (
        <div className="panel">
          <span className="small muted">
            {cards?.length} cards due ·{" "}
            {current.kind === "writing" ? "Writing" : "Recognition"}
          </span>
          <div className="review-front" lang="zh-Hans">
            {current.front}
          </div>
          {revealed ? (
            <>
              <div className="review-back">
                {current.back || "No additional source text is supplied."}
              </div>
              {current.kind === "writing" ? (
                <a
                  className="button button-secondary"
                  style={{ width: "100%", marginBottom: 16 }}
                  href={`/writing?character=${encodeURIComponent(current.front)}&source=${current.sourceItemId}`}
                >
                  Open writing practice
                </a>
              ) : null}
              <div className="rating-buttons">
                {[
                  { rating: Rating.Again, label: "Again" },
                  { rating: Rating.Hard, label: "Hard" },
                  { rating: Rating.Good, label: "Good" },
                  { rating: Rating.Easy, label: "Easy" },
                ].map((item) => (
                  <Button
                    key={item.rating}
                    variant={
                      item.rating === Rating.Good ? "default" : "secondary"
                    }
                    disabled={busy}
                    onClick={() => void rate(item.rating)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <Button style={{ width: "100%" }} onClick={() => setRevealed(true)}>
              {current.kind === "writing"
                ? "Show writing review actions"
                : "Reveal source meaning"}
            </Button>
          )}
          <p className="small muted" style={{ marginTop: 20 }}>
            Writing mistakes do not determine this rating. Recognition review is
            separate from writing practice.
          </p>
        </div>
      ) : (
        <div className="empty">
          <h2>
            {cards === undefined
              ? "Checking your cards…"
              : "No vocabulary cards are due"}
          </h2>
          <p>
            Add a source vocabulary entry to review from its detail sheet.
            Enrollment is always your choice.
          </p>
          <a className="button button-primary" href="/vocabulary">
            Explore vocabulary
          </a>
        </div>
      )}
    </div>
  );
}
