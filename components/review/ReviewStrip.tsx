"use client";
import { useEffect, useRef } from "react";
import { inkOf } from "@/lib/review/ink";
import type { ReviewCard } from "@/lib/storage/db.client";

/** What the strip shows for a card. A writing card's word is its answer, and a grammar point is a phrase. */
const stripText = (card: ReviewCard) => (card.kind === "writing" ? "写" : card.id.startsWith("grammar:") ? "法" : card.front);

/** The round as a row of words: the rated ones have their new ink, the open one is framed. Decorative; the count above says the same. */
export function ReviewStrip({ cards, currentId, now }: { cards: readonly ReviewCard[]; currentId: string; now: number }) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = strip.current;
    const open = row?.querySelector<HTMLElement>("[data-open]");
    if (row && open) row.scrollLeft = open.offsetLeft - (row.clientWidth - open.offsetWidth) / 2;
  }, [currentId]);
  return (
    <div ref={strip} className="review-strip" lang="zh-Hans" aria-hidden="true">
      {cards.map((card) => (
        <span key={card.id} data-ink={inkOf(card, now).step} data-open={card.id === currentId ? "" : undefined}>
          {stripText(card)}
        </span>
      ))}
    </div>
  );
}
