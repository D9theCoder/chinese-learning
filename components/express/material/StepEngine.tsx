"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon, RestartIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress, type ProgressCellState } from "@/components/ui/progress";
import { Seal } from "@/components/ui/seal";
import { T } from "@/components/ui/T";
import { usePronunciation } from "@/components/pronunciation/Pronunciation";
import { useT } from "@/lib/i18n/LanguageProvider";
import { DailyFunFactCard } from "./StudyAidBubbles";

export type StepEngineRecap = {
  title: ReactNode;
  summary: ReactNode;
  sealLabel?: string;
  actions?: ReactNode;
  showFunFact?: boolean;
};

/**
 * Shared mobile-first copybook step engine for Express Learn paths:
 * - One step per screen with stamped cell progress (<=20) or progress bar (>20)
 * - Seals appear only on steps marked finished; visited-but-unfinished steps fill without a seal
 * - Thumb-reach Previous / Next / Finish controls
 * - Per-step "See in lesson" link built via sourceLink
 * - End-of-session Recap card with cinnabar Seal and daily fun fact
 */
export function StepEngine<TStep>({
  steps,
  index,
  onIndexChange,
  completed = false,
  onCompleteChange,
  cellStates,
  unitLabel,
  getSourceHref,
  renderStep,
  headerExtra,
  footerExtra,
  recap,
  wrapStepInCard = true,
}: {
  steps: readonly TStep[];
  index: number;
  onIndexChange: (nextIndex: number) => void;
  completed?: boolean;
  onCompleteChange?: (completed: boolean) => void;
  /** Per-step completion states (`finished` stamps the seal; visited steps auto-fill without a seal). */
  cellStates?: readonly ProgressCellState[];
  unitLabel?: string;
  getSourceHref?: (step: TStep, index: number) => string | null | undefined;
  renderStep: (step: TStep, index: number) => ReactNode;
  headerExtra?: ReactNode;
  footerExtra?: ReactNode;
  recap?: StepEngineRecap;
  wrapStepInCard?: boolean;
}) {
  const t = useT();
  const pronunciation = usePronunciation();
  const total = steps.length;
  const safeIndex = total > 0 ? Math.max(0, Math.min(index, total - 1)) : 0;
  const currentStep = total > 0 ? steps[safeIndex] : undefined;
  const label = unitLabel ?? t("Step");
  const [visitedIndices, setVisitedIndices] = useState<number[]>(() => [safeIndex]);

  function goTo(nextIndex: number) {
    pronunciation?.stop();
    const clamped = Math.max(0, Math.min(nextIndex, total - 1));
    setVisitedIndices((prev) => {
      const next = prev.includes(safeIndex) ? prev : [...prev, safeIndex];
      return next.includes(clamped) ? next : [...next, clamped];
    });
    onCompleteChange?.(false);
    onIndexChange(clamped);
  }

  function finish() {
    pronunciation?.stop();
    setVisitedIndices((prev) => (prev.includes(safeIndex) ? prev : [...prev, safeIndex]));
    onCompleteChange?.(true);
  }

  function restart() {
    pronunciation?.stop();
    setVisitedIndices([0]);
    onCompleteChange?.(false);
    onIndexChange(0);
  }

  if (!total) return null;

  const resolvedCellStates: ProgressCellState[] = steps.map((_, idx) => {
    if (cellStates?.[idx] === "finished") return "finished";
    if (idx === safeIndex || visitedIndices.includes(idx)) return "visited";
    return "pending";
  });
  const finishedCount = resolvedCellStates.filter((state) => state === "finished").length;

  const progressAria = t("{label} {current} of {total}, {finished} finished", {
    label,
    current: completed ? total : safeIndex + 1,
    total,
    finished: finishedCount,
  });

  if (completed && recap) {
    return (
      <div className="grid gap-4">
        {headerExtra}
        <div className="grid gap-1">
          <div className="text-(length:--type-label) font-semibold text-muted-foreground tabular-nums">
            {progressAria}
          </div>
          <Progress
            cells={total <= 20}
            value={finishedCount}
            max={total}
            cellStates={resolvedCellStates}
            valueText={progressAria}
            complete={finishedCount === total}
            aria-label={progressAria}
          />
        </div>
        <Card className="p-6 gap-4 max-xs:p-4.5">
          <div className="flex items-center gap-3">
            {finishedCount === total ? <Seal>{recap.sealLabel ?? "完"}</Seal> : null}
            <div className="min-w-0 flex-1">
              <h2 className="m-0 text-(length:--type-title)">{recap.title}</h2>
            </div>
          </div>
          <p className="m-0">{recap.summary}</p>
          {recap.showFunFact !== false ? <DailyFunFactCard /> : null}
          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {recap.actions}
            <Button type="button" variant="secondary" onClick={restart}>
              <RestartIcon aria-hidden="true" />
              <T>Study again</T>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  const sourceHref = currentStep && getSourceHref ? getSourceHref(currentStep, safeIndex) : null;
  const stepBody = currentStep !== undefined ? renderStep(currentStep, safeIndex) : null;

  return (
    <div className="grid gap-2.5">
      {headerExtra}
      <div className="grid gap-1">
        <div className="flex items-center justify-between gap-2 text-(length:--type-label) font-semibold text-muted-foreground tabular-nums">
          <span>
            <span>
              {label} {safeIndex + 1} {t("of")} {total}
            </span>
            <span className="muted">
              {" · "}
              {t("{count} finished", { count: finishedCount })}
            </span>
          </span>
          {sourceHref ? (
            <Button asChild variant="link" size="sm">
              <Link href={sourceHref}>
                <T>See in lesson</T>
                <ExternalLinkIcon size={15} aria-hidden="true" />
              </Link>
            </Button>
          ) : null}
        </div>
        <Progress
          cells={total <= 20}
          value={finishedCount}
          max={total}
          cellStates={resolvedCellStates}
          valueText={progressAria}
          aria-label={progressAria}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={safeIndex === 0}
            onClick={() => goTo(safeIndex - 1)}
          >
            <ChevronLeftIcon aria-hidden="true" />
            <T>Previous</T>
          </Button>
          {footerExtra}
        </div>
        {safeIndex + 1 < total ? (
          <Button type="button" onClick={() => goTo(safeIndex + 1)}>
            <T>Next</T>
            <ChevronRightIcon aria-hidden="true" />
          </Button>
        ) : (
          <Button type="button" onClick={finish}>
            <CheckIcon aria-hidden="true" />
            <T>Finish</T>
          </Button>
        )}
      </div>

      {wrapStepInCard ? (
        <Card className="p-6 gap-3.5 [overflow-wrap:anywhere] min-w-0 max-xs:p-3">
          {stepBody}
        </Card>
      ) : (
        stepBody
      )}
    </div>
  );
}
