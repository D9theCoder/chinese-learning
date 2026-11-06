"use client";
import { useState } from "react";
import type { ReviewCard } from "@/lib/storage/db.client";
import { pauseCard, removeCard } from "@/lib/review/fsrs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LabeledField } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StudyAlert } from "@/components/ui/study-alert";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { StudyFilterRow } from "@/components/review/SessionHeading";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

export default function CardBrowser({ cards }: { cards: ReviewCard[] }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [status, setStatus] = useState("all");
  const [limit, setLimit] = useState(20);
  const [removing, setRemoving] = useState<string | null>(null);
  const [save, setSave] = useState<{ status: "idle" | "saving" } | { status: "saved" | "failed"; text: string }>({ status: "idle" });
  const busy = save.status === "saving";
  const filtered = cards.filter(
    (card) =>
      (kind === "all" || card.kind === kind) &&
      (status === "all" || Boolean(card.suspended) === (status === "paused")) &&
      `${card.front}\n${card.back}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  async function change(action: () => Promise<unknown>, success: string) {
    setSave({ status: "saving" });
    try {
      await action();
      setRemoving(null);
      setSave({ status: "saved", text: success });
    } catch {
      setSave({ status: "failed", text: t("The card could not be updated. Check browser storage and retry.") });
    }
  }
  const pausedCount = cards.filter((card) => card.suspended).length;
  return (
    <div className="card-browser">
      <StudyFilterRow>
        <LabeledField label={t("Find an enrolled card")} htmlFor="card-query">
          <Input
            id="card-query"
            value={query}
            maxLength={100}
            onChange={(event) => {
              setQuery(event.target.value);
              setLimit(20);
            }}
            placeholder={t("Hanzi, pinyin, or meaning")}
          />
        </LabeledField>
        <LabeledField label={t("Card type")} htmlFor="card-kind">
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
              <SelectItem value="all"><T>All types</T></SelectItem>
              <SelectItem value="recognition"><T>Recognition</T></SelectItem>
              <SelectItem value="writing"><T>Writing</T></SelectItem>
            </SelectContent>
          </Select>
        </LabeledField>
        <LabeledField label={t("Card status")} htmlFor="card-status">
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
              <SelectItem value="all"><T>All cards</T></SelectItem>
              <SelectItem value="active"><T>Active</T></SelectItem>
              <SelectItem value="paused"><T>Paused</T></SelectItem>
            </SelectContent>
          </Select>
        </LabeledField>
      </StudyFilterRow>
      {save.status === "failed" ? <StudyAlert variant="error">{save.text}</StudyAlert> : null}
      {save.status === "saved" ? <StudyAlert variant="success">{save.text}</StudyAlert> : null}
      <p className="small muted" role="status">
        <T params={{ count: filtered.length, paused: pausedCount }}>{filtered.length === 1 ? "{count} matching card · {paused} paused" : "{count} matching cards · {paused} paused"}</T>
      </p>
      {!filtered.length ? (
        <StudyEmpty>
          <h2><T>No matching cards</T></h2>
          <p><T>Change the filters or add vocabulary from its detail sheet.</T></p>
        </StudyEmpty>
      ) : (
        <ul className="list-none p-0 card-browser-list">
          {filtered.slice(0, limit).map((card) => (
            <li key={card.id}>
              <div>
                <strong lang="zh-Hans" className="zh">
                  {card.front}
                </strong>
                <p className="small muted">
                  {card.kind === "writing" ? t("Writing") : t("Recognition")} ·{" "}
                  {card.suspended ? t("Paused") : t("Active")}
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
                        ? t("Card resumed. Its existing schedule is retained.")
                        : t("Card paused. It will stay out of review until resumed."),
                    )
                  }
                >
                  {card.suspended ? t("Resume card") : t("Pause card")}
                </Button>
                {removing === card.id ? (
                  <div className="[flex-basis:100%] remove-card-confirmation">
                    <p>
                      <T>Remove this card and its schedule? Review history is retained. You can enroll it again later.</T>
                    </p>
                    <Button
                      variant="destructive"
                      disabled={busy}
                      onClick={() =>
                        void change(() => removeCard(card.id), "Card removed. Review history was retained.")
                      }
                    >
                      <T>Remove card</T>
                    </Button>
                    <Button variant="ghost" disabled={busy} onClick={() => setRemoving(null)}>
                      <T>Cancel</T>
                    </Button>
                  </div>
                ) : (
                  <Button variant="ghost" disabled={busy} onClick={() => setRemoving(card.id)}>
                    <T>Remove…</T>
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {filtered.length > limit ? (
        <Button variant="secondary" onClick={() => setLimit((value) => value + 20)}>
          <T>Load more cards</T>
        </Button>
      ) : null}
    </div>
  );
}
