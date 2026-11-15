import type { ReviewCard } from "@/lib/storage/db.client";

/** A word the queue may introduce, in source order within its lesson. */
export type QueueWord = { id: string; hanzi: string; pinyin?: string; meaning?: string; lessonNumber: number };
export type QueueReason = "missed" | "flagged" | "mistakes" | "studied";
export type QueueSignals = {
  /** Vocabulary id to the number of quiz questions missed on it. */
  missed: Readonly<Record<string, number>>;
  /** Ids the learner flagged for later. */
  flagged: ReadonlySet<string>;
  /** Characters whose handwriting attempts finished with mistakes. */
  mistakeCharacters: ReadonlySet<string>;
  /** Lessons with at least one studied section. */
  studiedLessons: ReadonlySet<number>;
};
export type QueuePick = { word: QueueWord; score: number; reason: QueueReason };

/** How many never-rated cards the queue keeps waiting. It tops the pile up to
 * this number and stops, so new material arrives at the pace it is reviewed. */
export const QUEUE_TARGET = 10;

const weights: Record<QueueReason, number> = { missed: 5, flagged: 4, mistakes: 3, studied: 2 };

/** Ranks words the learner has shown a need for. Evidence of difficulty leads:
 * quiz misses (up to three count), then flags, then characters written with
 * mistakes, then plain exposure through a studied lesson. Ties keep source
 * order, earliest lesson first. A word with no signal is never queued, and a
 * word already enrolled, or printed twice, is offered once. */
export function rankQueue(words: readonly QueueWord[], signals: QueueSignals, enrolledIds: ReadonlySet<string>): QueuePick[] {
  const seen = new Set<string>();
  const picks: (QueuePick & { order: number })[] = [];
  words.forEach((word, order) => {
    if (enrolledIds.has(word.id) || seen.has(word.hanzi)) return;
    const parts: Record<QueueReason, number> = {
      missed: Math.min(signals.missed[word.id] ?? 0, 3) * weights.missed,
      flagged: signals.flagged.has(word.id) ? weights.flagged : 0,
      mistakes: Array.from(word.hanzi).some((character) => signals.mistakeCharacters.has(character)) ? weights.mistakes : 0,
      studied: signals.studiedLessons.has(word.lessonNumber) ? weights.studied : 0,
    };
    const score = parts.missed + parts.flagged + parts.mistakes + parts.studied;
    if (score === 0) return;
    seen.add(word.hanzi);
    const reason = (Object.keys(parts) as QueueReason[]).reduce((best, key) => (parts[key] > parts[best] ? key : best), "missed");
    picks.push({ word, score, reason, order });
  });
  return picks
    .sort((a, b) => b.score - a.score || a.word.lessonNumber - b.word.lessonNumber || a.order - b.order)
    .map(({ word, score, reason }) => ({ word, score, reason }));
}

/** Room left in the waiting pile: the target minus cards never rated yet. */
export function queueAllowance(cards: readonly ReviewCard[], target = QUEUE_TARGET) {
  const waiting = cards.filter((card) => !card.suspended && card.card.reps === 0).length;
  return Math.max(0, target - waiting);
}
