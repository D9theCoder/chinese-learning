"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { db, type ExerciseAttempt } from "@/lib/storage/db.client";
import type { AttemptIdentity } from "@/lib/exercises/attempts";

export type ActiveAttempt = AttemptIdentity & { submitted: boolean };

export type ExerciseAttemptSession = {
  latest: ExerciseAttempt | null;
  status: "loading" | "ready" | "failed";
  identity: RefObject<ActiveAttempt>;
  startDraft(): ActiveAttempt;
  markSubmitted(): void;
};

/**
 * Loads the latest attempt for prefill. Completed attempts stay immutable, so
 * editing after a submission starts a fresh identity.
 */
export function useExerciseAttempt(
  exerciseId: string,
): ExerciseAttemptSession {
  const [load, setLoad] = useState<{ status: ExerciseAttemptSession["status"]; latest: ExerciseAttempt | null }>({
    status: "loading",
    latest: null,
  });
  const identity = useRef<ActiveAttempt>({
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    submitted: false,
  });
  function startDraft(): ActiveAttempt {
    const next = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      submitted: false,
    };
    identity.current = next;
    return next;
  }
  function markSubmitted() {
    identity.current = { ...identity.current, submitted: true };
  }

  useEffect(() => {
    let active = true;
    void db.exerciseAttempts
      .where("exerciseId")
      .equals(exerciseId)
      .sortBy("createdAt")
      .then((attempts) => {
        if (!active) return;
        const last = attempts.at(-1) ?? null;
        if (last) {
          identity.current = {
            id: last.completed ? crypto.randomUUID() : last.id,
            createdAt: last.completed
              ? new Date().toISOString()
              : last.createdAt,
            submitted: last.completed,
          };
        }
        setLoad({ status: "ready", latest: last });
      })
      .catch(() => {
        if (active) setLoad({ status: "failed", latest: null });
      });
    return () => {
      active = false;
    };
  }, [exerciseId]);

  return { ...load, identity, startDraft, markSubmitted };
}

/**
 * Debounces draft saves. A save still pending when the form unmounts is
 * written immediately rather than left to fire after the form is gone.
 */
export function useDraftSaver(save: () => void, delay = 300) {
  const timer = useRef<number | undefined>(undefined);
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(
    () => () => {
      if (timer.current === undefined) return;
      window.clearTimeout(timer.current);
      saveRef.current();
    },
    [],
  );
  function cancel() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }
  return {
    schedule() {
      cancel();
      timer.current = window.setTimeout(() => {
        timer.current = undefined;
        saveRef.current();
      }, delay);
    },
    cancel,
    flush() {
      if (timer.current === undefined) return;
      cancel();
      saveRef.current();
    },
  };
}
