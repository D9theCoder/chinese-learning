import { describe, expect, it } from "vitest";
import { createEmptyCard } from "ts-fsrs";
import { QUEUE_TARGET, queueAllowance, rankQueue, type QueueSignals, type QueueWord } from "@/lib/review/auto-queue";
import { meaningChoices } from "@/lib/review/choices";
import type { ReviewCard } from "@/lib/storage/db.client";

const word = (id: string, hanzi: string, lessonNumber: number): QueueWord => ({ id, hanzi, lessonNumber, meaning: hanzi });
const signals = (partial: Partial<QueueSignals> = {}): QueueSignals => ({
  missed: {},
  flagged: new Set(),
  mistakeCharacters: new Set(),
  studiedLessons: new Set(),
  ...partial,
});
const card = (id: string, back: string, reps = 0, extra: Partial<ReviewCard> = {}): ReviewCard => ({
  id: `vocab:${id}:recognition`,
  sourceItemId: id,
  kind: "recognition",
  front: id,
  back,
  corpusRevision: "r",
  card: { ...createEmptyCard(new Date(0)), reps },
  due: 0,
  algorithmVersion: "test",
  ...extra,
});

describe("rankQueue", () => {
  const words = [word("a", "你", 1), word("b", "好", 1), word("c", "工作", 5), word("d", "学生", 5), word("e", "老师", 9)];

  it("queues nothing the learner has shown no need for", () => {
    expect(rankQueue(words, signals(), new Set())).toEqual([]);
  });

  it("puts quiz misses ahead of flags, handwriting mistakes and plain exposure", () => {
    const picks = rankQueue(
      words,
      signals({ missed: { c: 1 }, flagged: new Set(["d"]), mistakeCharacters: new Set(["好"]), studiedLessons: new Set([1]) }),
      new Set(),
    );
    expect(picks.map((pick) => [pick.word.id, pick.reason])).toEqual([
      ["b", "mistakes"],
      ["c", "missed"],
      ["d", "flagged"],
      ["a", "studied"],
    ]);
    expect(picks[0].score).toBe(5);
  });

  it("counts at most three misses, skips enrolled words and offers a repeated word once", () => {
    const repeated = [...words, word("f", "工作", 11)];
    const picks = rankQueue(repeated, signals({ missed: { c: 9, f: 1 }, studiedLessons: new Set([1]) }), new Set(["a"]));
    expect(picks.map((pick) => pick.word.id)).toEqual(["c", "b"]);
    expect(picks[0].score).toBe(15);
  });
});

describe("queueAllowance", () => {
  it("tops the never-rated pile up to the target and ignores paused cards", () => {
    const cards = [card("a", "x"), card("b", "x"), card("c", "x", 3), card("d", "x", 0, { suspended: true })];
    expect(queueAllowance(cards)).toBe(QUEUE_TARGET - 2);
    expect(queueAllowance(Array.from({ length: QUEUE_TARGET + 2 }, (_, index) => card(String(index), "x")))).toBe(0);
  });
});

describe("meaningChoices", () => {
  const deck = [card("a", "nǐ\nyou"), card("b", "hǎo\ngood"), card("c", "shū\nbook"), card("d", "rén\nperson"), card("e", "gǒu\ndog")];

  it("offers the answer among four distinct meanings, stable for the same review", () => {
    const first = meaningChoices(deck[0], deck)!;
    expect(first.answer).toBe("you");
    expect(new Set(first.options).size).toBe(4);
    expect(first.options).toContain("you");
    expect(meaningChoices(deck[0], deck)).toEqual(first);
  });

  it("falls back to a plain reveal without three other meanings or without a meaning", () => {
    expect(meaningChoices(deck[0], deck.slice(0, 3))).toBeNull();
    expect(meaningChoices(card("z", "only one line"), deck)).toBeNull();
    expect(meaningChoices({ ...deck[0], kind: "writing" }, deck)).toBeNull();
  });
});
