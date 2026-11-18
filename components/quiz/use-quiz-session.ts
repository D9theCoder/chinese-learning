"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch } from "react";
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

const QUIZ_CHANNEL = "ez-quiz-session";

function makeTabId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Resumes a matching unfinished run, then keeps the saved run and the
 * finished result in IndexedDB current while guarding against cross-tab overwrites. */
export function useQuizSession({ config, deck, href, state, dispatch }: SessionOptions) {
  const [tabId] = useState(makeTabId);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [tabConflict, setTabConflict] = useState(false);
  const [best, setBest] = useState<{ previous: number; isNew: boolean } | null>(null);
  const saved = useRef(false);
  const claimed = useRef(false);
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(QUIZ_CHANNEL);
    channelRef.current = channel;
    channel.onmessage = (event: MessageEvent<{ type?: string; ownerId?: string }>) => {
      if (event.data?.type === "claim" && event.data.ownerId && event.data.ownerId !== tabId) {
        setTabConflict(true);
      }
    };
    return () => {
      channel.close();
      if (channelRef.current === channel) channelRef.current = null;
    };
  }, [tabId]);

  // Resume a matching unfinished run, then announce ownership to any other open quiz tab.
  useEffect(() => {
    let cancelled = false;
    claimed.current = false;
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
        if (!cancelled) {
          channelRef.current?.postMessage({ type: "claim", ownerId: tabId });
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
    // Only a different quiz or deck restores; the reducer's dispatch is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [href, deck, tabId]);

  useEffect(() => {
    if (!ready || tabConflict) return;
    if (state.phase === "finished") {
      if (saved.current || !state.answers.length) return;
      saved.current = true;
      void db
        .transaction("rw", db.quizResults, db.quizSessions, async () => {
          const previous = await db.quizResults
            .filter((result) => result.mode === config.mode && difficultyOf(result) === config.difficulty)
            .toArray();
          const previousBest = previous.reduce((top, result) => Math.max(top, result.score), 0);
          await db.quizResults.add(quizResult(config, state, deck));
          const existing = await db.quizSessions.get("current");
          if (!existing || !existing.ownerId || existing.ownerId === tabId) {
            await db.quizSessions.delete("current");
          }
          return previousBest;
        })
        .then((previousBest) =>
          setBest({ previous: previousBest, isNew: state.score > previousBest && state.score > 0 }),
        )
        .catch(() => setStorageError("This result could not be saved to your quiz history."));
      return;
    }
    void db
      .transaction("rw", db.quizSessions, async () => {
        const existing = await db.quizSessions.get("current");
        if (claimed.current && existing?.ownerId && existing.ownerId !== tabId) {
          return "conflict" as const;
        }
        await db.quizSessions.put({
          id: "current",
          state,
          updatedAt: new Date().toISOString(),
          ownerId: tabId,
        });
        claimed.current = true;
        return "saved" as const;
      })
      .then((outcome) => {
        if (outcome === "conflict") setTabConflict(true);
      })
      .catch(() =>
        setStorageError("Your quiz progress cannot be saved on this device. You can still play this run."),
      );
  }, [ready, tabConflict, state, config, deck, tabId]);

  const takeOver = useCallback(() => {
    setTabConflict(false);
    claimed.current = true;
    channelRef.current?.postMessage({ type: "claim", ownerId: tabId });
    if (state.phase !== "finished") {
      void db.quizSessions
        .put({
          id: "current",
          state,
          updatedAt: new Date().toISOString(),
          ownerId: tabId,
        })
        .catch(() =>
          setStorageError("Your quiz progress cannot be saved on this device. You can still play this run."),
        );
    }
  }, [state, tabId]);

  return { ready, storageError, tabConflict, takeOver, best };
}
