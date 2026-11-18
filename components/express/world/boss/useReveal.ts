"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motionAllowed } from "@/lib/express/world/motion";
import type { RevealStep } from "@/lib/express/world/reveal";

/** The shield breaks, then each answer lands, then the ending. All shorter than the effect (510ms) plus a beat. */
export const BREAK_MS = 650;
export const STEP_MS = 650;
export const END_MS = 600;

export type RevealState = {
  /** Answers played back so far (0 to `steps.length`). */
  shown: number;
  /** The shield has broken. */
  broken: boolean;
  /** Playback is over (or was never played): show the ending and the full list. */
  done: boolean;
  skip: () => void;
};

/**
 * Plays a graded paper back, one answer per beat. Without motion (reduced
 * motion, Celebrations off, or no window) it starts done, so the static result
 * and answer key show at once. `onStep` runs as each answer lands; `onEnd` once
 * when the ending shows, whether played or skipped.
 */
export function useReveal(
  steps: readonly RevealStep[] | null,
  { onStep, onEnd }: { onStep: (step: RevealStep) => void; onEnd: () => void },
): RevealState {
  const [animate] = useState(() => (steps ? motionAllowed() : false));
  const [shown, setShown] = useState(() => (steps && !animate ? steps.length : 0));
  const [broken, setBroken] = useState(() => Boolean(steps && !animate));
  const [done, setDone] = useState(() => Boolean(steps && !animate));
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const callbacks = useRef({ onStep, onEnd });
  useEffect(() => {
    callbacks.current = { onStep, onEnd };
  });
  const ended = useRef(false);

  const finish = useCallback(() => {
    for (const timer of timers.current) clearTimeout(timer);
    timers.current = [];
    setBroken(true);
    setShown(steps?.length ?? 0);
    setDone(true);
    if (!ended.current) {
      ended.current = true;
      callbacks.current.onEnd();
    }
  }, [steps]);

  useEffect(() => {
    if (!steps || !animate) {
      if (steps && !ended.current) {
        ended.current = true;
        callbacks.current.onEnd();
      }
      return;
    }
    const list = timers.current;
    list.push(setTimeout(() => setBroken(true), 0));
    steps.forEach((step, index) => {
      list.push(
        setTimeout(() => {
          setShown(index + 1);
          callbacks.current.onStep(step);
        }, BREAK_MS + index * STEP_MS),
      );
    });
    list.push(setTimeout(finish, BREAK_MS + steps.length * STEP_MS + END_MS));
    return () => {
      for (const timer of list) clearTimeout(timer);
      timers.current = [];
    };
  }, [steps, animate, finish]);

  return { shown, broken, done, skip: finish };
}
