"use client";

import Dexie, { type EntityTable } from "dexie";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import type { Card, ReviewLog } from "ts-fsrs";

export type LessonDownload = {
  key: string;
  lessonId: string;
  payload: LessonCorpus;
  corpusRevision: string;
  downloadedAt: string;
  strokeDataRevision: string | null;
  contentHash?: string;
  availableCharacters: string[];
  missingCharacters: string[];
};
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
export type AssetRecord = {
  key: string;
  character: string;
  revision: string;
  data: { strokes: string[]; medians: number[][][]; radStrokes?: number[] };
};

export class LearningDatabase extends Dexie {
  lessonDownloads!: EntityTable<LessonDownload, "key">;
  lessonProgress!: EntityTable<LessonProgress, "lessonId">;
  exerciseAttempts!: EntityTable<ExerciseAttempt, "id">;
  writingAttempts!: EntityTable<WritingAttempt, "id">;
  reviewCards!: EntityTable<ReviewCard, "id">;
  reviewLogs!: EntityTable<ReviewHistory, "id">;
  preferences!: EntityTable<Preference, "id">;
  assetInventory!: EntityTable<AssetRecord, "key">;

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
  }
}

// Dexie opens lazily. This client module is never imported by corpus access.
export const db = new LearningDatabase();
