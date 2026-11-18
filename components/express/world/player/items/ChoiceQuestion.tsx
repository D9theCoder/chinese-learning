"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ChoiceTile } from "@/components/ui/choice-tile";
import { ResultBand } from "@/components/ui/result-band";
import type { ItemResult } from "@/lib/express/world/scoring";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { WorldItemMode } from "./types";

export type ChoiceOptionItem = {
  value: string;
  label: ReactNode;
  lang?: string;
};

export function ChoiceQuestion({
  prompt,
  options,
  answer,
  mode,
  selectedValue,
  checkedResult,
  revealMessage,
  columns = 1,
  onSelect,
  onContinue,
}: {
  prompt: ReactNode;
  options: readonly ChoiceOptionItem[];
  answer: string;
  mode: WorldItemMode;
  selectedValue: string | null;
  checkedResult?: ItemResult | null;
  revealMessage?: ReactNode;
  columns?: 1 | 2;
  onSelect: (choice: string) => void;
  onContinue?: () => void;
}) {
  const t = useT();
  const deferred = mode === "deferred";
  const answered = !deferred && Boolean(checkedResult);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const index = Number(event.key) - 1;
    if (Number.isInteger(index) && index >= 0 && index < options.length) {
      if (answered) return;
      event.preventDefault();
      onSelect(options[index].value);
    }
  }

  return (
    <div className="grid gap-3" data-slot="world-choice-question" onKeyDown={handleKeyDown}>
      <div className="grid justify-items-center gap-1.5 text-center">{prompt}</div>
      <div
        className={columns === 2 ? "grid grid-cols-2 gap-2.5" : "grid gap-2"}
        role="group"
        aria-label={t("Answers")}
      >
        {options.map((option, index) => {
          const isSelected = selectedValue === option.value;
          const state = deferred
            ? isSelected
              ? "selected"
              : "default"
            : !answered
              ? "default"
              : option.value === answer
                ? "correct"
                : isSelected
                  ? "incorrect"
                  : "default";

          return (
            <ChoiceTile
              key={option.value}
              className="min-h-12"
              keyHint={index + 1}
              lang={option.lang}
              aria-disabled={answered || undefined}
              state={state}
              onClick={() => {
                if (!answered) onSelect(option.value);
              }}
            >
              {option.label}
            </ChoiceTile>
          );
        })}
      </div>
      {answered && checkedResult ? (
        <ResultBand
          outcome={checkedResult.correct ? "correct" : "incorrect"}
          message={revealMessage}
          action={
            onContinue ? (
              <Button onClick={onContinue} autoFocus>
                {t("Continue")}
              </Button>
            ) : null
          }
        />
      ) : null}
    </div>
  );
}
