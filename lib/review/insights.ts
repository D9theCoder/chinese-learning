import { Rating, State, type Grade } from "ts-fsrs";
import type { ReviewCard, ReviewHistory } from "@/lib/storage/db.client";
import { scheduler } from "@/lib/review/fsrs";
import { inkOf, type InkStep } from "@/lib/review/ink";

/** Midnight `offset` calendar days from `time`. Days are counted on the calendar,
 * never as 24 hours: a clock change makes one of them 23 or 25 hours long. */
function startOfDay(time: number, offset = 0) {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset).getTime();
}

/** Due counts for today (including anything overdue) and the following days. */
export function dueForecast(cards: readonly ReviewCard[], now: number, days = 7) {
  const counts = Array.from({ length: days }, (_, index) => ({ start: startOfDay(now, index), count: 0 }));
  for (const card of cards) {
    if (card.suspended) continue;
    const dueDay = startOfDay(Math.max(card.due, now));
    const bar = counts.find(({ start }) => start === dueDay);
    if (bar) bar.count++;
  }
  return counts;
}

export type MemoryStage = "new" | "learning" | "young" | "mature";

/** Where a card sits in memory: not yet seen, still in short steps, or on a
 * growing interval. "Mature" follows the common three-week stability line. */
function memoryStage(card: ReviewCard): MemoryStage {
  const state = card.card.state;
  if (state === State.New || card.card.reps === 0) return "new";
  if (state === State.Learning || state === State.Relearning) return "learning";
  return card.card.stability >= 21 ? "mature" : "young";
}

export function memoryStages(cards: readonly ReviewCard[]) {
  const stages: Record<MemoryStage, number> = { new: 0, learning: 0, young: 0, mature: 0 };
  for (const card of cards) if (!card.suspended) stages[memoryStage(card)]++;
  return stages;
}

/** Consecutive days with at least one rating, ending today or yesterday. */
export function reviewStreak(logs: readonly Pick<ReviewHistory, "reviewedAt">[], now: number) {
  const days = new Set(logs.map((log) => startOfDay(Date.parse(log.reviewedAt))));
  const first = days.has(startOfDay(now)) ? 0 : 1;
  let streak = 0;
  while (days.has(startOfDay(now, -first - streak))) streak++;
  return streak;
}

/** Words that keep slipping: most lapses first, then the hardest to hold. */
export function slippingCards(cards: readonly ReviewCard[], limit = 5) {
  return cards
    .filter((card) => !card.suspended && card.card.lapses > 0)
    .sort((a, b) => b.card.lapses - a.card.lapses || b.card.difficulty - a.card.difficulty)
    .slice(0, limit);
}

export function formatInterval(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 14) return `${days}d`;
  if (days < 60) return `${Math.round(days / 7)}w`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${(days / 365).toFixed(1).replace(/\.0$/, "")}y`;
}

/** What each rating would schedule and how dark it would leave the word, so the choice shows its consequence. */
export function ratingPreview(card: ReviewCard, now: number): Record<Grade, { interval: string; ink: InkStep }> {
  const at = new Date(now);
  const preview = (rating: Grade) => {
    const next = scheduler.next(card.card, at, rating).card;
    const due = next.due.getTime();
    return { interval: formatInterval(due - now), ink: inkOf({ card: next, due, suspended: card.suspended }, now).step };
  };
  return {
    [Rating.Again]: preview(Rating.Again),
    [Rating.Hard]: preview(Rating.Hard),
    [Rating.Good]: preview(Rating.Good),
    [Rating.Easy]: preview(Rating.Easy),
  } as Record<Grade, { interval: string; ink: InkStep }>;
}
