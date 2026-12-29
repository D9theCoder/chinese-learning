import { z } from "zod";
import { isStudyPath } from "@/lib/navigation/study-destination";
import { isStudyMarkId } from "@/lib/progress/ids";
import { quizDifficulties, storedQuizModes } from "@/lib/quiz/types";
import { backupPreferenceIds } from "@/lib/storage/preferences";
import { isCanonicalId } from "@/lib/corpus/ids";
import { isHanzi } from "@/lib/corpus/content";

const canonicalId = z.string().refine(isCanonicalId);
const timestamp = z.iso.datetime();
const character = z.string().refine(isHanzi);
const studyMarkId = z.string().refine(isStudyMarkId);
const numeric = z.number().finite().nonnegative();
const fsrsDate = z
  .union([z.date(), z.iso.datetime()])
  .transform((value) => (typeof value === "string" ? new Date(value) : value));
const card = z
  .object({
    due: fsrsDate,
    stability: numeric,
    difficulty: numeric,
    elapsed_days: numeric,
    scheduled_days: numeric,
    reps: numeric,
    lapses: numeric,
    state: z.number().int().min(0).max(3),
    last_review: fsrsDate.optional(),
    learning_steps: numeric,
  })
  .strict();
const log = z
  .object({
    rating: z.number().int().min(0).max(4),
    state: z.number().int().min(0).max(3),
    due: fsrsDate,
    stability: numeric,
    difficulty: numeric,
    elapsed_days: numeric,
    last_elapsed_days: numeric,
    scheduled_days: numeric,
    review: fsrsDate,
    learning_steps: numeric,
  })
  .strict();
const reviewCardSchema = z
    .object({
      id: z.string(),
      sourceItemId: canonicalId,
      kind: z.enum(["recognition", "writing"]),
      front: z.string().max(1000),
      back: z.string().max(10000),
      corpusRevision: z.string(),
      card,
      due: numeric,
      algorithmVersion: z.string(),
      suspended: z.boolean().optional(),
      updatedAt: timestamp.optional(),
    })
    .strict();

const exerciseResponse = z
  .object({
    itemId: z.string().min(1).max(200),
    value: z.union([
      z.string().max(10000),
      z.array(z.string().max(10000)).max(100),
    ]),
  })
  .strict();
const exerciseItemResult = z
  .object({
    itemId: z.string().min(1).max(200),
    correct: z.boolean(),
    earned: numeric,
    max: numeric,
    transcript: z.string().max(10000).optional(),
  })
  .strict();

const worldId = z.string().regex(/^[a-z0-9][a-z0-9-]*$/u).max(100);
const worldResponse = z.union([
  z.string().max(1000),
  z.number().finite(),
  z.array(z.string().max(100)).max(20),
  z.record(z.string().max(100), z.string().max(100)),
  z.object({ mistakes: numeric.max(1000), completed: z.boolean() }).strict(),
  z.null(),
]);

const schemas = {
  lessonProgress: z
    .object({
      lessonId: canonicalId,
      lessonNumber: z.number().int().min(1).max(99),
      lastSectionId: canonicalId,
      completedSectionIds: z.array(canonicalId),
      updatedAt: timestamp,
    })
    .strict(),
  exerciseAttempts: z
    .object({
      id: z.uuid(),
      exerciseId: canonicalId,
      answer: z.string().max(10000),
      createdAt: timestamp,
      updatedAt: timestamp.optional(),
      completed: z.boolean(),
      grading: z.enum(["ungraded", "scored", "self_rated"]),
      score: z.number().int().min(0).max(100).optional(),
      maxPoints: numeric.optional(),
      earnedPoints: numeric.optional(),
      responses: z.array(exerciseResponse).max(500).optional(),
      itemResults: z.array(exerciseItemResult).max(500).optional(),
      evaluatorVersion: z.string().min(1).max(50).optional(),
      corpusRevision: z.string().min(1).max(200).optional(),
      selfRating: z.enum(["not_yet", "almost", "confident"]).optional(),
    })
    .strict()
    .refine(
      (value) => {
        if (value.grading === "ungraded")
          return (
            value.score === undefined &&
            value.maxPoints === undefined &&
            value.earnedPoints === undefined &&
            value.selfRating === undefined
          );
        if (value.grading === "self_rated")
          return (
            value.selfRating !== undefined &&
            value.score === undefined &&
            value.maxPoints === undefined &&
            value.earnedPoints === undefined
          );
        return (
          value.score !== undefined &&
          value.maxPoints !== undefined &&
          value.earnedPoints !== undefined &&
          value.evaluatorVersion !== undefined &&
          value.maxPoints > 0 &&
          value.earnedPoints <= value.maxPoints
        );
      },
      {
        message:
          "Exercise attempt grading must match its score, points, and self-rating fields.",
      },
    ),
  writingAttempts: z
    .object({
      id: z.uuid(),
      character,
      sourceItemId: canonicalId.optional(),
      startedAt: timestamp,
      completedAt: timestamp,
      totalMistakes: numeric,
      totalStrokes: numeric,
      mode: z.enum(["guided", "quiz"]),
      hintCount: numeric,
      completed: z.boolean(),
      strokeDataRevision: z.string().optional(),
    })
    .strict(),
  reviewCards: reviewCardSchema,
  reviewLogs: z
    .object({
      id: z.uuid(),
      cardId: z.string(),
      rating: z.number().int().min(1).max(4),
      reviewedAt: timestamp,
      previousCard: reviewCardSchema.optional(),
      nextCard: reviewCardSchema.optional(),
      log,
      algorithmVersion: z.string(),
    })
    .strict(),
  preferences: z
    .object({
      id: z.enum(backupPreferenceIds),
      value: z.union([z.string(), z.boolean(), z.number().finite()]),
    })
    .strict(),
  studyMarks: z
    .object({
      id: studyMarkId,
      studied: z.boolean(),
      flagged: z.boolean(),
      updatedAt: timestamp,
    })
    .strict(),
  studyDestinations: z.object({
    id: z.enum(["lesson", "express", "writing", "review"]),
    href: z.string().refine(isStudyPath),
    label: z.string().min(1).max(200),
    itemId: studyMarkId.optional(),
    position: numeric.max(100_000_000),
    updatedAt: timestamp,
  }).strict(),
  collectionPractice: z.object({
    id: z.string().refine((value) => value.startsWith("/express/") && isStudyPath(value)),
    entryIds: z.array(canonicalId).min(1).max(10),
    revision: z.string(),
    expressRevision: z.string(),
    answers: z.array(z.enum(["again", "recalled"])).max(10),
    revealed: z.boolean(),
    updatedAt: timestamp,
  }).strict().refine((value) => value.answers.length <= value.entryIds.length && new Set(value.entryIds).size === value.entryIds.length),
  reviewSessions: z.object({
    id: z.literal("current"),
    cardIds: z.array(z.string()).max(20),
    completedIds: z.array(z.string()).max(20),
    kind: z.enum(["all", "recognition", "writing"]),
    updatedAt: timestamp,
  }).strict().refine((value) => new Set(value.cardIds).size === value.cardIds.length && new Set(value.completedIds).size === value.completedIds.length && value.completedIds.every((id) => value.cardIds.includes(id))),
  // Finished quiz runs only; an unfinished run stays on this device.
  quizResults: z.object({
    id: z.string().min(1).max(100),
    mode: z.enum(storedQuizModes),
    difficulty: z.enum(quizDifficulties).optional(),
    chapters: z.array(z.number().int().min(1).max(99)).min(1).max(99),
    length: z.number().int().min(1).max(100),
    lives: z.number().int().min(1).max(10),
    score: numeric.max(1_000_000),
    correct: numeric.max(100),
    answered: numeric.max(100),
    bestStreak: numeric.max(100),
    outcome: z.enum(["cleared", "out"]),
    missedWordIds: z.array(canonicalId).max(100),
    finishedAt: timestamp,
  }).strict(),
  // Express world progress. The kinds, not any particular planet or region, are fixed here.
  worldNodes: z.object({
    id: worldId,
    planetId: worldId,
    regionId: worldId,
    kind: z.enum(["level", "assessment", "boss"]),
    done: z.boolean().optional(),
    stars: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
    bestScore: z.number().int().min(0).max(100).optional(),
    attempts: z.number().int().min(0).max(1_000_000),
    updatedAt: timestamp,
  }).strict().refine((value) => (value.kind === "level" ? value.bestScore === undefined : value.done === undefined && value.stars === undefined)),
  // Finished attempts only; the paper in progress stays on this device.
  worldAttempts: z.object({
    id: z.uuid(),
    nodeId: worldId,
    regionId: worldId,
    planetId: worldId,
    kind: z.enum(["assessment", "boss"]),
    seed: z.string().min(1).max(200),
    contentRevision: z.string().min(1).max(64),
    itemIds: z.array(worldId).min(1).max(100),
    responses: z.record(worldId, worldResponse),
    results: z.array(z.object({
      itemId: worldId,
      correct: z.boolean(),
      earnedUnits: numeric.max(1000),
      maxUnits: numeric.max(1000),
    }).strict()).max(100),
    earnedUnits: numeric.max(100_000),
    maxUnits: numeric.max(100_000),
    score: z.number().int().min(0).max(100),
    passed: z.boolean().optional(),
    modifiers: z.record(z.string().max(60), z.union([z.string().max(200), z.number().finite(), z.boolean()])).optional(),
    finishedAt: timestamp,
  }).strict().refine((value) => value.earnedUnits <= value.maxUnits),
};

type Store = {
  schema: z.ZodType;
  /** Backups written before this store existed omit it. */
  optional?: true;
  /** Timestamp fields that mark a learning change, in order of preference: a
   * row counts by the first of them it has. Stores without one never prompt a backup. */
  changedAt?: string[];
};

/** Every learner store a backup carries. Device-only state (deviceState,
 * unfinished quiz sessions) is deliberately absent. */
export const learnerStores = {
  lessonProgress: { schema: schemas.lessonProgress, changedAt: ["updatedAt"] },
  // Older attempts have no updatedAt; their createdAt stands in.
  exerciseAttempts: { schema: schemas.exerciseAttempts, changedAt: ["updatedAt", "createdAt"] },
  writingAttempts: { schema: schemas.writingAttempts, changedAt: ["completedAt"] },
  reviewCards: { schema: schemas.reviewCards, changedAt: ["updatedAt"] },
  reviewLogs: { schema: schemas.reviewLogs, changedAt: ["reviewedAt"] },
  preferences: { schema: schemas.preferences },
  studyDestinations: { schema: schemas.studyDestinations, optional: true },
  collectionPractice: { schema: schemas.collectionPractice, optional: true, changedAt: ["updatedAt"] },
  reviewSessions: { schema: schemas.reviewSessions, optional: true },
  studyMarks: { schema: schemas.studyMarks, optional: true, changedAt: ["updatedAt"] },
  quizResults: { schema: schemas.quizResults, optional: true, changedAt: ["finishedAt"] },
  worldNodes: { schema: schemas.worldNodes, optional: true, changedAt: ["updatedAt"] },
  worldAttempts: { schema: schemas.worldAttempts, optional: true, changedAt: ["finishedAt"] },
} satisfies Record<string, Store>;

export type LearnerStore = keyof typeof learnerStores;
export const learnerStoreNames = Object.keys(learnerStores) as LearnerStore[];
