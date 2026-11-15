"use client";
import { db } from "@/lib/storage/db.client";
import { expressUrl } from "@/lib/express/routes";
import type { ExpressEnvelope, GrammarIndexResponse } from "@/lib/express/types";
import { enrollGrammarBatch, enrollSentenceBatch, enrollVocabularyBatch, enrollWriting } from "./fsrs";
import { studiedTopicSentences } from "./topic-sentences.client";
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
  const studiedLessons = new Set(progress.filter((entry) => entry.completedSectionIds.length > 0).map((entry) => entry.lessonNumber));
  const studiedSections = new Set(progress.flatMap((entry) => entry.completedSectionIds));
  const studiedItems = new Set(marks.filter((mark) => mark.studied).map((mark) => mark.id));
  const evidenceIds = [...Object.keys(missed), ...missedExercises, ...exerciseMisses.map((miss) => miss.exerciseId), ...flagged];
  if (!studiedLessons.size && !studiedSections.size && !studiedItems.size && !evidenceIds.length && !mistakeCharacters.size) return empty;

  const overview = await json<Overview>(expressUrl({ kind: "overview" }));
  const chapters = overview.data.books
    .flatMap((book) => book.chapters)
    .filter((chapter) => studiedLessons.has(chapter.lessonNumber) || evidenceIds.some((id) => id.startsWith(`${chapter.lessonId}-`)));
  const candidates: QueueWord[] = [];
  let revision = overview.corpus_revision;
  for (const chapter of chapters) {
    const loaded = await chapterWords(chapter);
    revision = loaded.revision || revision;
    candidates.push(...loaded.words.map((word) => ({ ...word, lessonNumber: chapter.lessonNumber, kind: "vocab" as const })));
  }
  missedExercises.push(
    ...exerciseMissWordIds(exerciseMisses, candidates, (exerciseId) => {
      const chapter = chapters.find((entry) => exerciseId.startsWith(`${entry.lessonId}-`));
      return chapter ? chapter.lessonNumber : null;
    }),
  );
  try {
    const grammarIndex = await json<ExpressEnvelope<GrammarIndexResponse>>(expressUrl({ kind: "grammarIndex" }));
    revision = grammarIndex.corpus_revision || revision;
    for (const group of grammarIndex.data.groups) {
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
          lessonNumber: point.lessonNumber,
          kind: "grammar",
          sectionId: point.sectionId,
        });
      }
    }
  } catch {
    // Vocabulary queueing continues even if the grammar index is unavailable.
  }

  try {
    // Sentences marked studied inside HSK topics queue as cards of their own.
    candidates.push(...(await studiedTopicSentences(overview.data.courses ?? [], studiedItems)));
  } catch {
    // Vocabulary and grammar queueing continue without topic sentences.
  }

  const enrolled = new Set(cards.map((card) => card.sourceItemId));
  // Hold slots for writing recall so a large chapter cannot crowd it out.
  const reserve = writingReserve(troubled, new Set(cards.map((card) => card.id)), allowance, maxWritingCards);
  const picks = rankQueue(
    candidates,
    { missed, missedExercises, flagged, mistakeCharacters, studiedLessons, studiedSections, studiedItems },
    enrolled,
  ).slice(0, allowance - reserve);
  const vocabPicks = picks.filter((pick) => (pick.word.kind ?? "vocab") === "vocab");
  const grammarPicks = picks.filter((pick) => pick.word.kind === "grammar");
  const sentencePicks = picks.filter((pick) => pick.word.kind === "sentence");
  const [addedVocab, addedGrammar, addedSentences] = await Promise.all([
    enrollVocabularyBatch(vocabPicks.map((pick) => pick.word), revision),
    enrollGrammarBatch(
      grammarPicks.map((pick) => ({
        id: pick.word.id,
        topicZh: pick.word.hanzi,
        explanationEn: pick.word.meaning,
      })),
      revision,
    ),
    enrollSentenceBatch(
      sentencePicks.map((pick) => ({
        id: pick.word.id,
        hanzi: pick.word.hanzi,
        pinyin: pick.word.pinyin,
        english: pick.word.meaning,
      })),
      revision,
    ),
  ]);
  const added = [...addedVocab, ...addedGrammar, ...addedSentences];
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
