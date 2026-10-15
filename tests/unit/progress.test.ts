import { afterEach, describe, expect, it } from "vitest";
import Dexie from "dexie";
import {
  LearningDatabase,
  type WritingAttempt,
} from "@/lib/storage/db.client";
import { exportData, importData } from "@/lib/storage/export-import";
import {
  deriveWritingProgress,
  getCharacterWritingStatus,
  getWordWritingStatus,
  latestCompletedWritingAttempt,
} from "@/lib/progress/writing";
import { toggleStudyMark } from "@/lib/progress/study-marks";

const databases: LearningDatabase[] = [];
function database() {
  const db = new LearningDatabase(`test-progress-${crypto.randomUUID()}`);
  databases.push(db);
  return db;
}

function attempt(overrides: Partial<WritingAttempt> = {}): WritingAttempt {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    character: "你",
    startedAt: "2026-10-15T00:00:00.000Z",
    completedAt: "2026-10-15T00:01:00.000Z",
    totalMistakes: 0,
    totalStrokes: 7,
    mode: "guided",
    hintCount: 0,
    completed: true,
    ...overrides,
  };
}

afterEach(async () => {
  for (const db of databases.splice(0)) await db.delete();
});

describe("shared writing progress", () => {
  it("uses the latest completed attempt and ignores a later incomplete attempt", () => {
    const earlierPerfect = attempt({
      id: "00000000-0000-4000-8000-000000000001",
      completedAt: "2026-10-15T00:01:00.000Z",
      totalMistakes: 0,
    });
    const laterPracticed = attempt({
      id: "00000000-0000-4000-8000-000000000002",
      completedAt: "2026-10-15T00:02:00.000Z",
      totalMistakes: 1,
    });
    const incomplete = attempt({
      id: "00000000-0000-4000-8000-000000000003",
      completedAt: "2026-10-15T00:03:00.000Z",
      completed: false,
      totalMistakes: 0,
    });
    const attempts = [earlierPerfect, laterPracticed, incomplete];

    expect(latestCompletedWritingAttempt(attempts)).toEqual(laterPracticed);
    expect(getCharacterWritingStatus("你", attempts)).toBe("practiced");
    expect(getCharacterWritingStatus("好", attempts)).toBe("neutral");
  });

  it("breaks equal completion timestamps by attempt ID deterministically", () => {
    const lowerId = attempt({
      id: "00000000-0000-4000-8000-000000000001",
      totalMistakes: 0,
    });
    const higherId = attempt({
      id: "00000000-0000-4000-8000-000000000002",
      totalMistakes: 2,
    });
    expect(latestCompletedWritingAttempt([higherId, lowerId])).toEqual(higherId);
    expect(getCharacterWritingStatus("你", [lowerId, higherId])).toBe("practiced");
  });

  it("aggregates a word only when every Han character is complete", () => {
    const perfect = attempt({ character: "你", totalMistakes: 0 });
    const practiced = attempt({
      id: "00000000-0000-4000-8000-000000000002",
      character: "好",
      totalMistakes: 1,
    });
    const partial = deriveWritingProgress(["你", "好"], [perfect]);
    expect(getWordWritingStatus("你好", partial)).toBe("neutral");

    const allComplete = deriveWritingProgress(["你", "好"], [perfect, practiced]);
    expect(getWordWritingStatus("你好", allComplete)).toBe("practiced");
    expect(
      getWordWritingStatus("你 好", { 你: "perfect", 好: "perfect" }),
    ).toBe("perfect");
    expect(getWordWritingStatus("hello", {})).toBe("neutral");
  });
});

describe("shared study marks", () => {
  it("flips one field transactionally while preserving the other", async () => {
    const db = database();
    const id = "dc2-ec1-l04-v003";

    await toggleStudyMark(id, "studied", db);
    const marked = await toggleStudyMark(id, "flagged", db);
    expect(marked).toMatchObject({ id, studied: true, flagged: true });
    expect(Number.isFinite(Date.parse(marked.updatedAt))).toBe(true);

    const cleared = await toggleStudyMark(id, "studied", db);
    expect(cleared).toMatchObject({ id, studied: false, flagged: true });

    await Promise.all([
      toggleStudyMark(id, "studied", db),
      toggleStudyMark(id, "studied", db),
    ]);
    expect(await db.studyMarks.get(id)).toMatchObject({
      studied: false,
      flagged: true,
    });
  });

  it("adds the study mark table when a v3 database upgrades", async () => {
    const name = `test-progress-v3-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(3).stores({
      lessonProgress: "&lessonId,lessonNumber,updatedAt",
      exerciseAttempts: "&id,exerciseId,createdAt",
      writingAttempts: "&id,character,completedAt",
      reviewCards: "&id,sourceItemId,due,kind",
      reviewLogs: "&id,cardId,reviewedAt",
      preferences: "&id",
    });
    const previousAttempt = attempt();
    await old.table("writingAttempts").put(previousAttempt);
    await old.table("preferences").put({ id: "pinyin", value: false });
    old.close();

    const upgraded = new LearningDatabase(name);
    databases.push(upgraded);
    await upgraded.open();
    expect(upgraded.tables.map((table) => table.name)).toContain("studyMarks");
    expect(await upgraded.preferences.get("pinyin")).toEqual({
      id: "pinyin",
      value: false,
    });
    expect(await upgraded.writingAttempts.get(previousAttempt.id)).toEqual(
      previousAttempt,
    );
    await upgraded.studyMarks.put({
      id: "character:你",
      studied: true,
      flagged: false,
      updatedAt: new Date().toISOString(),
    });
    expect(await upgraded.studyMarks.get("character:你")).toMatchObject({
      studied: true,
      flagged: false,
    });
  });

  it("exports marks and imports old backups without the optional marks table", async () => {
    const original = database();
    const restored = database();
    await original.studyMarks.put({
      id: "dc2-ec1-l04-s03",
      studied: true,
      flagged: true,
      updatedAt: "2026-10-15T00:00:00.000Z",
    });
    const exported = JSON.parse(await exportData(original));
    expect(exported.records.studyMarks).toHaveLength(1);

    const oldBackup = JSON.parse(await exportData(original));
    delete oldBackup.records.studyMarks;
    expect(await importData(JSON.stringify(oldBackup), restored)).toBe(0);
    expect(await restored.studyMarks.count()).toBe(0);

    const roundTripped = database();
    expect(await importData(JSON.stringify(exported), roundTripped)).toBe(1);
    expect(await roundTripped.studyMarks.get("dc2-ec1-l04-s03")).toMatchObject({
      studied: true,
      flagged: true,
    });
  });

  it("rejects malformed study IDs before restoring any table", async () => {
    const target = database();
    const backup = {
      schemaVersion: 1,
      exportedAt: "2026-10-15T00:00:00.000Z",
      records: {
        lessonProgress: [],
        exerciseAttempts: [],
        writingAttempts: [],
        reviewCards: [],
        reviewLogs: [],
        preferences: [{ id: "pinyin", value: false }],
        studyMarks: [
          {
            id: "character:你好",
            studied: true,
            flagged: false,
            updatedAt: "2026-10-15T00:00:00.000Z",
          },
        ],
      },
    };
    await expect(importData(JSON.stringify(backup), target)).rejects.toThrow();
    expect(await target.preferences.count()).toBe(0);
    expect(await target.studyMarks.count()).toBe(0);
  });
});
