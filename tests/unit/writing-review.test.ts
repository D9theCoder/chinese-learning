import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/storage/db.client";
import { PracticeSession } from "@/lib/writing/practice-model";
import { enrollVocabulary, enrollWriting, rateCard } from "@/lib/review/fsrs";
import { Rating } from "ts-fsrs";

beforeEach(async () => {
  for (const table of db.tables) await table.clear();
});

describe("writing metrics and opt-in review", () => {
  it("makes concurrent enrollment idempotent for both review kinds", async () => {
    const source = { id: "dc2-ec1-l04-v003", hanzi: "学习" };
    expect(await Promise.all([enrollVocabulary(source, "rev"), enrollVocabulary(source, "rev")])).toEqual([true, false]);
    expect(await Promise.all([enrollWriting("习", source.id, "rev"), enrollWriting("习", source.id, "rev")])).toEqual([true, false]);
    expect(await db.reviewCards.count()).toBe(2);
  });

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
