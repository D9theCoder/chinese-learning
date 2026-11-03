"use client";
import { useEffect, useRef, useState } from "react";
import type HanziWriter from "hanzi-writer";
import { loadStrokeData } from "@/lib/writing/hanzi-loader";
import { createManagedTarget } from "@/lib/writing/render-target";
import { PracticeSession } from "@/lib/writing/practice-model";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Check, CircleCheck, Flame, RotateCcw } from "lucide-react";
import { Confetti } from "./Confetti";

type FeedbackKind =
  | "neutral"
  | "correct"
  | "retry"
  | "complete-clean"
  | "complete-retry"
  | "saved"
  | "error";

const FEEDBACK_ICONS: Partial<Record<FeedbackKind, typeof Check>> = {
  correct: Check,
  retry: RotateCcw,
  "complete-clean": CircleCheck,
  "complete-retry": CircleCheck,
  saved: CircleCheck,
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
  const target = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriter | null>(null);
  const session = useRef<PracticeSession | null>(null);
  const resumeQuiz = useRef<(() => void) | null>(null);
  const generation = useRef(0);
  const geometry = useRef<{ total: number; revision: string } | null>(null);
  const [feedback, setFeedbackText] = useState("Loading local stroke geometry…");
  const [feedbackKind, setFeedbackKind] = useState<FeedbackKind>("neutral");
  const [failed, setFailed] = useState(false);
  // Only a load that actually failed offers Retry; ordinary loading never does.
  const [loadFailed, setLoadFailed] = useState(false);
  function setFeedback(value: string, error = false, kind: FeedbackKind = "neutral") {
    setFailed(error);
    setFeedbackKind(kind);
    setFeedbackText(value);
  }
  const [ready, setReady] = useState(false);
  // Per-stroke result pips, the running clean-stroke streak, and the finish burst.
  const [strokeTotal, setStrokeTotal] = useState(0);
  const [pips, setPips] = useState<("clean" | "retry")[]>([]);
  const [cleanRun, setCleanRun] = useState(0);
  const [burst, setBurst] = useState<{ id: number; clean: boolean } | null>(null);
  const [outline, setOutline] = useState(!blind);
  const [started, setStarted] = useState(false);
  const [retry, setRetry] = useState(0);
  // A new character or mode builds a new writer; reset its controls until the
  // geometry loads, matching the writer's initial outline.
  const writerKey = `${character}:${blind}:${retry}`;
  const [loadedKey, setLoadedKey] = useState(writerKey);
  if (loadedKey !== writerKey) {
    setLoadedKey(writerKey);
    setReady(false);
    setLoadFailed(false);
    // A failure message must not outlive its character; ordinary switches keep
    // the previous line until the next one loads, so nothing flickers.
    if (failed) setFeedback("Loading local stroke geometry…");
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
    void Promise.all([
      import("hanzi-writer"),
      loadStrokeData(character, abort.signal),
    ])
      .then(([module, loaded]) => {
        if (abort.signal.aborted || activeGeneration !== generation.current)
          return;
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
          strokeFadeDuration: window.matchMedia(
            "(prefers-reduced-motion: reduce)",
          ).matches
            ? 0
            : 200,
          rendererOverride: {
            createRenderTarget: createManagedTarget(abort.signal, () => resumeQuiz.current?.()),
          },
          charDataLoader: () => loaded.data,
          onLoadCharDataSuccess: () => {
            if (!abort.signal.aborted) {
              setReady(true);
              setStrokeTotal(loaded.data.strokes.length);
              setFeedback(
                blind ? "Write from the source-word cue, or reveal the character when needed." : `${loaded.data.strokes.length} strokes.`,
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
          setReady(false);
          setLoadFailed(true);
          setFeedback(
            !blind && error instanceof Error
              ? error.message
              : "Stroke data could not be loaded.",
            true,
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
  }, [character, retry, blind]);
  async function enroll() {
    if (!sourceItemId || !revision) return;
    try {
      const { enrollWriting } = await import("@/lib/review/fsrs");
      const added = await enrollWriting(character, sourceItemId, revision);
      setFeedback(
        added
          ? "Added to your separate writing review."
          : "This character is already enrolled in writing review.",
        false,
        "saved",
      );
    } catch {
      setFeedback("Writing review could not be saved. Check browser storage.", true, "error");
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
    setFeedback("Draw the first stroke.");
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
          if (
            generation.current !== activeGeneration ||
            session.current !== attempt
          )
            return;
          attempt.correct(stroke.strokeNum, mistakesBeforeResume + stroke.totalMistakes);
          const clean = !strokeMistaken;
          strokeMistaken = false;
          setPips((current) => [...current.slice(0, stroke.strokeNum), clean ? "clean" : "retry"]);
          setCleanRun((run) => (clean ? run + 1 : 0));
          setFeedback(
            `${attempt.completedStrokes} of ${data.total} strokes complete.`,
            false,
            "correct",
          );
        },
        onMistake: (stroke) => {
          if (
            generation.current === activeGeneration &&
            session.current === attempt
          ) {
            const mistakes = mistakesBeforeResume + stroke.totalMistakes;
            attempt.mistake(mistakes);
            strokeMistaken = true;
            setCleanRun(0);
            setFeedback(
              `Try that stroke again. ${mistakes} ${mistakes === 1 ? "mistake" : "mistakes"} so far.`,
              false,
              "retry",
            );
          }
        },
        onComplete: (summary) => {
          if (
            generation.current !== activeGeneration ||
            session.current !== attempt
          )
            return;
          resumeQuiz.current = null;
          attempt.mistake(mistakesBeforeResume + summary.totalMistakes);
          const record = attempt.finish(true);
          if (record)
            void db.writingAttempts
              .put(record)
              .then(() => {
                if (generation.current === activeGeneration) {
                  setBurst({ id: Date.now(), clean: record.totalMistakes === 0 });
                  setFeedback(
                    `Character complete. ${record.totalMistakes} mistakes. Practice saved.`,
                    false,
                    record.totalMistakes === 0 ? "complete-clean" : "complete-retry",
                  );
                }
              })
              .catch(() => {
                if (generation.current === activeGeneration)
                  setFeedback(
                    "Character complete, but this device could not save the attempt. Check browser storage.",
                    true,
                    "error",
                  );
              });
        },
      });
    };
    resumeQuiz.current = () => {
      startQuiz();
      setFeedback(`Stroke interrupted. Continue with stroke ${attempt.completedStrokes + 1} of ${data.total}; no mistake added.`);
    };
    startQuiz();
  }
  const Icon = FEEDBACK_ICONS[feedbackKind];
  const icon = Icon ? (
    <Icon aria-hidden="true" focusable="false" className="practice-feedback-icon" />
  ) : null;
  return (
    <>
      <Button className="button-block" disabled={!ready} onClick={practice}>
        {started ? "Restart practice" : "Practice writing"}
      </Button>
      <div
        ref={frame}
        className="writing-canvas"
        role="group"
        aria-label={blind && !answerVisible ? "Writing surface for recall" : `Writing surface for ${character}`}
        aria-describedby="writing-feedback"
      >
        <div className="writer-target" ref={target} />
        {burst ? <Confetti key={burst.id} count={burst.clean ? 44 : 16} onDone={() => setBurst(null)} /> : null}
      </div>
      {started && strokeTotal ? (
        <div className="stroke-pips" aria-hidden="true">
          <ol>
            {Array.from({ length: strokeTotal }, (_, index) => (
              <li key={index} data-state={pips[index] ?? "pending"} />
            ))}
          </ol>
          {cleanRun >= 3 ? (
            <span className="stroke-streak" key={cleanRun}><Flame />{cleanRun} clean</span>
          ) : null}
        </div>
      ) : null}
      {failed ? (
        <Alert
          id="writing-feedback"
          variant="error"
          className="practice-feedback"
          data-feedback={feedbackKind}
          role="alert"
        >
          {feedback}
        </Alert>
      ) : (
        <p
          id="writing-feedback"
          role="status"
          className="practice-feedback"
          data-feedback={feedbackKind}
        >
          {icon}
          {feedback}
        </p>
      )}
      <div className="practice-controls">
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
            setFeedback("Watch the stroke order.");
          }}
        >
          Animate
        </Button>
        <Button
          variant="secondary"
          disabled={!ready || (blind && !answerVisible)}
          aria-pressed={outline}
          aria-label={`Outline: ${outline ? "shown" : "hidden"}`}
          onClick={() => {
            if (!outline) session.current?.hint();
            if (outline) void writer.current?.hideOutline();
            else void writer.current?.showOutline();
            setOutline(!outline);
          }}
        >
          Outline
        </Button>
        {loadFailed ? (
          <Button
            variant="secondary"
            className="primary-practice"
            onClick={() => {
              setFeedback("Loading local stroke geometry…");
              setRetry((value) => value + 1);
            }}
          >
            Retry loading
          </Button>
        ) : null}
        {allowEnrollment && sourceItemId && revision ? (
          <Button variant="secondary" aria-label="Add to writing review" title="Add to writing review" onClick={() => void enroll()}>
            Review
          </Button>
        ) : null}
      </div>
    </>
  );
}
