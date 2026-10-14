import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFile } from "node:fs/promises";
import { db } from "@/lib/storage/db.client";
import {
  downloadLesson,
  lessonCharacters,
  payloadHash,
  offlineStatuses,
  SourceRevisionChanged,
} from "@/lib/offline/download-manager";
import { PracticeSession } from "@/lib/writing/practice-model";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import { enrollVocabulary, enrollWriting, rateCard } from "@/lib/review/fsrs";
import { Rating } from "ts-fsrs";

let lesson: LessonCorpus;
beforeEach(async () => {
  lesson = JSON.parse(await readFile("books/dc2-ec1/lessons/l04.json", "utf8"));
  for (const table of db.tables) await table.clear();
});
afterEach(() => vi.unstubAllGlobals());

async function envelope(revision = "a".repeat(64)) {
  return {
    schema_version: lesson.schema_version,
    corpus_revision: revision,
    content_sha256: await payloadHash(lesson),
    data: lesson,
  };
}
function readyShell() {
  vi.stubGlobal("navigator", { serviceWorker: { controller: {} } });
  vi.stubGlobal("caches", {
    open: async () => ({
      match: async () =>
        new Response("<html></html>", {
          headers: { "Content-Type": "text/html" },
        }),
    }),
  });
}

describe("explicit lesson downloads", () => {
  it("checks shared assets once while keeping revisions and corrupt geometry distinct", async () => {
    readyShell();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(await envelope())));
    const { record } = await downloadLesson(4, { writing: false });
    const characters = lessonCharacters(lesson);
    const valid = { strokes: ["M0 0L1 1"], medians: [[[0, 0], [1, 1]]] };
    await db.assetInventory.bulkPut(characters.map((character, index) => ({
      key: `stroke-v1:${character}`,
      character,
      revision: "stroke-v1",
      data: index === 0 ? { strokes: [], medians: [] } : valid,
    })));
    const first = { ...record, strokeDataRevision: "stroke-v1" };
    const second = { ...record, key: "different-revision", strokeDataRevision: "stroke-v2" };
    const statuses = await offlineStatuses([first, first, second]);
    expect(statuses[0]).toMatchObject({ ready: true, writingReady: false, missing: [characters[0]] });
    expect(statuses[1]).toEqual(statuses[0]);
    expect(statuses[2].missing).toEqual(characters);
    // An incomplete shell must keep text and writing unavailable even with valid geometry.
    vi.stubGlobal("caches", { open: async () => ({ match: async (url: string) => url === "/study" ? new Response() : undefined }) });
    expect((await offlineStatuses([first]))[0].ready).toBe(false);
  });
  it("saves exact text but does not claim offline readiness without a worker", async () => {
    const source = await envelope();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(source)),
    );
    const { record, status } = await downloadLesson(4, { writing: false });
    expect(record.payload).toEqual(lesson);
    expect(record.contentHash).toBe(source.content_sha256);
    expect(status.ready).toBe(false);
    expect(record.availableCharacters).toHaveLength(0);
    expect(record.missingCharacters).toEqual(lessonCharacters(lesson).sort());
  });
  it("records a geometry failure, then retries it without re-fetching saved assets", async () => {
    readyShell();
    const source = await envelope();
    const chars = lessonCharacters(lesson);
    const failed = chars[0];
    let failing = true;
    let geometryRequests = 0;
    // Synthetic geometry is only an application-storage fixture, never textbook content.
    const synthetic = {
      strokes: ["M0 0L1 1"],
      medians: [
        [
          [0, 0],
          [1, 1],
        ],
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path: string) => {
        if (path.startsWith("/api/")) return Response.json(source);
        if (path.endsWith("inventory.json"))
          return Response.json({ revision: "stroke-v1", supported: chars });
        geometryRequests += 1;
        return failing && path.includes(encodeURIComponent(failed))
          ? new Response("", { status: 404 })
          : Response.json(synthetic);
      }),
    );
    const first = await downloadLesson(4, { writing: true });
    expect(first.status.ready).toBe(true);
    expect(first.status.writingReady).toBe(false);
    expect(first.record.missingCharacters).toEqual([failed]);
    failing = false;
    const previousRequests = geometryRequests;
    const repaired = await downloadLesson(4, { writing: true });
    expect(repaired.status.writingReady).toBe(true);
    expect(geometryRequests - previousRequests).toBe(1);
  });
  it("requires replacement confirmation and retains progress when the source revision changes", async () => {
    let source = await envelope();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(source)),
    );
    await downloadLesson(4, { writing: false });
    await db.lessonProgress.put({
      lessonId: lesson.id,
      lessonNumber: 4,
      lastSectionId: lesson.sections[0].id,
      completedSectionIds: [lesson.sections[0].id],
      updatedAt: new Date().toISOString(),
    });
    source = await envelope("b".repeat(64));
    await expect(downloadLesson(4, { writing: false })).rejects.toBeInstanceOf(
      SourceRevisionChanged,
    );
    expect((await db.lessonDownloads.get("dc2-ec1:4"))?.corpusRevision).toBe(
      "a".repeat(64),
    );
    await downloadLesson(4, { writing: false, replace: true });
    expect(
      (await db.lessonProgress.get(lesson.id))?.completedSectionIds,
    ).toEqual([lesson.sections[0].id]);
  });
  it("rejects a mismatched payload hash without marking a download saved", async () => {
    const source = { ...(await envelope()), content_sha256: "0".repeat(64) };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(source)),
    );
    await expect(downloadLesson(4, { writing: false })).rejects.toThrow(
      "revision did not match",
    );
    expect(await db.lessonDownloads.count()).toBe(0);
  });
});

describe("writing metrics and opt-in review", () => {
  it("records actual callbacks and ignores events after a session closes", () => {
    const session = new PracticeSession(
      "习",
      3,
      "stroke-v1",
      "dc2-ec1-l04-s14",
      "quiz",
    );
    session.correct(0, 0);
    session.mistake(2);
    session.hint();
    session.correct(2, 2);
    const attempt = session.finish(true);
    expect(attempt).toMatchObject({
      character: "习",
      totalStrokes: 3,
      totalMistakes: 2,
      hintCount: 1,
      completed: true,
    });
    session.mistake(99);
    expect(session.mistakes).toBe(2);
    expect(session.finish(true)).toBeNull();
  });
  it("keeps interrupted character sessions distinct from later attempts", () => {
    const old = new PracticeSession("汉", 5, "stroke-v1");
    old.correct(0, 1);
    const partial = old.finish(false);
    const next = new PracticeSession("语", 9, "stroke-v1");
    old.correct(3, 99);
    next.correct(0, 0);
    expect(partial?.completed).toBe(false);
    expect(next.mistakes).toBe(0);
    expect(next.id).not.toBe(old.id);
  });
  it("enrolls recognition and writing separately and saves the user rating with an immutable log", async () => {
    const source = {
      id: "dc2-ec1-l04-v003",
      hanzi: "学习",
      pinyin: "xuéxí",
      meaning: "study",
    };
    expect(await enrollVocabulary(source, "a".repeat(64))).toBe(true);
    expect(await enrollVocabulary(source, "a".repeat(64))).toBe(false);
    expect(await enrollWriting("习", "dc2-ec1-l04-s14", "a".repeat(64))).toBe(
      true,
    );
    await rateCard(`vocab:${source.id}:recognition`, Rating.Good);
    expect(await db.reviewCards.count()).toBe(2);
    expect(await db.reviewLogs.count()).toBe(1);
    expect((await db.reviewLogs.toCollection().first())?.rating).toBe(
      Rating.Good,
    );
    expect(
      (await db.reviewCards.where("kind").equals("writing").first())?.card.reps,
    ).toBe(0);
  });
});
