"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Rating } from "ts-fsrs";
import { rateCard } from "@/lib/review/fsrs";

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
  const cards = useLiveQuery(
    () => db.reviewCards.where("due").belowOrEqual(now).sortBy("due"),
    [now],
  );
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const current = cards?.[0];
  const back = (current?.back ?? "").split("\n");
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
      {cards === undefined ? (
        <div role="status" aria-label="Checking your cards">
          <p>Checking your cards…</p>
          <Skeleton className="large" />
        </div>
      ) : current ? (
        <Card className="panel">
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
                {back.length > 1 ? (
                  <>
                    <div className="pinyin">{back[0]}</div>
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
                    onClick={() => void rate(item.rating)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            </>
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
      ) : (
        <Empty className="study-empty">
          <h2>No vocabulary cards are due</h2>
          <p>
            Add a source vocabulary entry to review from its detail sheet.
            Enrollment is always your choice.
          </p>
          <Button asChild>
            <a href="/vocabulary">Explore vocabulary</a>
          </Button>
        </Empty>
      )}
    </div>
  );
}
