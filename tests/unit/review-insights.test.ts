import { describe, expect, it } from "vitest";
import { createEmptyCard, FSRSVersion, Rating, State } from "ts-fsrs";
import {
  dueForecast,
  formatInterval,
  intervalPreview,
  memoryStages,
  reviewStreak,
  slippingCards,
} from "@/lib/review/insights";
import type { ReviewCard } from "@/lib/storage/db.client";

const day = 24 * 60 * 60 * 1000;
const now = new Date(2026, 10, 3, 12, 0, 0).getTime();

function card(id: string, due: number, patch: Partial<ReviewCard["card"]> = {}, suspended = false): ReviewCard {
  return {
    id,
    sourceItemId: `item-${id}`,
    kind: "recognition",
    front: "学",
    back: "xué\nstudy",
    corpusRevision: "a".repeat(64),
    card: { ...createEmptyCard(new Date(0)), ...patch },
    due,
    algorithmVersion: FSRSVersion,
    suspended,
  };
}

describe("review insights", () => {
  it("counts overdue cards into today and spreads later cards by day", () => {
    const forecast = dueForecast(
      [card("overdue", now - 3 * day), card("today", now + 60_000), card("tomorrow", now + day), card("later", now + 30 * day), card("paused", now, {}, true)],
      now,
    );
    expect(forecast).toHaveLength(7);
    expect(forecast[0].count).toBe(2);
    expect(forecast[1].count).toBe(1);
    expect(forecast.reduce((sum, entry) => sum + entry.count, 0)).toBe(3);
  });

  it("groups active cards by memory stage", () => {
    expect(
      memoryStages([
        card("new", now),
        card("learning", now, { state: State.Learning, reps: 1 }),
        card("young", now, { state: State.Review, reps: 3, stability: 6 }),
        card("mature", now, { state: State.Review, reps: 8, stability: 40 }),
        card("paused", now, { state: State.Review, reps: 8, stability: 40 }, true),
      ]),
    ).toEqual({ new: 1, learning: 1, young: 1, mature: 1 });
  });

  it("counts a streak that ends today or yesterday", () => {
    const at = (offset: number) => ({ reviewedAt: new Date(now - offset * day).toISOString() });
    expect(reviewStreak([at(0), at(1), at(2), at(4)], now)).toBe(3);
    expect(reviewStreak([at(1), at(2)], now)).toBe(2);
    expect(reviewStreak([at(2)], now)).toBe(0);
  });

  it("lists the words with the most lapses first", () => {
    const slipping = slippingCards([
      card("one", now, { lapses: 1, difficulty: 9 }),
      card("three", now, { lapses: 3, difficulty: 4 }),
      card("none", now, { lapses: 0 }),
    ]);
    expect(slipping.map((entry) => entry.id)).toEqual(["three", "one"]);
  });

  it("formats intervals compactly and previews every rating", () => {
    expect(formatInterval(30_000)).toBe("1m");
    expect(formatInterval(3 * 60 * 60 * 1000)).toBe("3h");
    expect(formatInterval(3 * day)).toBe("3d");
    expect(formatInterval(21 * day)).toBe("3w");
    expect(formatInterval(90 * day)).toBe("3mo");
    const preview = intervalPreview(card("new", now), now);
    expect(Object.keys(preview).map(Number).sort()).toEqual([Rating.Again, Rating.Hard, Rating.Good, Rating.Easy]);
    expect(Object.values(preview)).toSatisfy((labels: string[]) => labels.every((label) => /^\d+(m|h|d|w|mo)$/.test(label)));
  });
});
