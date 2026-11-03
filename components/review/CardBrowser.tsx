"use client";
import { useState } from "react";
import type { ReviewCard } from "@/lib/storage/db.client";
import { pauseCard, removeCard } from "@/lib/review/fsrs";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { LabeledField } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StudyAlert } from "@/components/ui/study-alert";
import { studyFilterRowClass, studyEmptyClass } from "@/components/ui/class-names";
import { cn } from "@/lib/utils";

export default function CardBrowser({ cards }: { cards: ReviewCard[] }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [status, setStatus] = useState("all");
  const [limit, setLimit] = useState(20);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const filtered = cards.filter(
    (card) =>
      (kind === "all" || card.kind === kind) &&
      (status === "all" || Boolean(card.suspended) === (status === "paused")) &&
      `${card.front}\n${card.back}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  async function change(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      setRemoving(null);
      setMessage(success);
    } catch {
      setError("The card could not be updated. Check browser storage and retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="card-browser">
      <div className={cn(studyFilterRowClass, "study-filter-row")}>
        <LabeledField label="Find an enrolled card" htmlFor="card-query">
          <Input
            id="card-query"
            value={query}
            maxLength={100}
            onChange={(event) => {
              setQuery(event.target.value);
              setLimit(20);
            }}
            placeholder="Hanzi, pinyin, or meaning"
          />
        </LabeledField>
        <LabeledField label="Card type" htmlFor="card-kind">
          <Select
            value={kind}
            onValueChange={(value) => {
              setKind(value);
              setLimit(20);
            }}
          >
            <SelectTrigger id="card-kind">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="recognition">Recognition</SelectItem>
              <SelectItem value="writing">Writing</SelectItem>
            </SelectContent>
          </Select>
        </LabeledField>
        <LabeledField label="Card status" htmlFor="card-status">
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setLimit(20);
            }}
          >
            <SelectTrigger id="card-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All cards</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="paused">Paused</SelectItem>
            </SelectContent>
          </Select>
        </LabeledField>
      </div>
      {error ? <StudyAlert variant="error">{error}</StudyAlert> : null}
      {message ? <StudyAlert variant="success">{message}</StudyAlert> : null}
      <p className="small muted" role="status">
        {filtered.length} matching {filtered.length === 1 ? "card" : "cards"} ·{" "}
        {cards.filter((card) => card.suspended).length} paused
      </p>
      {!filtered.length ? (
        <Empty className={studyEmptyClass}>
          <h2>No matching cards</h2>
          <p>Change the filters or add vocabulary from its detail sheet.</p>
        </Empty>
      ) : (
        <ul className="list-none p-0 card-browser-list">
          {filtered.slice(0, limit).map((card) => (
            <li key={card.id}>
              <div>
                <strong lang="zh-Hans" className="zh">
                  {card.front}
                </strong>
                <p className="small muted">
                  {card.kind === "writing" ? "Writing" : "Recognition"} ·{" "}
                  {card.suspended ? "Paused" : "Active"}
                </p>
                <p className="[white-space:pre-line] [overflow-wrap:anywhere]">{card.back}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 study-inline-actions">
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    void change(
                      () => pauseCard(card.id, !card.suspended),
                      card.suspended
                        ? "Card resumed. Its existing schedule is retained."
                        : "Card paused. It will stay out of review until resumed.",
                    )
                  }
                >
                  {card.suspended ? "Resume card" : "Pause card"}
                </Button>
                {removing === card.id ? (
                  <div className="[flex-basis:100%] remove-card-confirmation">
                    <p>
                      Remove this card and its schedule? Review history is retained. You can enroll it again
                      later.
                    </p>
                    <Button
                      variant="destructive"
                      disabled={busy}
                      onClick={() =>
                        void change(() => removeCard(card.id), "Card removed. Review history was retained.")
                      }
                    >
                      Remove card
                    </Button>
                    <Button variant="ghost" disabled={busy} onClick={() => setRemoving(null)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button variant="ghost" disabled={busy} onClick={() => setRemoving(card.id)}>
                    Remove…
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {filtered.length > limit ? (
        <Button variant="secondary" onClick={() => setLimit((value) => value + 20)}>
          Load more cards
        </Button>
      ) : null}
    </div>
  );
}
