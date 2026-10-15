import { describe, expect, it } from "vitest";
import { exploreWindow } from "@/lib/learning/explore";

const lessons = Array.from({ length: 15 }, (_, index) => ({ id: `l${index + 1}` }));

describe("Home explore window", () => {
  it("shows the next three lessons after the current one", () => {
    expect(exploreWindow(lessons, 0).map((lesson) => lesson.id)).toEqual(["l2", "l3", "l4"]);
    expect(exploreWindow(lessons, 7).map((lesson) => lesson.id)).toEqual(["l9", "l10", "l11"]);
  });

  it("fills the remaining slots with the nearest preceding lessons near the end", () => {
    expect(exploreWindow(lessons, 13).map((lesson) => lesson.id)).toEqual(["l12", "l13", "l15"]);
    expect(exploreWindow(lessons, 14).map((lesson) => lesson.id)).toEqual(["l12", "l13", "l14"]);
  });

  it("never repeats the current lesson or invents recommendations with few lessons", () => {
    expect(exploreWindow(lessons.slice(0, 2), 0)).toHaveLength(1);
    expect(exploreWindow(lessons.slice(0, 1), 0)).toEqual([]);
  });

  it("returns an empty window for an out-of-range index instead of guessing", () => {
    expect(exploreWindow(lessons, -1)).toEqual([]);
    expect(exploreWindow(lessons, 15)).toEqual([]);
  });
});
