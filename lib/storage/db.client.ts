"use client";

import Dexie, { type EntityTable } from "dexie";
import type { Card, ReviewLog } from "ts-fsrs";

export type LessonProgress = {
  lessonId: string;
  lessonNumber: number;
  lastSectionId: string;
  completedSectionIds: string[];
  updatedAt: string;
};
export type ExerciseAttempt = {
  id: string;
  exerciseId: string;
  answer: string;
  createdAt: string;
  completed: boolean;
  grading: "ungraded";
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
};
export type ReviewHistory = {
  id: string;
  cardId: string;
  rating: number;
  reviewedAt: string;
  log: ReviewLog;
  algorithmVersion: string;
};
export type Preference = { id: string; value: string | boolean | number };
export type StudyMark = {
  id: string;
  studied: boolean;
  flagged: boolean;
  updatedAt: string;
};

export class LearningDatabase extends Dexie {
  lessonProgress!: EntityTable<LessonProgress, "lessonId">;
  exerciseAttempts!: EntityTable<ExerciseAttempt, "id">;
  writingAttempts!: EntityTable<WritingAttempt, "id">;
  reviewCards!: EntityTable<ReviewCard, "id">;
  reviewLogs!: EntityTable<ReviewHistory, "id">;
  preferences!: EntityTable<Preference, "id">;
  studyMarks!: EntityTable<StudyMark, "id">;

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
  }
}

// Dexie opens lazily. This client module is never imported by corpus access.
export const db = new LearningDatabase();
