"use client";
import { useEffect, useState } from "react";
import { SparklesIcon, UndoIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { withdrawUnrated } from "@/lib/review/fsrs";
import { fillReviewQueue, type QueueFill } from "@/lib/review/auto-queue.client";
import { autoQueueEnabled, setAutoQueueEnabled } from "@/lib/review/queue-hints.client";
import type { QueueReason } from "@/lib/review/auto-queue";
import { useT } from "@/lib/i18n/LanguageProvider";

const reasonLabels: Record<QueueReason, string> = {
  missed: "{count} missed in a quiz",
  exerciseMissed: "{count} missed in an exercise",
  flagged: "{count} you flagged",
  mistakes: "{count} with a character you wrote with mistakes",
  studied: "{count} from lessons you studied",
};

/** Keeps review supplied without manual enrollment: on arrival it tops the
 * waiting pile up from the learner's own study and says what it added and why.
 * Every addition can be taken back, and the whole behaviour can be turned off. */
export function SmartQueue({ onChange, hideIntro = false }: { onChange: () => void; hideIntro?: boolean }) {
  const t = useT();
  const [enabled, setEnabled] = useState(true);
  const [fill, setFill] = useState<QueueFill | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const on = autoQueueEnabled();
    let live = true;
    // Read after mount so the server and first client render agree.
    void Promise.resolve(on).then((value) => live && setEnabled(value));
    if (on) {
      void fillReviewQueue()
        .then((result) => {
          if (!live || !result.added.length) return;
          setFill(result);
          onChange();
        })
        // Offline or unreadable storage: review still works with the cards it has.
        .catch(() => undefined);
    }
    return () => {
      live = false;
    };
  }, [onChange]);
  const toggle = () => {
    setAutoQueueEnabled(!enabled);
    setEnabled(!enabled);
  };
  const undo = async () => {
    if (!fill) return;
    setBusy(true);
    try {
      await withdrawUnrated(fill.added);
      setFill(null);
      onChange();
    } finally {
      setBusy(false);
    }
  };
  const reasons = fill
    ? [
        ...(Object.keys(reasonLabels) as QueueReason[])
          .filter((reason) => fill.reasons[reason])
          .map((reason) => t(reasonLabels[reason], { count: fill.reasons[reason]! })),
        ...(fill.characters ? [t("{count} to write from memory", { count: fill.characters })] : []),
      ]
    : [];
  return (
    <div className="mb-5">
      {fill ? (
        <StudyAlert variant="success">
          <p className="m-0 mb-2">
            <strong>{t(fill.added.length === 1 ? "Added {count} card from your study." : "Added {count} cards from your study.", { count: fill.added.length })}</strong>{" "}
            {reasons.join(" · ")}
          </p>
          <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => void undo()}>
            <UndoIcon aria-hidden="true" />
            {t("Take these back")}
          </Button>
        </StudyAlert>
      ) : null}
      <p className="m-0 flex flex-wrap items-center gap-x-2 text-(length:--type-label) text-muted-foreground">
        <SparklesIcon aria-hidden="true" className="size-4 shrink-0" />
        {enabled
          ? hideIntro
            ? t("Auto-add from study")
            : t("Review fills itself from quiz misses, flags, handwriting mistakes and lessons you study.")
          : t("Automatic cards are off. Only cards you add yourself are reviewed.")}
        <Button type="button" variant="link" aria-pressed={enabled} onClick={toggle}>
          {enabled ? t("Turn off") : t("Turn on")}
        </Button>
      </p>
    </div>
  );
}
