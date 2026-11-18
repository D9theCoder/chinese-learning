"use client";

import Dexie, { type EntityTable } from "dexie";
import type { Card, ReviewLog } from "ts-fsrs";
import type { QuizGameState } from "@/lib/quiz/game";
import type { QuizResult } from "@/lib/quiz/types";
import type { Paper } from "@/lib/express/world/papers";
import type { ItemResponse, ItemResult } from "@/lib/express/world/scoring";

export type LessonProgress = {
  lessonId: string;
  lessonNumber: number;
  lastSectionId: string;
  completedSectionIds: string[];
  updatedAt: string;
};
type ExerciseResponseEntry = {
  itemId: string;
  value: string | string[];
};
type ExerciseItemResult = {
  itemId: string;
  correct: boolean;
  earned: number;
  max: number;
  transcript?: string;
};
type ExerciseGrading = "ungraded" | "scored" | "self_rated";
export type SelfRating = "not_yet" | "almost" | "confident";
export type ExerciseAttempt = {
  id: string;
  exerciseId: string;
  answer: string;
  createdAt: string;
  updatedAt?: string;
  completed: boolean;
  grading: ExerciseGrading;
  /** Submitted attempts only; drafts stay ungraded. */
  score?: number;
  maxPoints?: number;
  earnedPoints?: number;
  responses?: ExerciseResponseEntry[];
  itemResults?: ExerciseItemResult[];
  evaluatorVersion?: string;
  corpusRevision?: string;
  selfRating?: SelfRating;
};
export type WritingAttempt = {
  id: string;
  character: string;
  sourceItemId?: string;
  startedAt: string;
  completedAt: string;
  totalMistakes: number;
  totalStrokes: number;
  mode: "guided" | "quiz";
  hintCount: number;
  completed: boolean;
  strokeDataRevision?: string;
};
export type ReviewCard = {
  id: string;
  sourceItemId: string;
  kind: "recognition" | "writing";
  front: string;
  back: string;
  corpusRevision: string;
  card: Card;
  due: number;
  algorithmVersion: string;
  suspended?: boolean;
  updatedAt?: string;
};
export type ReviewHistory = {
  id: string;
  cardId: string;
  rating: number;
  reviewedAt: string;
  log: ReviewLog;
  algorithmVersion: string;
  previousCard?: ReviewCard;
  nextCard?: ReviewCard;
};
export type Preference = { id: string; value: string | boolean | number };
export type StudyMark = {
  id: string;
  studied: boolean;
  flagged: boolean;
  updatedAt: string;
};

export type StudyDestination = {
  id: "lesson" | "express" | "writing" | "review";
  href: string;
  label: string;
  itemId?: string;
  position: number;
  updatedAt: string;
};
export type CollectionPractice = {
  id: string;
  entryIds: string[];
  revision: string;
  expressRevision: string;
  answers: ("again" | "recalled")[];
  revealed: boolean;
  updatedAt: string;
};
export type ReviewSession = {
  id: "current";
  cardIds: string[];
  completedIds: string[];
  kind: "all" | "recognition" | "writing";
  updatedAt: string;
};
/** The one quiz in progress; its state shape lives in lib/quiz/game.ts. */
export type QuizSession = {
  id: "current";
  state: QuizGameState;
  updatedAt: string;
  ownerId?: string;
};
/** Progress on one stop of an Express region (a level, an assessment or the boss). */
export type WorldNodeRecord = {
  /** The node id, for example `hsk-1-r01-l2`. */
  id: string;
  planetId: string;
  regionId: string;
  kind: "level" | "assessment" | "boss";
  /** Levels only: the learner reached the last step. Stays true on replay. */
  done?: boolean;
  /** Levels only: the best run's stars, 1 to 3 (1 finished, 2 at most one miss, 3 perfect). */
  stars?: 1 | 2 | 3;
  /** Assessments and bosses: the best score so far, in whole percent. */
  bestScore?: number;
  /** Levels finished or papers submitted. */
  attempts: number;
  updatedAt: string;
};
/** One submitted assessment or boss paper, with the answer key's raw material. */
export type WorldAttempt = {
  id: string;
  nodeId: string;
  regionId: string;
  planetId: string;
  kind: "assessment" | "boss";
  seed: string;
  contentRevision: string;
  itemIds: string[];
  responses: Record<string, ItemResponse>;
  results: ItemResult[];
  earnedUnits: number;
  maxUnits: number;
  /** Whole percent (G9). */
  score: number;
  /** Bosses only: score at or above the pass mark when it was taken. */
  passed?: boolean;
  /** Seam for lifelines (G5): nothing writes it yet. */
  modifiers?: Record<string, string | number | boolean>;
  finishedAt: string;
};
/** The one assessment or boss paper in progress. Device-only, like quizSessions. */
export type WorldSession = {
  id: "current";
  nodeId: string;
  paper: Paper;
  responses: Record<string, ItemResponse>;
  /** Index of the item being answered. */
  position: number;
  startedAt: string;
  updatedAt: string;
};
export type DeviceState = {
  id: "backup";
  lastExportAt?: string;
  dismissedUntil?: string;
};

export class LearningDatabase extends Dexie {
  lessonProgress!: EntityTable<LessonProgress, "lessonId">;
  exerciseAttempts!: EntityTable<ExerciseAttempt, "id">;
  writingAttempts!: EntityTable<WritingAttempt, "id">;
  reviewCards!: EntityTable<ReviewCard, "id">;
  reviewLogs!: EntityTable<ReviewHistory, "id">;
  preferences!: EntityTable<Preference, "id">;
  studyMarks!: EntityTable<StudyMark, "id">;
  studyDestinations!: EntityTable<StudyDestination, "id">;
  collectionPractice!: EntityTable<CollectionPractice, "id">;
  reviewSessions!: EntityTable<ReviewSession, "id">;
  deviceState!: EntityTable<DeviceState, "id">;
  quizResults!: EntityTable<QuizResult, "id">;
  quizSessions!: EntityTable<QuizSession, "id">;
  worldNodes!: EntityTable<WorldNodeRecord, "id">;
  worldAttempts!: EntityTable<WorldAttempt, "id">;
  worldSessions!: EntityTable<WorldSession, "id">;

  constructor(name = "chinese-learning-v1") {
    super(name);
    this.version(1).stores({
      lessonDownloads: "&key,lessonId,downloadedAt",
      lessonProgress: "&lessonId,updatedAt",
      exerciseAttempts: "&id,exerciseId,createdAt",
      writingAttempts: "&id,character,completedAt",
      reviewCards: "&id,sourceItemId,due,kind",
      reviewLogs: "&id,cardId,reviewedAt",
      preferences: "&id",
      assetInventory: "&key,character,revision",
    });
    // Explicit second schema version demonstrates a non-destructive migration.
    this.version(2)
      .stores({ lessonProgress: "&lessonId,lessonNumber,updatedAt" })
      .upgrade((transaction) =>
        transaction
          .table("lessonProgress")
          .toCollection()
          .modify((progress) => {
            const match = /^dc2-ec1-l(\d{2})$/.exec(progress.lessonId);
            if (progress.lessonNumber === undefined && match)
              progress.lessonNumber = Number(match[1]);
          }),
      );
    // Version 3 drops the download and stroke-geometry caches that the removed
    // download system owned. Learner records are untouched: progress,
    // attempts, review cards and logs, and preferences survive the upgrade.
    this.version(3).stores({
      lessonDownloads: null,
      assetInventory: null,
    });
    // Study and flag marks are learner-owned and keyed by canonical corpus
    // identifiers (or the explicit character:<Han> convention).
    this.version(4).stores({ studyMarks: "&id" });
    this.version(5).stores({
      studyDestinations: "&id,updatedAt",
      collectionPractice: "&id,updatedAt",
      reviewSessions: "&id",
      deviceState: "&id",
    });
    // Version 6 records the scored and self-rated attempt contract. No row or
    // index rewrite is needed: existing ungraded attempts keep their shape.
    this.version(6).stores({
      exerciseAttempts: "&id,exerciseId,createdAt",
    });
    // Version 7 indexes change timestamps so the backup reminder counts recent
    // records without reading whole tables. Index-only: no rows are rewritten.
    this.version(7).stores({
      exerciseAttempts: "&id,exerciseId,createdAt,updatedAt",
      reviewCards: "&id,sourceItemId,due,kind,updatedAt",
      studyMarks: "&id,updatedAt",
    });
    // Version 8 adds quiz history and the resumable quiz run. Existing stores
    // are untouched.
    this.version(8).stores({
      quizResults: "&id,finishedAt",
      quizSessions: "&id",
    });
    // Version 9 adds the Express world: per-node progress, finished assessment
    // and boss attempts, and the one resumable paper. Learner records may be
    // wiped for Express (D10), so there is nothing to migrate: lessonProgress,
    // which the Lessons reader still owns, is untouched.
    this.version(9)
      .stores({
        worldNodes: "&id,regionId,planetId,updatedAt",
        worldAttempts: "&id,nodeId,finishedAt",
        worldSessions: "&id",
      })
      // Specialized HSK topics are gone, so their saved practice rows are dead.
      .upgrade((transaction) =>
        transaction.table("collectionPractice").filter((row) => /^\/express\/topics(?:[/?#]|$)/u.test(String(row.id))).delete(),
      );
    // Version 10 gives levels stars. The field is not indexed, so no store changes;
    // a level finished before stars existed keeps one star for finishing.
    this.version(10)
      .stores({})
      .upgrade((transaction) =>
        transaction.table("worldNodes").toCollection().modify((row) => {
          if (row.kind === "level" && row.done === true && row.stars === undefined) row.stars = 1;
        }),
      );
  }
}

// Dexie opens lazily. This client module is never imported by corpus access.
export const db = new LearningDatabase();
