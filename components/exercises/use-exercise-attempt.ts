"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { db, type ExerciseAttempt } from "@/lib/storage/db.client";
import type { AttemptIdentity } from "@/lib/exercises/attempts";

export type ActiveAttempt = AttemptIdentity & { submitted: boolean };

export type ExerciseAttemptSession = {
  latest: ExerciseAttempt | null;
  loaded: boolean;
  failed: boolean;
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
  const [latest, setLatest] = useState<ExerciseAttempt | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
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
        setLatest(last);
        if (last) {
          identity.current = {
            id: last.completed ? crypto.randomUUID() : last.id,
            createdAt: last.completed
              ? new Date().toISOString()
              : last.createdAt,
            submitted: last.completed,
          };
        }
        setLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [exerciseId]);

  return { latest, loaded, failed, identity, startDraft, markSubmitted };
}
