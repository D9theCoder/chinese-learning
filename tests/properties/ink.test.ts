import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createEmptyCard, Rating, type Grade } from "ts-fsrs";
import { scheduler } from "@/lib/review/fsrs";
import { countInk, inkOf, type Ink, type InkStep } from "@/lib/review/ink";
import { ratingPreview } from "@/lib/review/insights";
import type { ReviewCard } from "@/lib/storage/db.client";

const DAY = 86_400_000;
const start = Date.parse("2026-01-01T08:00:00Z");
const grades: Grade[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];

/** A card with a real history: each rating comes some days after the one before. */
const history = fc.array(fc.record({ grade: fc.constantFrom(...grades), wait: fc.integer({ min: 0, max: 60 }) }), { maxLength: 8 });
function cardAfter(ratings: readonly { grade: Grade; wait: number }[]) {
  let now = start;
  let card = createEmptyCard(new Date(now));
  for (const { grade, wait } of ratings) {
    now += wait * DAY;
    card = scheduler.next(card, new Date(now), grade).card;
  }
  return { card: { card, due: card.due.getTime() } as ReviewCard, now };
}

describe("ink on the answers", () => {
  it("pictures on each answer the ink that answer leaves", async () => {
    await fc.assert(fc.property(history, fc.integer({ min: 0, max: 90 }), (ratings, wait) => {
      const { card, now: last } = cardAfter(ratings);
      const now = last + wait * DAY;
      const preview = ratingPreview(card, now);
      for (const grade of grades) {
        const next = scheduler.next(card.card, new Date(now), grade).card;
        expect(preview[grade].ink).toBe(inkOf({ card: next, due: next.due.getTime() }, now).step);
        expect(preview[grade].ink).toBeGreaterThan(0);
      }
      const steps = grades.map((grade) => preview[grade].ink);
      expect(steps).toEqual([...steps].sort());
    }));
  });
});

describe("ink on a page", () => {
  it("counts a page as the sum of its lessons", async () => {
    const letters = fc.constantFrom(..."你好学生中国");
    const ink = fc.record({ step: fc.constantFrom<InkStep>(0, 1, 2, 3), fading: fc.boolean() }).map((value): Ink => ({ ...value, fading: value.step > 0 && value.fading }));
    await fc.assert(fc.property(
      fc.array(fc.string({ unit: letters, maxLength: 6 }), { maxLength: 5 }),
      fc.array(fc.tuple(letters, ink)).map((entries) => new Map(entries)),
      (pages, characters) => {
        const lessons = pages.map((text, index) => ({ id: String(index), characters: text }));
        const counts = countInk(lessons, characters);
        expect([...counts.byLesson.values()].reduce((sum, count) => sum + count, 0)).toBe(counts.inked);
        expect(counts.inked + counts.trace).toBe(pages.join("").length);
        expect(counts.fading).toBeLessThanOrEqual(counts.inked);
      },
    ));
  });
});
