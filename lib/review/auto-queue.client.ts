"use client";
import { db } from "@/lib/storage/db.client";
import { expressUrl } from "@/lib/express/routes";
import { enrollVocabularyBatch, enrollWriting } from "./fsrs";
import { chapterWords, json, type Overview } from "./words.client";
import { queueAllowance, rankQueue, type QueueReason, type QueueWord } from "./auto-queue";

const settingKey = "review-auto-queue";
/** A per-device convenience like the theme: on unless the learner turns it off. */
export function autoQueueEnabled() {
  try {
    return localStorage.getItem(settingKey) !== "off";
  } catch {
    return true;
  }
}
export function setAutoQueueEnabled(enabled: boolean) {
  try {
    if (enabled) localStorage.removeItem(settingKey);
    else localStorage.setItem(settingKey, "off");
  } catch {
    // Storage is unavailable; the queue stays on for this visit.
  }
}

export type QueueFill = { added: string[]; reasons: Partial<Record<QueueReason, number>>; characters: number };
const maxWritingCards = 3;

/** Tops the waiting pile up from what the learner has done: quiz misses, flags,
 * handwriting mistakes and studied lessons. Reads saved records and the mounted
 * corpus; it never marks study or changes a rating. Resolves with nothing added
 * when the pile is full, nothing qualifies, or the corpus cannot be reached. */
export async function fillReviewQueue(): Promise<QueueFill> {
  const empty: QueueFill = { added: [], reasons: {}, characters: 0 };
  const [cards, progress, quizzes, marks, attempts] = await Promise.all([
    db.reviewCards.toArray(),
    db.lessonProgress.toArray(),
    db.quizResults.toArray(),
    db.studyMarks.toArray(),
    db.writingAttempts.toArray(),
  ]);
  const allowance = queueAllowance(cards);
  if (allowance === 0) return empty;
  const missed: Record<string, number> = {};
  for (const run of quizzes) for (const id of run.missedWordIds ?? []) missed[id] = (missed[id] ?? 0) + 1;
  const flagged = new Set(marks.filter((mark) => mark.flagged).map((mark) => mark.id));
  const troubled = attempts.filter((attempt) => attempt.completed && attempt.totalMistakes > 0);
  const mistakeCharacters = new Set(troubled.map((attempt) => attempt.character));
  const studiedLessons = new Set(progress.filter((entry) => entry.completedSectionIds.length > 0).map((entry) => entry.lessonNumber));
  const evidenceIds = [...Object.keys(missed), ...flagged];
  if (!studiedLessons.size && !evidenceIds.length && !mistakeCharacters.size) return empty;

  const overview = await json<Overview>(expressUrl({ kind: "overview" }));
  const chapters = overview.data.books
    .flatMap((book) => book.chapters)
    .filter((chapter) => studiedLessons.has(chapter.lessonNumber) || evidenceIds.some((id) => id.startsWith(`${chapter.lessonId}-`)));
  const words: QueueWord[] = [];
  let revision = overview.corpus_revision;
  for (const chapter of chapters) {
    const loaded = await chapterWords(chapter);
    revision = loaded.revision || revision;
    words.push(...loaded.words.map((word) => ({ ...word, lessonNumber: chapter.lessonNumber })));
  }
  const enrolled = new Set(cards.map((card) => card.sourceItemId));
  const picks = rankQueue(words, { missed, flagged, mistakeCharacters, studiedLessons }, enrolled).slice(0, allowance);
  const added = await enrollVocabularyBatch(picks.map((pick) => pick.word), revision);
  const addedIds = new Set(added);
  const reasons: Partial<Record<QueueReason, number>> = {};
  for (const pick of picks) {
    if (addedIds.has(`vocab:${pick.word.id}:recognition`)) reasons[pick.reason] = (reasons[pick.reason] ?? 0) + 1;
  }
  // Characters written with mistakes also come back as writing recall, a few at a time.
  let characters = 0;
  for (const attempt of troubled) {
    if (characters >= maxWritingCards || added.length + characters >= allowance) break;
    if (!attempt.sourceItemId) continue;
    if (await enrollWriting(attempt.character, attempt.sourceItemId, revision)) {
      added.push(`character:${attempt.character.codePointAt(0)?.toString(16)}:writing`);
      characters += 1;
    }
  }
  return { added, reasons, characters };
}
