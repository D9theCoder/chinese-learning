import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import { createEmptyCard, FSRSVersion } from "ts-fsrs";
import { exportData, importData, previewBackup, parseBackup } from "@/lib/backup/backup";
import { learnerStoreNames } from "@/lib/backup/stores";
import { backupPreferenceIds, celebrationLevels, resolvePreferences, writingGoals } from "@/lib/storage/preferences";
import { LearningDatabase } from "@/lib/storage/db.client";

const databases: LearningDatabase[] = [];
const database = () => {
  const db = new LearningDatabase(`property-${crypto.randomUUID()}`);
  databases.push(db);
  return db;
};
afterEach(async () => {
  for (const db of databases.splice(0)) await db.delete();
});

const deviceOnly = ["funFactSeen", "a-setting-from-a-newer-version"];
const instant = fc.date({ min: new Date("2020-01-01"), max: new Date("2030-01-01"), noInvalidDate: true });
const lessonItem = fc.tuple(fc.integer({ min: 1, max: 15 }), fc.integer({ min: 1, max: 40 }))
  .map(([lesson, item]) => `dc2-ec1-l${String(lesson).padStart(2, "0")}-v${String(item).padStart(3, "0")}`);
const learner = fc.record({
  preferences: fc.uniqueArray(
    fc.record({ id: fc.constantFrom<string>(...backupPreferenceIds, ...deviceOnly), value: fc.oneof(fc.boolean(), fc.string(), fc.integer()) }),
    { selector: (row) => row.id },
  ),
  studyMarks: fc.uniqueArray(
    fc.record({ id: lessonItem, studied: fc.boolean(), flagged: fc.boolean(), updatedAt: instant.map((date) => date.toISOString()) }),
    { selector: (row) => row.id, maxLength: 8 },
  ),
  reviewCards: fc.uniqueArray(
    fc.record({ sourceItemId: lessonItem, front: fc.string({ maxLength: 20 }), at: instant, suspended: fc.boolean() }),
    { selector: (row) => row.sourceItemId, maxLength: 8 },
  ).map((rows) => rows.map(({ sourceItemId, front, at, suspended }) => ({
    id: `vocab:${sourceItemId}:recognition`, sourceItemId, kind: "recognition" as const, front, back: "bǎ", corpusRevision: "a",
    card: createEmptyCard(at), due: at.getTime(), algorithmVersion: FSRSVersion, suspended,
  }))),
});

async function fill(db: LearningDatabase, rows: typeof learner extends fc.Arbitrary<infer T> ? T : never) {
  await db.preferences.bulkPut(rows.preferences as never);
  await db.studyMarks.bulkPut(rows.studyMarks);
  await db.reviewCards.bulkPut(rows.reviewCards);
}
const snapshot = async (db: LearningDatabase) =>
  Object.fromEntries(await Promise.all(learnerStoreNames.map(async (name) => [name, await db.table(name).toArray()] as const)));
const backedUp = (row: { id: unknown }) => (backupPreferenceIds as readonly string[]).includes(String(row.id));

describe("backup", () => {
  it("can always restore what it exported, whatever this device had stored", async () => {
    await fc.assert(fc.asyncProperty(learner, async (rows) => {
      const [original, restored] = [database(), database()];
      await fill(original, rows);
      const { text } = await exportData(original);
      const count = await importData(text, restored);
      const [before, after] = [await snapshot(original), await snapshot(restored)];
      expect(after).toEqual({ ...before, preferences: before.preferences.filter(backedUp) });
      expect(count).toBe(Object.values(after).reduce((total, list) => total + list.length, 0));
    }), { numRuns: 40 });
  });

  it("restores a file that an earlier version wrote with device-only settings in it", async () => {
    await fc.assert(fc.asyncProperty(fc.subarray(deviceOnly, { minLength: 1 }), async (extra) => {
      const [original, restored] = [database(), database()];
      await original.preferences.put({ id: "pinyin", value: false });
      const backup = JSON.parse((await exportData(original)).text);
      backup.records.preferences.push(...extra.map((id) => ({ id, value: "2026-11-01T00:00:00.000Z" })));
      expect(await importData(JSON.stringify(backup), restored)).toBe(1);
      expect(await restored.preferences.toArray()).toEqual([{ id: "pinyin", value: false }]);
    }), { numRuns: 15 });
  });

  it("previews exactly what the import then does, and importing twice changes nothing", async () => {
    await fc.assert(fc.asyncProperty(learner, learner, async (saved, held) => {
      const [source, target] = [database(), database()];
      await fill(source, saved);
      await fill(target, held);
      const { text } = await exportData(source);
      const before = await snapshot(target);
      const preview = await previewBackup(parseBackup(text), target);
      expect(await snapshot(target)).toEqual(before);
      expect(await importData(text, target, preview.fingerprint)).toBe(preview.restored);
      const once = await snapshot(target);
      for (const name of learnerStoreNames)
        expect([name, once[name].length]).toEqual([name, before[name].length + preview.stores[name].added]);
      await importData(text, target);
      expect(await snapshot(target)).toEqual(once);
    }), { numRuns: 30 });
  });

  it("leaves the database untouched when any row of the file is wrong", async () => {
    await fc.assert(fc.asyncProperty(learner, fc.constantFrom("due", "studied", "store"), async (rows, broken) => {
      const target = database();
      await fill(target, rows);
      const before = await snapshot(target);
      const backup = JSON.parse((await exportData(target)).text);
      if (broken === "due") backup.records.reviewCards.push({ id: "x", due: null });
      if (broken === "studied") backup.records.studyMarks.push({ id: "dc2-ec1-l01-v001", studied: "yes" });
      if (broken === "store") backup.records.unknownStore = [];
      await expect(importData(JSON.stringify(backup), target)).rejects.toThrow();
      expect(await snapshot(target)).toEqual(before);
    }), { numRuns: 20 });
  });
});

describe("preferences", () => {
  it("resolves any stored value to an allowed one", async () => {
    await fc.assert(fc.property(fc.dictionary(fc.constantFrom<string>(...backupPreferenceIds, ...deviceOnly), fc.anything()), (stored) => {
      const values = resolvePreferences((id) => stored[id]);
      expect(writingGoals).toContain(values.writingGoal);
      expect(celebrationLevels).toContain(values.celebrations);
      expect(["regular", "large"]).toContain(values.fontSize);
      expect(["paged", "full"]).toContain(values.readerLayout);
      for (const key of ["pinyin", "meanings", "toneColors", "resumeLessons", "funFact", "autoPlayWord", "soundEffects"] as const)
        expect(values[key]).toBe(typeof stored[key] === "boolean" ? stored[key] : key !== "autoPlayWord");
    }));
  });
});
