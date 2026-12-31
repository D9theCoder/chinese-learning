"use client";

import { useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from "react";
import type { Translate } from "@/lib/i18n/LanguageProvider";
import { db, type ExerciseAttempt } from "@/lib/storage/db.client";
import { draftAttempt, type AttemptIdentity } from "@/lib/exercises/attempts";
import type { ExerciseResponseMap } from "@/lib/exercises/scoring";

type ActiveAttempt = AttemptIdentity & { submitted: boolean };
export type Notice = { text: string; failed: boolean } | null;

export type ExerciseAttemptSession = {
  latest: ExerciseAttempt | null;
  status: "loading" | "ready" | "failed";
  identity: RefObject<ActiveAttempt>;
  startDraft(): ActiveAttempt;
  submit(finished: (identity: AttemptIdentity) => ExerciseAttempt): Promise<void>;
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
  /** Stores a finished attempt. It counts as submitted while it is still being
   * written, so an edit made meanwhile starts a new draft instead of replacing it. */
  async function submit(finished: (identity: AttemptIdentity) => ExerciseAttempt) {
    const open = identity.current;
    const sent = { ...open, submitted: true };
    identity.current = sent;
    try {
      await db.exerciseAttempts.put(finished(open));
    } catch (error) {
      // A second save of the same attempt may have finished it: only the last one may reopen it.
      if (identity.current === sent) identity.current = open;
      throw error;
    }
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

  return { ...load, identity, startDraft, submit };
}

/**
 * Debounces draft saves of the session's open attempt. A save still pending
 * when the form unmounts is written immediately rather than dropped. A
 * submitted attempt is immutable, so nothing is saved until the next edit
 * starts a new draft. `report` hears whether each save reached storage.
 */
export function useAttemptDraft(
  exerciseId: string,
  session: ExerciseAttemptSession,
  read: () => ExerciseResponseMap,
  report: (saved: boolean) => void,
) {
  return useDraftSaver(() => {
    const identity = session.identity.current;
    if (identity.submitted) return;
    db.exerciseAttempts.put(draftAttempt(exerciseId, identity, read())).then(
      () => report(true),
      () => report(false),
    );
  });
}

function useDraftSaver(save: () => void, delay = 300) {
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

/** Draft saves stay quiet: a saved draft clears an earlier save error and
 * keeps any other notice; a failed one says so. */
export function quietDraftReport(setNotice: Dispatch<SetStateAction<Notice>>, t: Translate) {
  return (saved: boolean) =>
    setNotice((current) =>
      saved
        ? current?.failed ? null : current
        : { text: t("Your response could not be saved. Keep a copy, then check that this browser can save site data."), failed: true },
    );
}
