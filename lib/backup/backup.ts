import { z } from "zod";
import { LearningDatabase, db } from "@/lib/storage/db.client";
import { backupPreferenceIds } from "@/lib/storage/preferences";
import { learnerStoreNames, learnerStores, type LearnerStore } from "./stores";
import { MAX_BACKUP_BYTES } from "./limits";

const tables = learnerStoreNames;
type RowsOf<S> = S extends { schema: infer T extends z.ZodType; optional: true }
  ? z.ZodOptional<z.ZodArray<T>>
  : S extends { schema: infer T extends z.ZodType }
    ? z.ZodArray<T>
    : never;
const storeRows = Object.fromEntries(
  Object.entries(learnerStores).map(([name, store]) => {
    const rows = z.array(store.schema);
    return [name, "optional" in store ? rows.optional() : rows];
  }),
) as { [K in LearnerStore]: RowsOf<(typeof learnerStores)[K]> };
const backupSchema = z
  .object({
    schemaVersion: z.literal(1),
    exportedAt: z.iso.datetime(),
    records: z
      .object({
        ...storeRows,
        // Removed with the download system; accepted and ignored so backups
        // written before its removal still restore learner records.
        lessonDownloads: z.array(z.unknown()).optional(),
        assetInventory: z.array(z.unknown()).optional(),
      })
      .strict(),
  })
  .strict();

/** Why a backup could not be read or restored; the reason decides what the learner is told. */
export class BackupError extends Error {
  constructor(readonly reason: "too-large" | "stale-preview") {
    super(reason === "too-large" ? "Backup exceeds 50 MB" : "The backup preview no longer matches this device.");
    this.name = "BackupError";
  }
}

export { MAX_BACKUP_BYTES };

/** Drops settings that belong to one device. Import does it too, because files
 * written before export did would otherwise fail validation as a whole. */
function withoutDeviceSettings(rows: unknown): unknown {
  if (!Array.isArray(rows)) return rows;
  return rows.filter((row) => typeof row?.id !== "string" || (backupPreferenceIds as readonly string[]).includes(row.id));
}

export async function exportData(database: LearningDatabase = db) {
  const entries = await database.transaction("r", tables, () =>
    Promise.all(
      tables.map(async (name) => [name, await database.table(name).toArray()]),
    ),
  );
  const exportedAt = new Date().toISOString();
  const records = Object.fromEntries(entries);
  records.preferences = withoutDeviceSettings(records.preferences);
  const text = JSON.stringify({ schemaVersion: 1, exportedAt, records }, null, 2);
  return { text, exportedAt };
}

export type ParsedBackup = z.infer<typeof backupSchema>;

export function parseBackup(input: string): ParsedBackup {
  if (new TextEncoder().encode(input).length > MAX_BACKUP_BYTES) throw new BackupError("too-large");
  const backup = JSON.parse(input);
  if (backup?.records?.preferences) backup.records.preferences = withoutDeviceSettings(backup.records.preferences);
  return backupSchema.parse(backup);
}

type BackupStorePreview = {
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
      if (preview.fingerprint !== expectedFingerprint) throw new BackupError("stale-preview");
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
