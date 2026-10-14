import { z } from "zod";
import { validateLesson } from "@/lib/corpus/validation.generated";
import { LearningDatabase, db } from "./db.client";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import { payloadHash } from "@/lib/offline/download-manager";

const canonicalId = z.string().regex(/^dc2-ec1-[a-z0-9-]+$/);
const timestamp = z.iso.datetime();
const character = z.string().refine((value) => /^\p{Script=Han}$/u.test(value));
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
export const assetSchema = z
  .object({
    strokes: z.array(z.string().min(1)).min(1),
    medians: z
      .array(z.array(z.array(z.number().finite()).length(2)).min(2))
      .min(1),
    radStrokes: z.array(z.number().int().nonnegative()).optional(),
  })
  .strict()
  .refine(
    (value) => value.strokes.length === value.medians.length,
    "Stroke counts do not match",
  );

const downloadSchema = z
  .object({
    key: z.string(),
    lessonId: canonicalId,
    payload: z.custom<LessonCorpus>(validateLesson),
    corpusRevision: z.string().regex(/^[a-f0-9]{64}$/),
    downloadedAt: timestamp,
    strokeDataRevision: z.string().nullable(),
    availableCharacters: z.array(character),
    missingCharacters: z.array(character),
    contentHash: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.lessonId === value.payload.id &&
      value.key === `${value.payload.book_id}:${value.payload.lesson_number}`,
    "Download identity does not match its payload",
  );

const schemas = {
  lessonDownloads: downloadSchema,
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
      completed: z.boolean(),
      grading: z.literal("ungraded"),
    })
    .strict(),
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
  reviewCards: z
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
    })
    .strict(),
  reviewLogs: z
    .object({
      id: z.uuid(),
      cardId: z.string(),
      rating: z.number().int().min(1).max(4),
      reviewedAt: timestamp,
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
  assetInventory: z
    .object({
      key: z.string(),
      character,
      revision: z.string(),
      data: assetSchema,
    })
    .strict(),
};
export const backupSchema = z
  .object({
    schemaVersion: z.literal(1),
    exportedAt: timestamp,
    records: z
      .object({
        lessonDownloads: z.array(schemas.lessonDownloads),
        lessonProgress: z.array(schemas.lessonProgress),
        exerciseAttempts: z.array(schemas.exerciseAttempts),
        writingAttempts: z.array(schemas.writingAttempts),
        reviewCards: z.array(schemas.reviewCards),
        reviewLogs: z.array(schemas.reviewLogs),
        preferences: z.array(schemas.preferences),
        assetInventory: z.array(schemas.assetInventory),
      })
      .strict(),
  })
  .strict();

export async function exportData(database: LearningDatabase = db) {
  const tables = Object.keys(schemas);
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
export async function importData(
  input: string,
  database: LearningDatabase = db,
) {
  if (new TextEncoder().encode(input).length > 50 * 1024 * 1024)
    throw new Error("Backup exceeds 50 MB");
  const backup = backupSchema.parse(JSON.parse(input));
  for (const download of backup.records.lessonDownloads)
    if (
      download.contentHash &&
      (await payloadHash(download.payload)) !== download.contentHash
    )
      throw new Error(
        "Downloaded lesson content hash does not match the backup",
      );
  // Validate everything before opening a single atomic restore transaction.
  await database.transaction("rw", Object.keys(schemas), async () => {
    for (const [name, records] of Object.entries(backup.records))
      await database.table(name).bulkPut(records);
  });
  return Object.values(backup.records).reduce(
    (total, records) => total + records.length,
    0,
  );
}
