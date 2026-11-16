import type { ReviewCard } from "@/lib/storage/db.client";

export type QueueCandidateKind = "vocab" | "grammar" | "sentence";

/** A word or grammar point the queue may introduce, in source order within its lesson. */
export type QueueWord = {
  id: string;
  hanzi: string;
  pinyin?: string;
  meaning?: string;
  lessonNumber: number;
  kind?: QueueCandidateKind;
  sectionId?: string;
};
export type QueueReason = "missed" | "exerciseMissed" | "flagged" | "mistakes" | "studied";
export type QueueSignals = {
  /** Vocabulary id to the number of quiz questions missed on it. */
  missed: Readonly<Record<string, number>>;
  /** Source item ids missed in exercises (repeated ids increase count up to 3). */
  missedExercises?: readonly string[];
  /** Ids the learner flagged for later. */
  flagged: ReadonlySet<string>;
  /** Characters whose handwriting attempts finished with mistakes. */
  mistakeCharacters: ReadonlySet<string>;
  /** Lessons with at least one studied section. */
  studiedLessons: ReadonlySet<number>;
  /** Section ids the learner has marked completed (queues grammar points in those sections). */
  studiedSections?: ReadonlySet<string>;
  /** Source item ids the learner marked studied one by one (HSK topic sentences). */
  studiedItems?: ReadonlySet<string>;
};
export type QueuePick = { word: QueueWord; score: number; reason: QueueReason };

/** How many never-rated cards the queue keeps waiting. It tops the pile up to
 * this number and stops, so new material arrives at the pace it is reviewed. */
export const QUEUE_TARGET = 20;
/** Maximum due cards included in one review round. */
export const REVIEW_ROUND_CAP = 20;

const weights: Record<QueueReason | "studiedItem", number> = {
  missed: 5,
  exerciseMissed: 5,
  flagged: 4,
  mistakes: 3,
  studied: 2,
  /** A sentence the learner marked studied by hand outranks mere exposure to its lesson. */
  studiedItem: 3,
};

/** Counts how many times each source item id was missed in an exercise. */
export function countMissedSourceItems(missedIds: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const id of missedIds) {
    if (!id) continue;
    counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

/** Attaches a list of source item ids missed in exercises to existing queue signals. */
export function withExerciseMisses(signals: QueueSignals, missedExerciseIds: readonly string[]): QueueSignals {
  if (!missedExerciseIds.length) return signals;
  return {
    ...signals,
    missedExercises: [...(signals.missedExercises ?? []), ...missedExerciseIds],
  };
}

/** Hanzi answers the learner missed in one exercise, kept until that exercise is passed. */
export type ExerciseMiss = { exerciseId: string; texts: readonly string[] };

/** Maps missed exercise answers onto the same lesson's own vocabulary: a word
 * counts when its Hanzi appears in a missed answer. `lessonOf` resolves an
 * exercise id to its lesson number, or null when the lesson is not loaded. */
export function exerciseMissWordIds(
  misses: readonly ExerciseMiss[],
  words: readonly QueueWord[],
  lessonOf: (exerciseId: string) => number | null,
): string[] {
  const ids: string[] = [];
  for (const miss of misses) {
    const lessonNumber = lessonOf(miss.exerciseId);
    if (lessonNumber === null) continue;
    for (const word of words) {
      if ((word.kind ?? "vocab") !== "vocab" || word.lessonNumber !== lessonNumber || !word.hanzi) continue;
      if (miss.texts.some((text) => text.includes(word.hanzi))) ids.push(word.id);
    }
  }
  return ids;
}

/** Ranks words and grammar points the learner has shown a need for. Evidence of
 * difficulty leads: quiz or exercise misses (up to three count per channel),
 * then flags, then characters written with mistakes, then plain exposure
 * through a studied lesson (vocab), studied section (grammar) or a sentence marked studied. Ties keep
 * source order, earliest lesson first. An item with no signal is never queued,
 * and an enrolled item or duplicate word is offered once. */
export function rankQueue(words: readonly QueueWord[], signals: QueueSignals, enrolledIds: ReadonlySet<string>): QueuePick[] {
  const seen = new Set<string>();
  const picks: (QueuePick & { order: number })[] = [];
  const exerciseMissCounts = signals.missedExercises?.length ? countMissedSourceItems(signals.missedExercises) : {};
  words.forEach((word, order) => {
    const kind = word.kind ?? "vocab";
    const dedupeKey = kind === "vocab" ? `vocab:${word.hanzi}` : `${kind}:${word.id}`;
    if (enrolledIds.has(word.id) || seen.has(dedupeKey)) return;
    const studiedHit =
      kind === "grammar"
        ? Boolean(word.sectionId && signals.studiedSections?.has(word.sectionId))
        : kind === "sentence"
          ? Boolean(signals.studiedItems?.has(word.id))
          : signals.studiedLessons.has(word.lessonNumber);
    const parts: Record<QueueReason, number> = {
      missed: Math.min(signals.missed[word.id] ?? 0, 3) * weights.missed,
      exerciseMissed: Math.min(exerciseMissCounts[word.id] ?? 0, 3) * weights.exerciseMissed,
      flagged: signals.flagged.has(word.id) ? weights.flagged : 0,
      mistakes:
        kind === "vocab" && Array.from(word.hanzi).some((character) => signals.mistakeCharacters.has(character))
          ? weights.mistakes
          : 0,
      studied: studiedHit ? (kind === "sentence" ? weights.studiedItem : weights.studied) : 0,
    };
    const score = parts.missed + parts.exerciseMissed + parts.flagged + parts.mistakes + parts.studied;
    if (score === 0) return;
    seen.add(dedupeKey);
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

/** Writing-recall card id for a character, as `enrollWriting` stores it. */
export function writingCardId(character: string) {
  return `character:${character.codePointAt(0)?.toString(16)}:writing`;
}

/**
 * Slots to hold back for writing-recall cards before source entries fill the
 * allowance, so characters written with mistakes are not starved by a large
 * chapter: one per distinct, not yet enrolled character, up to `max`.
 */
export function writingReserve(
  troubled: readonly { character: string; sourceItemId?: string }[],
  enrolledIds: ReadonlySet<string>,
  allowance: number,
  max: number,
) {
  const waiting = new Set(
    troubled
      .filter((attempt) => attempt.sourceItemId && !enrolledIds.has(writingCardId(attempt.character)))
      .map((attempt) => attempt.character),
  );
  return Math.max(0, Math.min(waiting.size, max, allowance));
}
