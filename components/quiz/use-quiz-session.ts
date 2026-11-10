"use client";

import { useEffect, useRef, useState, type Dispatch } from "react";
import { db } from "@/lib/storage/db.client";
import { isResumable, quizResult, type QuizAction, type QuizGameState } from "@/lib/quiz/game";
import { difficultyOf, type QuizConfig, type QuizDeck } from "@/lib/quiz/types";

type SessionOptions = {
  config: QuizConfig;
  deck: QuizDeck;
  href: string;
  state: QuizGameState;
  dispatch: Dispatch<QuizAction>;
};

/** Resumes a matching unfinished run, then keeps the saved run and the
 * finished result in IndexedDB current. */
export function useQuizSession({ config, deck, href, state, dispatch }: SessionOptions) {
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [best, setBest] = useState<{ previous: number; isNew: boolean } | null>(null);
  const saved = useRef(false);

  // Resume a matching unfinished run, then keep the saved run current.
  useEffect(() => {
    let cancelled = false;
    db.quizSessions
      .get("current")
      .then((session) => {
        if (!cancelled && isResumable(session?.state, href, deck))
          dispatch({ type: "restore", state: session.state });
      })
      .catch(() => {
        if (!cancelled)
          setStorageError("Your quiz progress cannot be saved on this device. You can still play this run.");
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
    // Only a different quiz or deck restores; the reducer's dispatch is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [href, deck]);
  useEffect(() => {
    if (!ready) return;
    if (state.phase === "finished") {
      if (saved.current || !state.answers.length) return;
      saved.current = true;
      void db
        .transaction("rw", db.quizResults, db.quizSessions, async () => {
          const previous = await db.quizResults.filter((result) => result.mode === config.mode && difficultyOf(result) === config.difficulty).toArray();
          const previousBest = previous.reduce((top, result) => Math.max(top, result.score), 0);
          await db.quizResults.add(quizResult(config, state, deck));
          await db.quizSessions.delete("current");
          return previousBest;
        })
        .then((previousBest) =>
          setBest({ previous: previousBest, isNew: state.score > previousBest && state.score > 0 }),
        )
        .catch(() => setStorageError("This result could not be saved to your quiz history."));
      return;
    }
    db.quizSessions
      .put({ id: "current", state, updatedAt: new Date().toISOString() })
      .catch(() =>
        setStorageError("Your quiz progress cannot be saved on this device. You can still play this run."),
      );
  }, [ready, state, config, deck]);

  return { ready, storageError, best };
}
