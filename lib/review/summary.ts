import type { ReviewCard } from "@/lib/storage/db.client";

export type ReviewSummary = {
  enrolled: number;
  due: ReviewCard[];
  nextDueAt: number | null;
};

/**
 * Derives review states from actual saved cards with one consistent notion of
 * now. Due cards keep their scheduled order; `nextDueAt` is the earliest
 * future due time, so "all caught up" can say when the next review opens.
 */
export function summarizeReviewCards(cards: readonly ReviewCard[], now: number): ReviewSummary {
  const due = cards.filter((card) => card.due <= now).sort((a, b) => a.due - b.due);
  const future = cards.filter((card) => card.due > now);
  return {
    enrolled: cards.length,
    due,
    nextDueAt: future.length ? Math.min(...future.map((card) => card.due)) : null,
  };
}
