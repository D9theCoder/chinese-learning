"use client";
import { useEffect, useRef, useState } from "react";
import type HanziWriter from "hanzi-writer";
import { loadStrokeData } from "@/lib/writing/hanzi-loader";
import { createManagedTarget } from "@/lib/writing/render-target";
import { PracticeSession } from "@/lib/writing/practice-model";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";

export default function StrokePractice({
  character,
  sourceItemId,
  revision,
}: {
  character: string;
  sourceItemId?: string;
  revision?: string;
}) {
  const target = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriter | null>(null);
  const session = useRef<PracticeSession | null>(null);
  const generation = useRef(0);
  const geometry = useRef<{ total: number; revision: string } | null>(null);
  const [feedback, setFeedback] = useState("Loading local stroke geometry…");
  const [ready, setReady] = useState(false);
  const [outline, setOutline] = useState(true);
  const [mistakes, setMistakes] = useState(0);
  const [retry, setRetry] = useState(0);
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
        node.replaceChildren();
        const size = node.clientWidth || 300;
        geometry.current = {
          total: loaded.data.strokes.length,
          revision: loaded.revision,
        };
        instance = module.default.create(node, character, {
          width: size,
          height: size,
          padding: 24,
          showOutline: true,
          showCharacter: true,
          strokeColor: "#123f44",
          outlineColor: "#d4e4dc",
          drawingColor: "#17656a",
          highlightColor: "#397e66",
          highlightOnComplete: false,
          showHintAfterMisses: false,
          strokeFadeDuration: window.matchMedia(
            "(prefers-reduced-motion: reduce)",
          ).matches
            ? 0
            : 200,
          rendererOverride: {
            createRenderTarget: createManagedTarget(abort.signal),
          },
          charDataLoader: () => loaded.data,
          onLoadCharDataSuccess: () => {
            if (!abort.signal.aborted) {
              setReady(true);
              setFeedback(
                `${loaded.data.strokes.length} strokes. Watch the order, then practice.`,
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
          setReady(false);
          setFeedback(
            error instanceof Error
              ? error.message
              : "Stroke data could not be loaded.",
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
      if (attempt) void db.writingAttempts.put(attempt).catch(() => {});
      writer.current = null;
      geometry.current = null;
      node.replaceChildren();
    };
  }, [character, retry]);
  async function enroll() {
    if (!sourceItemId || !revision) return;
    try {
      const { enrollWriting } = await import("@/lib/review/fsrs");
      const added = await enrollWriting(character, sourceItemId, revision);
      setFeedback(
        added
          ? "Added to your separate writing review."
          : "This character is already enrolled in writing review.",
      );
    } catch {
      setFeedback("Writing review could not be saved. Check browser storage.");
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
    setMistakes(0);
    setFeedback("Draw the first stroke.");
    void instance.hideCharacter();
    void instance.quiz({
      showHintAfterMisses: false,
      highlightOnComplete: false,
      onCorrectStroke: (stroke) => {
        if (
          generation.current !== activeGeneration ||
          session.current !== attempt
        )
          return;
        attempt.correct(stroke.strokeNum, stroke.totalMistakes);
        setMistakes(stroke.totalMistakes);
        setFeedback(
          `${attempt.completedStrokes} of ${data.total} strokes complete.`,
        );
      },
      onMistake: (stroke) => {
        if (
          generation.current === activeGeneration &&
          session.current === attempt
        ) {
          attempt.mistake(stroke.totalMistakes);
          setMistakes(stroke.totalMistakes);
          setFeedback(
            `Try that stroke again. ${stroke.totalMistakes} ${stroke.totalMistakes === 1 ? "mistake" : "mistakes"} so far.`,
          );
        }
      },
      onComplete: (summary) => {
        if (
          generation.current !== activeGeneration ||
          session.current !== attempt
        )
          return;
        attempt.mistake(summary.totalMistakes);
        const record = attempt.finish(true);
        if (record)
          void db.writingAttempts
            .put(record)
            .then(() => {
              if (generation.current === activeGeneration)
                setFeedback(
                  `Character complete. ${record.totalMistakes} mistakes. Practice saved.`,
                );
            })
            .catch(() => {
              if (generation.current === activeGeneration)
                setFeedback(
                  "Character complete, but this device could not save the attempt. Check browser storage.",
                );
            });
      },
    });
  }
  return (
    <>
      <div className="practice-controls">
        <Button
          className="primary-practice"
          disabled={!ready}
          onClick={practice}
        >
          Practice writing
        </Button>
      </div>
      <div
        className="writing-canvas"
        aria-label={`Writing surface for ${character}`}
      >
        <div className="writer-target" ref={target} />
      </div>
      <p role="status" className="practice-feedback">
        {feedback}
      </p>
      <p className="small muted" style={{ textAlign: "center" }}>
        Mistakes this attempt: {mistakes}
      </p>
      <div className="practice-controls">
        <Button
          variant="secondary"
          disabled={!ready}
          onClick={() => {
            writer.current?.cancelQuiz();
            const record = session.current?.finish(false);
            session.current = null;
            if (record) void db.writingAttempts.put(record).catch(() => {});
            void writer.current?.animateCharacter();
            setFeedback("Watch the stroke order.");
          }}
        >
          Animate
        </Button>
        <Button
          variant="secondary"
          disabled={!ready}
          aria-pressed={outline}
          onClick={() => {
            if (!outline) session.current?.hint();
            if (outline) void writer.current?.hideOutline();
            else void writer.current?.showOutline();
            setOutline(!outline);
          }}
        >
          Outline: {outline ? "shown" : "hidden"}
        </Button>
        <Button variant="secondary" disabled={!ready} onClick={practice}>
          Retry practice
        </Button>
        {!ready ? (
          <Button
            variant="secondary"
            onClick={() => {
              setFeedback("Loading local stroke geometry…");
              setRetry((value) => value + 1);
            }}
          >
            Retry loading
          </Button>
        ) : null}
      </div>
      {sourceItemId && revision ? (
        <Button
          variant="secondary"
          style={{ marginTop: 18 }}
          onClick={() => void enroll()}
        >
          Add to writing review
        </Button>
      ) : null}
      <p className="small muted" style={{ marginTop: 22 }}>
        Stroke matching is writing practice, not a fluency or textbook exercise
        score. Geometry: Hanzi Writer Data / Make Me a Hanzi / Arphic
        Technology.
      </p>
    </>
  );
}
