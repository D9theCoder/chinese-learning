"use client";

import { useEffect, useRef, useState } from "react";
import type HanziWriter from "hanzi-writer";
import { RestartIcon, ViewIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ResultBand } from "@/components/ui/result-band";
import { StudyAlert } from "@/components/ui/study-alert";
import { userMessage } from "@/lib/errors";
import type { RegionItem } from "@/lib/express/world/items";
import { handwritingMultiplier, scoreItem, type HandwritingResponse } from "@/lib/express/world/scoring";
import { useStableT, useT } from "@/lib/i18n/LanguageProvider";
import { loadStrokeData } from "@/lib/writing/hanzi-loader";
import { PracticeSession } from "@/lib/writing/practice-model";
import { createManagedTarget } from "@/lib/writing/render-target";
import type { WorldItemProps } from "./types";

type HandwritingItemType = Extract<RegionItem, { type: "handwriting" }>;

function isCompletedHandwriting(value: unknown): value is HandwritingResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as HandwritingResponse).mistakes === "number" &&
    (value as HandwritingResponse).completed === true
  );
}

export function HandwritingItem({
  item,
  mode,
  value,
  onChange,
  checkedResult,
  onCheck,
  onContinue,
  onOfflineSkip,
}: WorldItemProps<HandwritingItemType>) {
  const t = useT();
  const tStable = useStableT();
  const deferred = mode === "deferred";
  const targetRef = useRef<HTMLDivElement>(null);
  const writerRef = useRef<HanziWriter | null>(null);
  const sessionRef = useRef<PracticeSession | null>(null);
  const resumeQuizRef = useRef<(() => void) | null>(null);
  const onChangeRef = useRef(onChange);
  const onCheckRef = useRef(onCheck);

  useEffect(() => {
    onChangeRef.current = onChange;
    onCheckRef.current = onCheck;
  });

  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed">("loading");
  const [errorText, setErrorText] = useState<string>("");
  const [strokeTotal, setStrokeTotal] = useState(0);
  const [strokesDone, setStrokesDone] = useState(0);
  const [outlineVisible, setOutlineVisible] = useState(!deferred);
  const [retryCount, setRetryCount] = useState(0);

  const alreadyRecordedDeferred = deferred && isCompletedHandwriting(value);

  useEffect(() => {
    if (alreadyRecordedDeferred) return;
    const node = targetRef.current;
    if (!node) return;
    const abort = new AbortController();
    let instance: HanziWriter | null = null;
    let resize: ResizeObserver | undefined;
    let active = true;

    setLoadState("loading");
    setErrorText("");
    setStrokesDone(0);
    setOutlineVisible(!deferred);

    void Promise.all([import("hanzi-writer"), loadStrokeData(item.character, abort.signal)])
      .then(([module, loaded]) => {
        if (!active || abort.signal.aborted) return;
        node.replaceChildren();
        const size = node.clientWidth || 196;
        const total = loaded.data.strokes.length;
        setStrokeTotal(total);

        const styles = getComputedStyle(node);
        const rootStyles = getComputedStyle(document.documentElement);
        const token = (name: string) =>
          styles.getPropertyValue(name).trim() || rootStyles.getPropertyValue(name).trim();

        const attempt = new PracticeSession(
          item.character,
          total,
          loaded.revision,
          item.id,
          deferred ? "quiz" : "guided",
        );
        sessionRef.current = attempt;

        instance = module.default.create(node, item.character, {
          strokeAnimationSpeed: 1,
          delayBetweenStrokes: 400,
          width: size,
          height: size,
          padding: 18,
          showOutline: !deferred,
          showCharacter: false,
          strokeColor: token("--primary"),
          outlineColor: token("--writing-outline"),
          drawingColor: token("--writing-ink"),
          highlightColor: token("--writing-highlight"),
          highlightOnComplete: false,
          showHintAfterMisses: false,
          strokeFadeDuration:
            typeof window !== "undefined" &&
            window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
              ? 0
              : 200,
          rendererOverride: {
            createRenderTarget: createManagedTarget(abort.signal, () => resumeQuizRef.current?.()),
          },
          charDataLoader: () => loaded.data,
          onLoadCharDataSuccess: () => {
            if (!active || abort.signal.aborted) return;
            setLoadState("ready");
          },
        });
        writerRef.current = instance;

        const startQuiz = () => {
          if (!active || abort.signal.aborted || attempt.closed) return;
          const mistakesBeforeResume = attempt.mistakes;
          void instance?.quiz({
            quizStartStrokeNum: attempt.completedStrokes,
            showHintAfterMisses: false,
            highlightOnComplete: false,
            onCorrectStroke: (stroke) => {
              if (!active || attempt.closed) return;
              const nextMistakes = mistakesBeforeResume + stroke.totalMistakes;
              attempt.correct(stroke.strokeNum, nextMistakes);
              setStrokesDone(attempt.completedStrokes);
            },
            onMistake: (stroke) => {
              if (!active || attempt.closed) return;
              attempt.mistake(mistakesBeforeResume + stroke.totalMistakes);
            },
            onComplete: (summary) => {
              if (!active || attempt.closed) return;
              attempt.mistake(mistakesBeforeResume + summary.totalMistakes);
              const finished = attempt.finish(true);
              const mistakes = finished?.totalMistakes ?? attempt.mistakes;
              const response: HandwritingResponse = { mistakes, completed: true };
              onChangeRef.current(response);
              if (!deferred) {
                onCheckRef.current?.(response, scoreItem(item, response));
              }
            },
          });
        };

        resumeQuizRef.current = startQuiz;
        startQuiz();

        if (typeof ResizeObserver !== "undefined") {
          resize = new ResizeObserver(() => {
            const nextSize = node.clientWidth;
            if (nextSize && instance) {
              instance.updateDimensions({ width: nextSize, height: nextSize, padding: 18 });
            }
          });
          resize.observe(node);
        }
      })
      .catch((error) => {
        if (!active || abort.signal.aborted) return;
        node.replaceChildren();
        setLoadState("failed");
        setErrorText(tStable(userMessage(error) || "Stroke data could not be loaded."));
      });

    return () => {
      active = false;
      abort.abort();
      resize?.disconnect();
      instance?.cancelQuiz();
      void instance?.pauseAnimation();
      sessionRef.current?.finish(false);
      sessionRef.current = null;
      resumeQuizRef.current = null;
      writerRef.current = null;
    };
  }, [item, deferred, retryCount, alreadyRecordedDeferred, tStable]);

  function showHint() {
    const instance = writerRef.current;
    if (!instance) return;
    // Owner confirmed: handwriting hints cost 0 mistakes/points.
    sessionRef.current?.hint();
    setOutlineVisible(true);
    void instance.showOutline();
  }

  function rewrite() {
    onChange(undefined);
    setRetryCount((count) => count + 1);
  }

  const instantDone = !deferred && Boolean(checkedResult);
  const completedPayload = isCompletedHandwriting(value) ? value : null;

  return (
    <div className="grid justify-items-center gap-2.5" data-slot="world-handwriting">
      <div className="text-center">
        <p className="m-0 text-(length:--type-label) text-muted-foreground">
          {t("Write the character")}
        </p>
        <div className="flex items-baseline justify-center gap-2">
          <span lang="zh-Hans" className="font-hanzi text-(length:--type-chinese) font-semibold">
            {item.character}
          </span>
          {loadState === "ready" && strokeTotal > 0 ? (
            <span className="text-(length:--type-micro) text-muted-foreground tabular-nums">
              {t("{done} / {total} strokes", { done: strokesDone, total: strokeTotal })}
            </span>
          ) : null}
        </div>
      </div>

      {alreadyRecordedDeferred ? (
        <div className="grid justify-items-center gap-2 rounded-(--radius) border border-border bg-surface px-5 py-4 text-center">
          <p className="m-0 text-(length:--type-body) font-medium">
            {t("Character recorded")}
          </p>
          <Button variant="secondary" size="sm" onClick={rewrite}>
            <RestartIcon aria-hidden="true" />
            <span>{t("Rewrite")}</span>
          </Button>
        </div>
      ) : loadState === "failed" ? (
        <div className="grid w-full max-w-xs gap-2.5">
          <StudyAlert variant="error">{errorText}</StudyAlert>
          <div className="flex justify-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setRetryCount((c) => c + 1)}>
              {t("Retry")}
            </Button>
            {deferred && onOfflineSkip ? (
              <Button variant="secondary" size="sm" onClick={onOfflineSkip}>
                {t("Skip offline")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <>
          <div
            ref={targetRef}
            data-slot="world-writing-surface"
            aria-label={t("Writing canvas for {character}", { character: item.character })}
            className="world-writing-surface relative w-[min(196px,26dvh)] aspect-square border border-writing-border bg-card rounded-(--radius-cell) [touch-action:none]"
          />
          <div className="flex items-center justify-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={loadState !== "ready" || outlineVisible || instantDone}
              onClick={showHint}
            >
              <ViewIcon aria-hidden="true" />
              <span>{t("Hint")}</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={loadState !== "ready"}
              onClick={rewrite}
            >
              <RestartIcon aria-hidden="true" />
              <span>{t("Rewrite")}</span>
            </Button>
          </div>
        </>
      )}

      {instantDone && checkedResult && completedPayload ? (
        <ResultBand
          outcome={completedPayload.mistakes <= 3 ? "correct" : "incorrect"}
          heading={completedPayload.mistakes === 0 ? t("Clean character") : t("Character complete")}
          message={t("{count} mistakes · {percent}%", {
            count: completedPayload.mistakes,
            percent: Math.round(handwritingMultiplier(completedPayload.mistakes) * 100),
          })}
          secondaryAction={
            <Button variant="secondary" onClick={rewrite}>
              {t("Rewrite")}
            </Button>
          }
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
