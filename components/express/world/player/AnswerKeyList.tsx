"use client";

import { CheckIcon, CloseIcon } from "@/components/icons";
import type { AnswerKeyEntry } from "@/lib/express/world/session";
import { useT } from "@/lib/i18n/LanguageProvider";

/**
 * The full answer key, shown with the result (never before). One night panel of
 * plain rows divided by hairlines: the number, the prompt, whether it was right
 * (an icon and a word, never colour alone), your answer and, if missed, the
 * correct one.
 */
export function AnswerKeyList({ entries }: { entries: readonly AnswerKeyEntry[] }) {
  const t = useT();

  return (
    <section id="answer-key" className="world-plate grid scroll-mt-4 gap-2" aria-label={t("Answer key")}>
      <h3 className="m-0 text-(length:--type-section) font-semibold">{t("Answer key")}</h3>
      <ol className="m-0 list-none divide-y divide-night-hairline rounded-2xl bg-night px-4 py-1">
        {entries.map((entry, index) => {
          const right = entry.result.correct;
          return (
            <li key={`${entry.itemId}-${index}`} data-answer-item={entry.itemId} data-correct={right} className="grid gap-1 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="mr-2 text-(length:--type-micro) font-semibold text-on-night-muted tabular-nums">{index + 1}</span>
                  <span className="font-medium break-words">{entry.promptSummary}</span>
                </div>
                <span
                  className={
                    right
                      ? "inline-flex shrink-0 items-center gap-1 text-(length:--type-label) font-semibold text-success-text"
                      : "inline-flex shrink-0 items-center gap-1 text-(length:--type-label) font-semibold text-error-text"
                  }
                >
                  {right ? <CheckIcon size={16} aria-hidden="true" /> : <CloseIcon size={16} aria-hidden="true" />}
                  <span>{right ? t("Correct") : t("Missed")}</span>
                </span>
              </div>
              <div className="grid gap-0.5 text-(length:--type-label)">
                <p className="m-0 text-on-night-muted">
                  <span className="font-medium">{t("Your answer")}: </span>
                  <span>{entry.learnerAnswer ?? t("Not answered")}</span>
                </p>
                {!right ? (
                  <p className="m-0">
                    <span className="font-medium">{t("Correct answer")}: </span>
                    <span>{entry.correctAnswer}</span>
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
