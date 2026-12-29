// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import type { LessonSummary } from "@/lib/corpus/repository";
import { buildLessonLevels } from "@/lib/lessons/hsk-levels";
import type { PlanetConfig } from "@/lib/express/world/types";
import { LessonCatalog } from "@/components/lessons/LessonCatalog";
import { LessonsHero } from "@/components/lessons/LessonsHero";
import { db } from "@/lib/storage/db.client";

function makeLesson(id: string, lessonNumber: number, zh: string, en: string): LessonSummary {
  return {
    id,
    lesson_number: lessonNumber,
    title: { zh, pinyin: "Nǐ hǎo", en },
    source: {
      source_id: "fixture-source",
      pdf_page_start: 1,
      pdf_page_end: 8,
      printed_page_start: 1,
      printed_page_end: 8,
    },
    extraction: { status: "completed" },
    sectionCount: 4,
    vocabularyCount: 12,
    verificationStatuses: ["unreviewed"],
  };
}

const prefetch = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async (original) => ({ ...(await original<typeof import("next/navigation")>()), useRouter: () => ({ prefetch }) }));

const bookLessons = [
  makeLesson("dc2-ec1-l01", 1, "你好", "Hello"),
  makeLesson("dc2-ec1-l02", 2, "你是哪国人", "Which Country Are You from"),
];

beforeEach(async () => {
  await db.lessonProgress.clear();
  await db.studyMarks.clear();
});

afterEach(() => {
  cleanup();
});

describe("buildLessonLevels", () => {
  it("groups the mounted book under HSK 1 and leaves configured later levels locked", () => {
    const levels = buildLessonLevels([
      {
        id: "dc2-ec1",
        title: {
          en: "Developing Chinese (2nd Edition) Elementary Comprehensive Course 1",
          zh: "发展汉语（第二版）初级综合（I）",
        },
        lessons: bookLessons,
      },
    ]);

    expect(levels[0]).toMatchObject({ id: "hsk-1", hskLevel: 1, status: "published" });
    expect(levels[0].status === "published" && levels[0].books[0].lessons.map((l) => l.id)).toEqual([
      "dc2-ec1-l01",
      "dc2-ec1-l02",
    ]);
    expect(levels.slice(1).map((level) => [level.hskLevel, level.status])).toEqual([
      [2, "locked"],
      [3, "locked"],
      [4, "locked"],
      [5, "locked"],
      [6, "locked"],
    ]);
  });

  it("lists the lessons of a textbook whose planet is not published yet", () => {
    const levels = buildLessonLevels([
      { id: "dc2-ec1", title: { en: "Book 1" }, lessons: bookLessons },
      { id: "hsk2-course", title: { en: "Book 2" }, lessons: [makeLesson("hsk2-course-l01", 1, "谢谢", "Thanks")] },
    ]);
    expect(levels.slice(0, 3).map((level) => level.status)).toEqual(["published", "published", "locked"]);
    render(<LessonCatalog levels={levels} />);
    const second = screen.getByRole("region", { name: "HSK 2" });
    expect(within(second).getByRole("link", { name: /Lesson 1.*Thanks/ }).getAttribute("href")).toBe("/lessons/hsk2-course-l01");
  });

  it("publishes a fixture HSK 2 book when configured without code changes", () => {
    const configs: PlanetConfig[] = [
      { id: "hsk-2", hskLevel: 2, title: "Two", status: "published", bookIds: ["fx-2"], artId: "p2" },
      { id: "hsk-1", hskLevel: 1, title: "One", status: "published", bookIds: ["dc2-ec1"], artId: "p1" },
      { id: "hsk-3", hskLevel: 3, title: "Three", status: "locked", bookIds: [], artId: "p3" },
    ];
    const levels = buildLessonLevels(
      [
        { id: "dc2-ec1", title: { en: "Book 1" }, lessons: bookLessons },
        { id: "fx-2", title: { en: "Book 2" }, lessons: [makeLesson("fx-2-l01", 1, "谢谢", "Thanks")] },
      ],
      configs,
    );
    expect(levels.map((l) => [l.hskLevel, l.status])).toEqual([
      [1, "published"],
      [2, "published"],
      [3, "locked"],
    ]);
  });
});

describe("LessonsHero and LessonCatalog with HSK grouping", () => {
  it("groups HSK 1 with progress/resume, renders appendices, and keeps locked HSK 2 non-focusable and non-link", async () => {
    await db.lessonProgress.put({
      lessonId: "dc2-ec1-l01",
      lessonNumber: 1,
      lastSectionId: "dc2-ec1-l01-s01",
      completedSectionIds: ["dc2-ec1-l01-s01"],
      updatedAt: "2026-11-17T08:00:00Z",
    });

    const levels = buildLessonLevels([
      {
        id: "dc2-ec1",
        title: {
          en: "Developing Chinese (2nd Edition) Elementary Comprehensive Course 1",
          zh: "发展汉语（第二版）初级综合（I）",
        },
        lessons: bookLessons,
        appendices: [
          {
            id: "dc2-ec1-app-lp01",
            title: "语言点小结 (一) Summary of Language Points (I)",
            completeness: "partial",
          },
        ],
      },
    ]);

    render(
      <>
        <LessonsHero levels={levels} />
        <LessonCatalog levels={levels} />
      </>,
    );

    expect(screen.getByText(/HSK 1 · Developing Chinese \(2nd Edition\) Elementary Comprehensive Course 1/)).toBeTruthy();
    const resumeLink = await screen.findByRole("link", { name: "Continue HSK 1 · Lesson 1" });
    expect(resumeLink.getAttribute("href")).toBe("/lessons/1?resume=1");

    const hsk1Section = screen.getByRole("region", { name: "HSK 1" });
    expect(within(hsk1Section).getByRole("link", { name: /Lesson 1.*Hello/ }).getAttribute("href")).toBe("/lessons/1");
    expect(await within(hsk1Section).findByText("1 section studied")).toBeTruthy();
    expect(within(hsk1Section).getByRole("heading", { name: "Appendices" })).toBeTruthy();

    expect(screen.queryByRole("link", { name: /HSK 2/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /HSK 2/ })).toBeNull();

    const lockedHsk2 = screen.getByLabelText("HSK 2: locked, coming later");
    expect(lockedHsk2.tagName).toBe("LI");
    expect(lockedHsk2.getAttribute("tabindex")).toBeNull();
    expect(lockedHsk2.tabIndex).toBe(-1);
    expect(within(lockedHsk2).getByText("HSK 2")).toBeTruthy();
    expect(within(lockedHsk2).getByText("Coming later")).toBeTruthy();
    expect(within(lockedHsk2).queryByText("Locked")).toBeNull();
    expect(lockedHsk2.className).not.toContain("rounded-full");

    lockedHsk2.focus();
    expect(document.activeElement).not.toBe(lockedHsk2);
  });

  it("preserves flat lesson rendering when lessons prop is passed without levels", async () => {
    render(<LessonCatalog lessons={bookLessons} />);
    expect(screen.getByRole("link", { name: /Lesson 1.*Hello/ }).getAttribute("href")).toBe("/lessons/1");
    expect(screen.queryByRole("heading", { name: "HSK 1" })).toBeNull();
    expect(screen.queryByLabelText(/locked, coming later/)).toBeNull();
  });
});
