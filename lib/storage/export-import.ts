import { z } from "zod";
import { LearningDatabase, db } from "./db.client";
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
  studyMarks: z
    .object({
      id: studyMarkId,
      studied: z.boolean(),
      flagged: z.boolean(),
      updatedAt: timestamp,
    })
    .strict(),
};
/** Stores restored from a backup. Older backups may carry extra keys. */
const tables = Object.keys(schemas);
export const backupSchema = z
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
        // Older schemaVersion 1 backups predate shared study marks.
        studyMarks: z.array(schemas.studyMarks).optional(),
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
const RESTORED_STORES = tables;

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

function effectiveKeyCounts(
  incoming: readonly unknown[],
  existingKeys: ReadonlySet<string>,
): BackupStorePreview {
  const keys = incoming.map(keyOf);
  const uniqueKeys = new Set(keys);
  const replaced = [...uniqueKeys].filter((key) => existingKeys.has(key)).length;
  return {
    incoming: incoming.length,
    unique: uniqueKeys.size,
    replaced,
    added: uniqueKeys.size - replaced,
    duplicates: keys.length - uniqueKeys.size,
  };
}

/**
 * Compact description of the effective replacement set, to detect staleness.
 * Includes the replaced key identities, so two different overlaps with the
 * same counts can never produce the same fingerprint.
 */
function overlapFingerprint(
  stores: Record<string, BackupStorePreview>,
  replacedKeys: Record<string, string[]>,
): string {
  const parts: string[] = [];
  for (const name of RESTORED_STORES) {
    const store = stores[name];
    if (store) {
      const keys = [...(replacedKeys[name] ?? [])].sort();
      parts.push(JSON.stringify([name, keys, store.added]));
    }
  }
  return parts.join("|");
}

/**
 * Reads the current database for overlap inside the caller's transaction.
 * Performs no writes; `previewBackup` wraps it in a read transaction.
 */
async function inspectBackup(
  backup: ParsedBackup,
  database: LearningDatabase,
): Promise<BackupPreview> {
  const available = backup.records as Record<string, unknown[] | undefined> | undefined;
  const stores: Record<string, BackupStorePreview> = {};
  const replacedKeys: Record<string, string[]> = {};
  let restored = 0;
  for (const name of RESTORED_STORES) {
    const incoming = available?.[name] ?? [];
    const existingKeys = new Set(
      (await database.table(name).toCollection().primaryKeys()).map(String),
    );
    stores[name] = effectiveKeyCounts(incoming, existingKeys);
    const keys = incoming.map(keyOf);
    replacedKeys[name] = [...new Set(keys.filter((key) => existingKeys.has(key)))];
    restored += stores[name].unique;
  }
  return {
    schemaVersion: backup.schemaVersion,
    exportedAt: backup.exportedAt,
    stores,
    restored,
    fingerprint: overlapFingerprint(stores, replacedKeys),
  };
}

/** Reads the current database for overlap. Performs no writes. */
export async function previewBackup(
  backup: ParsedBackup,
  database: LearningDatabase = db,
): Promise<BackupPreview> {
  return database.transaction("r", RESTORED_STORES, () => inspectBackup(backup, database));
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
