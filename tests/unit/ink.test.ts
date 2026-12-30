import { describe, expect, it } from "vitest";
import { State } from "ts-fsrs";
import { inkByCharacter, inkByWord, inkOf } from "@/lib/review/ink";
import type { ReviewCard } from "@/lib/storage/db.client";

const DAY = 86_400_000;
const now = Date.parse("2026-12-30T08:00:00Z");

function card(front: string, stability: number, dueIn: number, state = State.Review, over: Partial<ReviewCard> = {}): ReviewCard {
  return {
    id: `vocab:${front}:recognition`,
    sourceItemId: front,
    kind: "recognition",
    front,
    back: "",
    corpusRevision: "r",
    algorithmVersion: "v",
    due: now + dueIn * DAY,
    card: { state, stability, reps: state === State.New ? 0 : 3 } as ReviewCard["card"],
    ...over,
  };
}

describe("ink", () => {
  it("follows how long the memory lasts", () => {
    expect(inkOf(card("买", 0, 0, State.New), now)).toEqual({ step: 0, fading: false });
    expect(inkOf(card("买", 3, 2), now).step).toBe(1);
    expect(inkOf(card("买", 12, 2), now).step).toBe(2);
    expect(inkOf(card("买", 21, 2), now).step).toBe(3);
    expect(inkOf(card("买", 40, 0.01, State.Relearning), now).step).toBe(1);
  });

  it("fades one step when the word is due, and never back to untraced", () => {
    expect(inkOf(card("买", 30, -1), now)).toEqual({ step: 2, fading: true });
    expect(inkOf(card("买", 3, -400), now)).toEqual({ step: 1, fading: true });
    expect(inkOf(card("买", 30, -1, State.Review, { suspended: true }), now)).toEqual({ step: 3, fading: false });
  });

  it("counts vocabulary recognition only", () => {
    const cards = [
      card("买", 30, 5, State.Review, { id: "write:买", kind: "writing" }),
      card("吗", 30, 5, State.Review, { id: "grammar:g1:recognition" }),
    ];
    expect(inkByWord(cards, now).size).toBe(0);
  });

  it("gives a character the ink of its best-remembered word", () => {
    const words = inkByWord([card("学生", 3, 5), card("学校", 30, 5), card("学", 12, 5)], now);
    const characters = inkByCharacter(words);
    expect(characters.get("学")?.step).toBe(3);
    expect(characters.get("生")?.step).toBe(1);
  });
});
