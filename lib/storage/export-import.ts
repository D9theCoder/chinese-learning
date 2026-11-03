import { z } from "zod";
import { LearningDatabase, db } from "./db.client";
import { isStudyPath } from "@/lib/navigation/study-destination";
import { isStudyMarkId } from "@/lib/progress/ids";

const canonicalId = z.string().regex(/^dc2-ec1-[a-z0-9-]+$/);
const timestamp = z.iso.datetime();
const character = z.string().refine((value) => /^\p{Script=Han}$/u.test(value));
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

const schemas = {
  lessonProgress: z
    .object({
      lessonId: canonicalId,
      lessonNumber: z.number().int().min(1).max(15),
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
      id: z.enum(["pinyin", "meanings", "fontSize", "outline"]),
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
    cardIds: z.array(z.string()).max(10),
    completedIds: z.array(z.string()).max(10),
    kind: z.enum(["all", "recognition", "writing"]),
    updatedAt: timestamp,
  }).strict().refine((value) => new Set(value.cardIds).size === value.cardIds.length && new Set(value.completedIds).size === value.completedIds.length && value.completedIds.every((id) => value.cardIds.includes(id))),
  // Finished quiz runs only; an unfinished run stays on this device.
  quizResults: z.object({
    id: z.string().min(1).max(100),
    mode: z.enum(["flashcards", "fill", "choice", "listen", "match", "scramble", "tone"]),
    difficulty: z.enum(["easy", "medium", "hard"]).optional(),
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
};
/** Stores restored from a backup. Older backups may carry extra keys. */
const tables = Object.keys(schemas);
const backupSchema = z
  .object({
    schemaVersion: z.literal(1),
    exportedAt: timestamp,
    records: z
      .object({
        lessonProgress: z.array(schemas.lessonProgress),
        exerciseAttempts: z.array(schemas.exerciseAttempts),
        writingAttempts: z.array(schemas.writingAttempts),
        reviewCards: z.array(schemas.reviewCards),
        reviewLogs: z.array(schemas.reviewLogs),
        preferences: z.array(schemas.preferences),
        studyDestinations: z.array(schemas.studyDestinations).optional(),
        collectionPractice: z.array(schemas.collectionPractice).optional(),
        reviewSessions: z.array(schemas.reviewSessions).optional(),
        // Older schemaVersion 1 backups predate shared study marks.
        studyMarks: z.array(schemas.studyMarks).optional(),
        // Backups written before the quiz have no history.
        quizResults: z.array(schemas.quizResults).optional(),
        // Removed with the download system; accepted and ignored so backups
        // written before its removal still restore learner records.
        lessonDownloads: z.array(z.unknown()).optional(),
        assetInventory: z.array(z.unknown()).optional(),
      })
      .strict(),
  })
  .strict();

export async function exportData(database: LearningDatabase = db) {
  const entries = await database.transaction("r", tables, () =>
    Promise.all(
      tables.map(async (name) => [name, await database.table(name).toArray()]),
    ),
  );
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      records: Object.fromEntries(entries),
    },
    null,
    2,
  );
}
const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

export type ParsedBackup = z.infer<typeof backupSchema>;

export function parseBackup(input: string): ParsedBackup {
  if (new TextEncoder().encode(input).length > MAX_BACKUP_BYTES)
    throw new Error("Backup exceeds 50 MB");
  return backupSchema.parse(JSON.parse(input));
}

export type BackupStorePreview = {
  incoming: number;
  unique: number;
  replaced: number;
  added: number;
  duplicates: number;
};

export type BackupPreview = {
  schemaVersion: number;
  exportedAt: string;
  stores: Record<string, BackupStorePreview>;
  restored: number;
  fingerprint: string;
};

function keyOf(entry: unknown): string {
  if (entry && typeof entry === "object") {
    if ("lessonId" in entry && typeof entry.lessonId === "string") return entry.lessonId;
    if ("id" in entry && typeof entry.id === "string") return entry.id;
  }
  return "";
}

/**
 * Reads the current database for overlap inside the caller's transaction.
 * Performs no writes; `previewBackup` wraps it in a read transaction.
 */
async function inspectBackup(
  backup: ParsedBackup,
  database: LearningDatabase,
): Promise<BackupPreview> {
  const available = backup.records as Record<string, unknown[] | undefined>;
  const stores: Record<string, BackupStorePreview> = {};
  // The fingerprint describes the effective replacement set, to detect
  // staleness. It includes the replaced key identities, so two different
  // overlaps with the same counts never produce the same fingerprint.
  const fingerprint: string[] = [];
  let restored = 0;
  for (const name of tables) {
    const incoming = available[name] ?? [];
    const existingKeys = new Set(
      (await database.table(name).toCollection().primaryKeys()).map(String),
    );
    const uniqueKeys = new Set(incoming.map(keyOf));
    const replaced = [...uniqueKeys].filter((key) => existingKeys.has(key));
    const added = uniqueKeys.size - replaced.length;
    stores[name] = {
      incoming: incoming.length,
      unique: uniqueKeys.size,
      replaced: replaced.length,
      added,
      duplicates: incoming.length - uniqueKeys.size,
    };
    fingerprint.push(JSON.stringify([name, replaced.sort(), added]));
    restored += uniqueKeys.size;
  }
  return {
    schemaVersion: backup.schemaVersion,
    exportedAt: backup.exportedAt,
    stores,
    restored,
    fingerprint: fingerprint.join("|"),
  };
}

/** Reads the current database for overlap. Performs no writes. */
export async function previewBackup(
  backup: ParsedBackup,
  database: LearningDatabase = db,
): Promise<BackupPreview> {
  return database.transaction("r", tables, () => inspectBackup(backup, database));
}

export async function importData(
  input: string,
  database: LearningDatabase = db,
  expectedFingerprint?: string,
) {
  const backup = parseBackup(input);
  let restored = 0;
  // Validate everything before opening a single atomic restore transaction.
  await database.transaction("rw", tables, async () => {
    const available = backup.records as Record<string, unknown[] | undefined>;
    // The preview's overlap must still match; otherwise the learner confirms a
    // stale replacement set. Checked inside the write transaction, so any
    // abort leaves the current database untouched.
    if (expectedFingerprint !== undefined) {
      const preview = await inspectBackup(backup, database);
      if (preview.fingerprint !== expectedFingerprint)
        throw new Error("The backup preview is out of date. Review the updated preview and restore again.");
    }
    for (const name of tables) {
      const values = available[name] ?? [];
      if (!values.length) continue;
      await database.table(name).bulkPut(values);
      restored += new Set(values.map(keyOf)).size;
    }
  });
  return restored;
}
