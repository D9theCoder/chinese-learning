import * as fc from "fast-check";
import { afterAll, describe, expect, it } from "vitest";
import { dueForecast, formatInterval, reviewStreak } from "@/lib/review/insights";
import { summarizePractice } from "@/lib/writing/practice-stats";
import type { ReviewCard } from "@/lib/storage/db.client";

const zone = process.env.TZ;
afterAll(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

/** Zones whose days are 23, 24 or 25 hours long, one that skips midnight itself, and some that never change. */
const zones = ["UTC", "Asia/Jakarta", "America/New_York", "Europe/London", "America/Santiago", "Australia/Lord_Howe", "Asia/Kathmandu"];
const at = (dayOfYear: number, hour: number) => new Date(2026, 0, 1 + dayOfYear, hour).getTime();
const iso = (time: number) => new Date(time).toISOString();
const card = (due: number, suspended = false) => ({ due, suspended }) as ReviewCard;

describe.each(zones)("calendar days in %s", (name) => {
  it("counts one streak day per calendar day, on every day of the year", () => {
    process.env.TZ = name;
    const wrong: string[] = [];
    for (let today = 0; today < 366; today++) {
      const logs = Array.from({ length: 7 }, (_, back) => ({ reviewedAt: iso(at(today - back, 12)) }));
      const streak = reviewStreak(logs, at(today, 20));
      // Nothing yet today: the run through yesterday still stands.
      const yesterday = reviewStreak(logs.slice(1), at(today, 20));
      if (streak !== 7 || yesterday !== 6) wrong.push(`${iso(at(today, 12))}: ${streak}, ${yesterday}`);
    }
    expect(wrong).toEqual([]);
  });

  it("puts one card due per day in one forecast bar per day", () => {
    process.env.TZ = name;
    const wrong: string[] = [];
    for (let today = 0; today < 366; today++) {
      const cards = Array.from({ length: 7 }, (_, ahead) => card(at(today + ahead, 12)));
      const bars = dueForecast(cards, at(today, 8));
      const dates = new Set(bars.map(({ start }) => new Date(start).getDate()));
      if (bars.some(({ count }) => count !== 1) || dates.size !== 7) wrong.push(`${iso(at(today, 12))}: ${bars.map(({ count }) => count)}`);
    }
    expect(wrong).toEqual([]);
  });

  it("gives the writing streak and the review streak the same calendar", async () => {
    process.env.TZ = name;
    await fc.assert(fc.property(fc.uniqueArray(fc.integer({ min: 0, max: 20 }), { maxLength: 21 }), fc.integer({ min: 25, max: 380 }), fc.integer({ min: 3, max: 23 }), (backs, today, hour) => {
      const times = backs.map((back) => at(today - back, hour));
      const now = at(today, 23);
      const written = summarizePractice(times.map((time) => ({ character: "好", completed: true, completedAt: iso(time), totalStrokes: 6, totalMistakes: 0 })), new Date(now));
      expect(reviewStreak(times.map((time) => ({ reviewedAt: iso(time) })), now)).toBe(written.streak);
    }));
  });
});

describe("forecast and streak", () => {
  it("counts every active card due inside the window exactly once", async () => {
    process.env.TZ = "America/New_York";
    await fc.assert(fc.property(fc.array(fc.record({ day: fc.integer({ min: -30, max: 30 }), hour: fc.integer({ min: 0, max: 23 }), suspended: fc.boolean() }), { maxLength: 40 }), fc.integer({ min: 40, max: 330 }), (rows, today) => {
      const now = at(today, 12);
      const cards = rows.map((row) => card(at(today + row.day, row.hour), row.suspended));
      const end = at(today + 7, 0);
      const total = dueForecast(cards, now).reduce((sum, { count }) => sum + count, 0);
      expect(total).toBe(cards.filter((entry) => !entry.suspended && entry.due < end).length);
    }));
  });

  it("never shows a shorter interval for a longer wait", async () => {
    const minutes: Record<string, number> = { m: 1, h: 60, d: 1440, w: 10080, mo: 43200, y: 525600 };
    const size = (label: string) => {
      const [, count, unit] = /^([\d.]+)(\D+)$/.exec(label)!;
      return Number(count) * minutes[unit];
    };
    await fc.assert(fc.property(fc.integer({ min: 0, max: 4e11 }), fc.integer({ min: 0, max: 4e11 }), (a, b) => {
      expect(size(formatInterval(Math.min(a, b)))).toBeLessThanOrEqual(size(formatInterval(Math.max(a, b))));
    }), { numRuns: 5000 });
  });
});
