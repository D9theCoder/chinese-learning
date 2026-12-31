"use client";
import { useEffect, useRef, useState } from "react";
import type HanziWriter from "hanzi-writer";
import { loadStrokeData } from "@/lib/writing/hanzi-loader";
import { createManagedTarget } from "@/lib/writing/render-target";
import { PracticeSession } from "@/lib/writing/practice-model";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { CheckIcon, CircleCheckIcon, FlameIcon, RestartIcon } from "@/components/icons";
import { Confetti, type ConfettiTier } from "./Confetti";
import { useAppPreferences } from "@/lib/storage/preferences";
import { summarizePractice } from "@/lib/writing/practice-stats";
import { cn } from "cn";
import { useT, useStableT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { userMessage } from "@/lib/errors";

const practiceFeedbackClass =
  "min-h-[3.2em] mt-0 mb-1 mx-0 text-center font-[550] flex items-center justify-center gap-1.5 [transition:color_var(--motion-feedback)_var(--motion-ease-out)] data-[feedback=correct]:text-success-text data-[feedback=complete-clean]:text-success-text data-[feedback=retry]:text-warning-text data-[feedback=complete-retry]:text-warning-text data-[feedback=saved]:text-info-text data-[feedback=neutral]:text-muted-foreground";

const strokePipsClass =
  "flex items-center justify-center flex-wrap gap-y-1.5 gap-x-3.5 min-h-5.5 mt-0.5 mb-1.5 mx-0";

const strokeStreakClass =
  "inline-flex items-center gap-1 text-(length:--type-label) font-[650] text-cinnabar [animation:streak-in_360ms_var(--motion-ease-out)]";

const writingCanvasClass =
  "w-full max-w-[min(360px,_calc(100dvh_-_180px))] [aspect-ratio:1] mt-4 mb-3 mx-auto [scroll-margin-top:12px] border border-writing-border bg-card relative [touch-action:none] rounded-(--radius-cell) [&:before]:[content:''] [&:before]:absolute [&:before]:pointer-events-none [&:before]:bg-writing-guide [&:after]:[content:''] [&:after]:absolute [&:after]:pointer-events-none [&:after]:bg-writing-guide [&:before]:h-px [&:before]:w-full [&:before]:top-[50%] [&:after]:w-px [&:after]:h-full [&:after]:left-[50%]";

type FeedbackKind = "neutral" | "correct" | "retry" | "complete-clean" | "complete-retry" | "saved" | "error";

const FEEDBACK_ICONS: Partial<Record<FeedbackKind, typeof CheckIcon>> = {
  correct: CheckIcon,
  retry: RestartIcon,
  "complete-clean": CircleCheckIcon,
  "complete-retry": CircleCheckIcon,
  saved: CircleCheckIcon,
};

export default function StrokePractice({
  character,
  sourceItemId,
  revision,
  blind = false,
  answerVisible = true,
  allowEnrollment = true,
}: {
  character: string;
  sourceItemId?: string;
  revision?: string;
  blind?: boolean;
  answerVisible?: boolean;
  allowEnrollment?: boolean;
}) {
  const t = useT();
  const tStable = useStableT();
  const target = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriter | null>(null);
  const session = useRef<PracticeSession | null>(null);
  const resumeQuiz = useRef<(() => void) | null>(null);
  const generation = useRef(0);
  const geometry = useRef<{ total: number; revision: string } | null>(null);
  const [{ text: feedback, kind: feedbackKind }, setFeedbackState] = useState<{ text: string; kind: FeedbackKind }>({
    text: "Loading strokes…",
    kind: "neutral",
  });
  const failed = feedbackKind === "error";
  function setFeedback(text: string, kind: FeedbackKind = "neutral") {
    setFeedbackState({ text, kind });
  }
  // Only a load that actually failed offers Retry; ordinary loading never does.
  const [load, setLoad] = useState<"loading" | "ready" | "failed">("loading");
  const ready = load === "ready";
  const [strokeTotal, setStrokeTotal] = useState(0);
  const [pips, setPips] = useState<("clean" | "retry")[]>([]);
  const [cleanRun, setCleanRun] = useState(0);
  const [burst, setBurst] = useState<{ id: number; clean: boolean; tier: ConfettiTier } | null>(null);
  const preferences = useAppPreferences();
  const writingGoal = useRef(preferences?.writingGoal);
  useEffect(() => {
    writingGoal.current = preferences?.writingGoal;
  }, [preferences?.writingGoal]);
  const [outline, setOutline] = useState(!blind);
  const [started, setStarted] = useState(false);
  const [retry, setRetry] = useState(0);
  // A new character or mode builds a new writer; reset its controls until the
  // geometry loads, matching the writer's initial outline.
  const writerKey = `${character}:${blind}:${retry}`;
  const [loadedKey, setLoadedKey] = useState(writerKey);
  if (loadedKey !== writerKey) {
    setLoadedKey(writerKey);
    setLoad("loading");
    // A failure message must not outlive its character; ordinary switches keep
    // the previous line until the next one loads, so nothing flickers.
    if (failed) setFeedback(t("Loading strokes…"));
    setStarted(false);
    setPips([]);
    setCleanRun(0);
    setBurst(null);
    setOutline(!blind);
  }
  useEffect(() => {
    const node = target.current;
    if (!node) return;
    const activeGeneration = ++generation.current;
    const abort = new AbortController();
    let instance: HanziWriter | null = null;
    let resize: ResizeObserver | undefined;
    void Promise.all([import("hanzi-writer"), loadStrokeData(character, abort.signal)])
      .then(([module, loaded]) => {
        if (abort.signal.aborted || activeGeneration !== generation.current) return;
        // The previous character stays on the canvas until this one is ready,
        // so switching characters never flashes an empty surface.
        node.replaceChildren();
        const size = node.clientWidth || 300;
        geometry.current = {
          total: loaded.data.strokes.length,
          revision: loaded.revision,
        };
        const colors = getComputedStyle(document.documentElement);
        instance = module.default.create(node, character, {
          strokeAnimationSpeed: 1,
          delayBetweenStrokes: 450,
          width: size,
          height: size,
          padding: 24,
          showOutline: !blind,
          showCharacter: !blind,
          strokeColor: colors.getPropertyValue("--primary").trim(),
          outlineColor: colors.getPropertyValue("--writing-outline").trim(),
          drawingColor: colors.getPropertyValue("--writing-ink").trim(),
          highlightColor: colors.getPropertyValue("--writing-highlight").trim(),
          highlightOnComplete: false,
          showHintAfterMisses: false,
          strokeFadeDuration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200,
          rendererOverride: {
            createRenderTarget: createManagedTarget(abort.signal, () => resumeQuiz.current?.()),
          },
          charDataLoader: () => loaded.data,
          onLoadCharDataSuccess: () => {
            if (!abort.signal.aborted) {
              setLoad("ready");
              setStrokeTotal(loaded.data.strokes.length);
              setFeedback(
                blind
                  ? tStable("Write the character from memory, or reveal it.")
                  : tStable(loaded.data.strokes.length === 1 ? "{count} stroke." : "{count} strokes.", { count: loaded.data.strokes.length }),
              );
            }
          },
        });
        writer.current = instance;
        resize = new ResizeObserver(() => {
          const size = node.clientWidth;
          if (size && instance)
            instance.updateDimensions({
              width: size,
              height: size,
              padding: 24,
            });
        });
        resize.observe(node);
      })
      .catch((error) => {
        if (!abort.signal.aborted) {
          node.replaceChildren();
          setLoad("failed");
          setFeedback(
            tStable((!blind && userMessage(error)) || "Stroke data could not be loaded."),
            "error",
          );
        }
      });
    return () => {
      generation.current += 1;
      abort.abort();
      resize?.disconnect();
      instance?.cancelQuiz();
      void instance?.pauseAnimation();
      const attempt = session.current?.finish(false);
      session.current = null;
      resumeQuiz.current = null;
      if (attempt) void db.writingAttempts.put(attempt).catch(() => {});
      writer.current = null;
      geometry.current = null;
    };
  }, [character, retry, blind, tStable]);
  async function enroll() {
    if (!sourceItemId || !revision) return;
    try {
      const { enrollWriting } = await import("@/lib/review/fsrs");
      const added = await enrollWriting(character, sourceItemId, revision);
      setFeedback(
        added
          ? t("Added to writing review.")
          : t("This character is already in writing review."),
        "saved",
      );
    } catch {
      setFeedback(t("Writing review could not be saved. Check that this browser can save site data."), "error");
    }
  }
  function practice() {
    const instance = writer.current;
    const data = geometry.current;
    if (!instance || !data) return;
    instance.cancelQuiz();
    const previous = session.current?.finish(false);
    if (previous) void db.writingAttempts.put(previous).catch(() => {});
    const attempt = new PracticeSession(
      character,
      data.total,
      data.revision,
      sourceItemId,
      outline ? "guided" : "quiz",
    );
    session.current = attempt;
    const activeGeneration = generation.current;
    setStarted(true);
    setPips([]);
    setCleanRun(0);
    setBurst(null);
    setFeedback(t("Draw the first stroke."));
    frame.current?.scrollIntoView({ block: "start", behavior: "instant" });
    void instance.hideCharacter();
    const startQuiz = () => {
      if (attempt.closed || session.current !== attempt || generation.current !== activeGeneration) return;
      // Restart only the interrupted stroke through the public API. Completed
      // strokes and mistakes still belong to the same saved practice attempt.
      const mistakesBeforeResume = attempt.mistakes;
      let strokeMistaken = false;
      void instance.quiz({
        quizStartStrokeNum: attempt.completedStrokes,
        showHintAfterMisses: false,
        highlightOnComplete: false,
        onCorrectStroke: (stroke) => {
          if (generation.current !== activeGeneration || session.current !== attempt) return;
          attempt.correct(stroke.strokeNum, mistakesBeforeResume + stroke.totalMistakes);
          const clean = !strokeMistaken;
          strokeMistaken = false;
          setPips((current) => [...current.slice(0, stroke.strokeNum), clean ? "clean" : "retry"]);
          setCleanRun((run) => (clean ? run + 1 : 0));
          setFeedback(tStable("{done} of {total} strokes complete.", { done: attempt.completedStrokes, total: data.total }), "correct");
        },
        onMistake: (stroke) => {
          if (generation.current === activeGeneration && session.current === attempt) {
            const mistakes = mistakesBeforeResume + stroke.totalMistakes;
            attempt.mistake(mistakes);
            strokeMistaken = true;
            setCleanRun(0);
            setFeedback(
              tStable(mistakes === 1 ? "Try that stroke again. {count} mistake so far." : "Try that stroke again. {count} mistakes so far.", { count: mistakes }),
              "retry",
            );
          }
        },
        onComplete: (summary) => {
          if (generation.current !== activeGeneration || session.current !== attempt) return;
          resumeQuiz.current = null;
          attempt.mistake(mistakesBeforeResume + summary.totalMistakes);
          const record = attempt.finish(true);
          if (record)
            void db.writingAttempts
              .put(record)
              .then(async () => {
                // The character that meets today's goal gets the corner cannons.
                let goalReached = false;
                try {
                  const all = await db.writingAttempts.toArray();
                  const now = new Date();
                  const before = summarizePractice(all.filter((entry) => entry.id !== record.id), now, writingGoal.current);
                  goalReached = !before.goalMet && summarizePractice(all, now, writingGoal.current).goalMet;
                } catch {
                  // The celebration is optional; the attempt is already saved.
                }
                return goalReached;
              })
              .then((goalReached) => {
                if (generation.current === activeGeneration) {
                  setBurst({
                    id: Date.now(),
                    clean: record.totalMistakes === 0,
                    tier: goalReached ? "cannons" : "pop",
                  });
                  setFeedback(
                    tStable(record.totalMistakes === 1 ? "Character complete. {count} mistake. Practice saved." : "Character complete. {count} mistakes. Practice saved.", { count: record.totalMistakes }),
                    record.totalMistakes === 0 ? "complete-clean" : "complete-retry",
                  );
                }
              })
              .catch(() => {
                if (generation.current === activeGeneration)
                  setFeedback(
                    t("Character complete, but this device could not save the attempt. Check that this browser can save site data."),
                    "error",
                  );
              });
        },
      });
    };
    resumeQuiz.current = () => {
      startQuiz();
      setFeedback(
        t("Stroke interrupted. Continue with stroke {next} of {total}; no mistake added.", {
          next: attempt.completedStrokes + 1,
          total: data.total,
        }),
      );
    };
    startQuiz();
  }
  const Icon = FEEDBACK_ICONS[feedbackKind];
  const icon = Icon ? <Icon aria-hidden="true" focusable="false" className="practice-feedback-icon" /> : null;
  return (
    <>
      <Button className="w-full button-block" disabled={!ready} onClick={practice}>
        {started ? t("Restart practice") : t("Practise writing")}
      </Button>
      <div
        ref={frame}
        className={cn(writingCanvasClass, "writing-canvas")}
        role="group"
        aria-label={
          blind && !answerVisible ? t("Writing surface for recall") : t("Writing surface for {character}", { character })
        }
        aria-describedby="writing-feedback"
      >
        <div className="absolute inset-0 z-[1] writer-target" ref={target} />
        {burst ? (
          <Confetti
            key={burst.id}
            tier={burst.tier}
            count={burst.tier === "cannons" ? 90 : burst.clean ? 24 : 12}
            onDone={() => setBurst(null)}
          />
        ) : null}
      </div>
      {started && strokeTotal ? (
        <div className={cn(strokePipsClass, "stroke-pips")} aria-hidden="true">
          <ol>
            {Array.from({ length: strokeTotal }, (_, index) => (
              <li key={index} data-state={pips[index] ?? "pending"} />
            ))}
          </ol>
          {cleanRun >= 3 ? (
            <span className={cn(strokeStreakClass, "stroke-streak")} key={cleanRun}>
              <FlameIcon />
              <T params={{ count: cleanRun }}>{"{count} clean"}</T>
            </span>
          ) : null}
        </div>
      ) : null}
      {failed ? (
        <Alert
          id="writing-feedback"
          variant="error"
          className={cn(practiceFeedbackClass, "practice-feedback")}
          data-feedback={feedbackKind}
          role="alert"
        >
          {feedback}
        </Alert>
      ) : (
        <p
          id="writing-feedback"
          role="status"
          className={cn(practiceFeedbackClass, "practice-feedback")}
          data-feedback={feedbackKind}
        >
          {icon}
          {feedback}
        </p>
      )}
      <div className="grid [grid-template-columns:1fr_1fr] gap-2.5 mb-3.5 practice-controls">
        <Button
          variant="secondary"
          disabled={!ready || (blind && !answerVisible)}
          onClick={() => {
            writer.current?.cancelQuiz();
            const record = session.current?.finish(false);
            session.current = null;
            resumeQuiz.current = null;
            if (record) void db.writingAttempts.put(record).catch(() => {});
            void writer.current?.animateCharacter();
            setFeedback(t("Watch the stroke order."));
          }}
        >
          <T>Animate</T>
        </Button>
        <Button
          variant="secondary"
          disabled={!ready || (blind && !answerVisible)}
          aria-pressed={outline}
          aria-label={outline ? t("Outline: shown") : t("Outline: hidden")}
          onClick={() => {
            if (!outline) session.current?.hint();
            if (outline) void writer.current?.hideOutline();
            else void writer.current?.showOutline();
            setOutline(!outline);
          }}
        >
          <T>Outline</T>
        </Button>
        {load === "failed" ? (
          <Button
            variant="secondary"
            className="primary-practice"
            onClick={() => {
              setFeedback(t("Loading strokes…"));
              setRetry((value) => value + 1);
            }}
          >
            <T>Retry loading</T>
          </Button>
        ) : null}
        {allowEnrollment && sourceItemId && revision ? (
          <Button
            variant="secondary"
            aria-label={t("Add to review for this character")}
            title={t("Add to review for this character")}
            onClick={() => void enroll()}
          >
            <T>Add to review</T>
          </Button>
        ) : null}
      </div>
    </>
  );
}
