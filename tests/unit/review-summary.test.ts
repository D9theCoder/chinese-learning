import { describe, expect, it } from "vitest";
import { createEmptyCard, FSRSVersion } from "ts-fsrs";
import { summarizeReviewCards } from "@/lib/review/summary";
import type { ReviewCard } from "@/lib/storage/db.client";

function card(id: string, due: number, kind: "recognition" | "writing" = "recognition"): ReviewCard {
  return {
    id,
    sourceItemId: "dc2-ec1-l04-v003",
    kind,
    front: "学",
    back: "xué\nstudy",
    corpusRevision: "a".repeat(64),
    card: createEmptyCard(new Date(0)),
    due,
    algorithmVersion: FSRSVersion,
  };
}

describe("review state summary", () => {
  it("reports no enrollment without cards", () => {
    const summary = summarizeReviewCards([], 1_000);
    expect(summary).toEqual({ enrolled: 0, paused: 0, due: [], nextDueAt: null });
  });

  it("keeps future-only cards out of the due set and reports the earliest next review", () => {
    const now = 10_000;
    const summary = summarizeReviewCards(
      [card("a", now + 7_200_000), card("b", now + 60_000)],
      now,
    );
    expect(summary.enrolled).toBe(2);
    expect(summary.due).toEqual([]);
    expect(summary.nextDueAt).toBe(now + 60_000);
  });

  it("separates due cards from future cards in a mixed set", () => {
    const now = 10_000;
    const summary = summarizeReviewCards(
      [card("future", now + 60_000), card("due-b", now), card("due-a", now - 5_000)],
      now,
    );
    expect(summary.due.map((entry) => entry.id)).toEqual(["due-a", "due-b"]);
    expect(summary.nextDueAt).toBe(now + 60_000);
  });

  it("treats a card scheduled exactly at now as due, matching the stored index", () => {
    const summary = summarizeReviewCards([card("boundary", 5_000, "writing")], 5_000);
    expect(summary.due.map((entry) => entry.id)).toEqual(["boundary"]);
  });
});
