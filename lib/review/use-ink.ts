"use client";
import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import { inkByWord } from "./ink";

/** The time, refreshed once a minute, so a word fades on screen when it falls due. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Saved review cards: undefined while loading, null when this browser cannot read them. */
export function useReviewCards() {
  return useLiveQuery(async () => {
    try {
      return await db.reviewCards.toArray();
    } catch {
      return null;
    }
  }, []);
}

/** The ink of every word in review, or undefined until the records are read. */
export function useWordInk() {
  const cards = useReviewCards();
  const now = useNow();
  return useMemo(() => (cards ? inkByWord(cards, now) : undefined), [cards, now]);
}
