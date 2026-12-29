"use client";
import { bookIdOf } from "@/lib/corpus/ids";
import { db } from "@/lib/storage/db.client";
import { expressUrl } from "@/lib/express/routes";
import type { ExpressEnvelope, GrammarIndexResponse } from "@/lib/express/types";
import { enrollGrammarBatch, enrollVocabularyBatch, enrollWriting } from "./fsrs";
import { chapterWords, json, type Overview } from "./words.client";
import { exerciseMissWordIds, queueAllowance, rankQueue, writingReserve, type ExerciseMiss, type QueueReason, type QueueWord } from "./auto-queue";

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

const missesKey = "review-exercise-misses";
const maxStoredMisses = 60;

/** Missed exercise answers waiting to feed the queue. Per device, like the
 * queue setting: it is a hint for what to introduce, not a learner record. */
export function readExerciseMisses(): ExerciseMiss[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(missesKey) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is ExerciseMiss =>
        typeof entry?.exerciseId === "string" && Array.isArray(entry.texts) && entry.texts.every((text: unknown) => typeof text === "string"),
    );
  } catch {
    return [];
  }
}

/** Records the latest scored attempt of one exercise: its missed Hanzi
 * answers replace the earlier ones, and a clean attempt clears them. */
export function recordExerciseMisses(exerciseId: string, texts: readonly string[]) {
  try {
    const rest = readExerciseMisses().filter((entry) => entry.exerciseId !== exerciseId);
    const next = texts.length ? [...rest, { exerciseId, texts }] : rest;
    localStorage.setItem(missesKey, JSON.stringify(next.slice(-maxStoredMisses)));
  } catch {
    // Storage is unavailable; the queue simply misses this hint.
  }
}

export type QueueFill = { added: string[]; reasons: Partial<Record<QueueReason, number>>; characters: number };
export type QueueFillOptions = { missedExerciseIds?: readonly string[] };
const maxWritingCards = 3;

/** Tops the waiting pile up from what the learner has done: quiz misses,
 * exercise misses, flags, handwriting mistakes, studied lessons and studied
 * grammar sections. Reads saved records and the mounted corpus; it never marks
 * study or changes a rating. Resolves with nothing added when the pile is full,
 * nothing qualifies, or the corpus cannot be reached. */
export async function fillReviewQueue(options: QueueFillOptions = {}): Promise<QueueFill> {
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
  const exerciseMisses = readExerciseMisses();
  const missedExercises = [...(options.missedExerciseIds ?? [])];
  const flagged = new Set(marks.filter((mark) => mark.flagged).map((mark) => mark.id));
  const troubled = attempts.filter((attempt) => attempt.completed && attempt.totalMistakes > 0);
  const mistakeCharacters = new Set(troubled.map((attempt) => attempt.character));
  const studiedLessons = new Set(progress.filter((entry) => entry.completedSectionIds.length > 0).map((entry) => entry.lessonId));
  const studiedSections = new Set(progress.flatMap((entry) => entry.completedSectionIds));
  const evidenceIds = [...Object.keys(missed), ...missedExercises, ...exerciseMisses.map((miss) => miss.exerciseId), ...flagged];
  if (!studiedLessons.size && !studiedSections.size && !evidenceIds.length && !mistakeCharacters.size) return empty;

  const overview = await json<Overview>(expressUrl({ kind: "overview" }));
  const chapters = overview.data.books
    .flatMap((book) => book.chapters)
    .filter((chapter) => studiedLessons.has(chapter.lessonId) || evidenceIds.some((id) => id.startsWith(`${chapter.lessonId}-`)));
  const candidates: QueueWord[] = [];
  let revision = overview.corpus_revision;
  for (const chapter of chapters) {
    const loaded = await chapterWords(chapter);
    revision = loaded.revision || revision;
    candidates.push(...loaded.words.map((word) => ({ ...word, lessonId: chapter.lessonId, kind: "vocab" as const })));
  }
  missedExercises.push(
    ...exerciseMissWordIds(exerciseMisses, candidates, (exerciseId) => {
      const chapter = chapters.find((entry) => exerciseId.startsWith(`${entry.lessonId}-`));
      return chapter ? chapter.lessonId : null;
    }),
  );
  try {
    const books = overview.data.books.filter((book) =>
      [...studiedSections, ...evidenceIds].some((id) => id.startsWith(`${book.id}-`)),
    );
    const indexes = await Promise.all(
      books.map((book) =>
        json<ExpressEnvelope<GrammarIndexResponse>>(
          expressUrl({ kind: "grammarIndex" }, new URLSearchParams({ book: book.id })),
        ),
      ),
    );
    revision = indexes[0]?.corpus_revision || revision;
    for (const group of indexes.flatMap((index) => index.data.groups)) {
      for (const point of group.points) {
        const gloss = point.gloss
          ? point.glossProvenance === "learning_aid"
            ? `${point.gloss} (learning aid)`
            : point.gloss
          : undefined;
        candidates.push({
          id: point.pointId,
          hanzi: point.pattern,
          meaning: gloss,
          lessonId: point.lessonId,
          kind: "grammar",
          sectionId: point.sectionId,
        });
      }
    }
  } catch {
    // Vocabulary queueing continues even if the grammar index is unavailable.
  }

  const enrolled = new Set(cards.map((card) => card.sourceItemId));
  // Hold slots for writing recall so a large chapter cannot crowd it out.
  const reserve = writingReserve(troubled, new Set(cards.map((card) => card.id)), allowance, maxWritingCards);
  // Two textbooks can teach the same word: a word already in review from one
  // book is not introduced again from another.
  const reviewedIn = new Map(cards.filter((card) => card.kind === "recognition").map((card) => [card.front, bookIdOf(card.sourceItemId)]));
  const fresh = candidates.filter((word) => {
    const book = word.kind === "vocab" ? reviewedIn.get(word.hanzi) : undefined;
    return !book || book === bookIdOf(word.id);
  });
  const picks = rankQueue(
    fresh,
    { missed, missedExercises, flagged, mistakeCharacters, studiedLessons, studiedSections },
    enrolled,
  ).slice(0, allowance - reserve);
  const vocabPicks = picks.filter((pick) => (pick.word.kind ?? "vocab") === "vocab");
  const grammarPicks = picks.filter((pick) => pick.word.kind === "grammar");
  const [addedVocab, addedGrammar] = await Promise.all([
    enrollVocabularyBatch(vocabPicks.map((pick) => pick.word), revision),
    enrollGrammarBatch(
      grammarPicks.map((pick) => ({
        id: pick.word.id,
        topicZh: pick.word.hanzi,
        explanationEn: pick.word.meaning,
      })),
      revision,
    ),
  ]);
  const added = [...addedVocab, ...addedGrammar];
  const addedIds = new Set(added);
  const reasons: Partial<Record<QueueReason, number>> = {};
  for (const pick of picks) {
    const cardId = `${pick.word.kind ?? "vocab"}:${pick.word.id}:recognition`;
    if (addedIds.has(cardId)) reasons[pick.reason] = (reasons[pick.reason] ?? 0) + 1;
  }
  // Characters written with mistakes also come back as writing recall, a few at a time.
  let characters = 0;
  for (const attempt of troubled) {
    // `added` already holds every writing card enrolled so far.
    if (characters >= maxWritingCards || added.length >= allowance) break;
    if (!attempt.sourceItemId) continue;
    if (await enrollWriting(attempt.character, attempt.sourceItemId, revision)) {
      added.push(`character:${attempt.character.codePointAt(0)?.toString(16)}:writing`);
      characters += 1;
    }
  }
  return { added, reasons, characters };
}
