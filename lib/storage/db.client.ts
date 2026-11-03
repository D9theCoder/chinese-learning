"use client";

import Dexie, { type EntityTable } from "dexie";
import type { Card, ReviewLog } from "ts-fsrs";
import type { QuizGameState } from "@/lib/quiz/game";
import type { QuizMode } from "@/lib/quiz/types";

export type LessonProgress = {
  lessonId: string;
  lessonNumber: number;
  lastSectionId: string;
  completedSectionIds: string[];
  updatedAt: string;
};
export type ExerciseResponseEntry = {
  itemId: string;
  value: string | string[];
};
export type ExerciseItemResult = {
  itemId: string;
  correct: boolean;
  earned: number;
  max: number;
  transcript?: string;
};
export type ExerciseGrading = "ungraded" | "scored" | "self_rated";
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
export type QuizResult = {
  id: string;
  mode: QuizMode;
  /** Absent on runs finished before difficulty existed (played as medium). */
  difficulty?: "easy" | "medium" | "hard";
  chapters: number[];
  length: number;
  lives: number;
  score: number;
  correct: number;
  answered: number;
  bestStreak: number;
  outcome: "cleared" | "out";
  /** Canonical vocabulary IDs behind missed questions. */
  missedWordIds: string[];
  finishedAt: string;
};
/** The one quiz in progress; its state shape lives in lib/quiz/game.ts. */
export type QuizSession = {
  id: "current";
  state: QuizGameState;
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
  }
}

// Dexie opens lazily. This client module is never imported by corpus access.
export const db = new LearningDatabase();
