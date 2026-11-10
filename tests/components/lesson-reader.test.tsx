// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { LessonReader } from "@/components/lessons/LessonReader";
import { db } from "@/lib/storage/db.client";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const lesson: LessonCorpus = {
  schema_version: "1.0.0",
  id: "dc2-ec1-l01",
  book_id: "dc2-ec1",
  lesson_number: 1,
  title: { zh: "你好", en: "Hello", pinyin: "Nǐ hǎo" },
  source: {
    source_id: "synthetic-lesson-reader-fixture",
    pdf_page_start: 1,
    pdf_page_end: 1,
    printed_page_start: 1,
    printed_page_end: 1,
  },
  extraction: { status: "completed" },
  sections: [
    {
      id: "dc2-ec1-l01-s01",
      type: "text",
      order: 1,
      title: { zh: "课文", en: "Text" },
      source: { source_id: "synthetic-lesson-reader-fixture", pdf_page: 1 },
      verification: { status: "unreviewed", source_origin: "generated" },
      content: { lines: [{ hanzi: "你好！", pinyin: "Nǐ hǎo!" }] },
    },
    {
      id: "dc2-ec1-l01-s02",
      type: "grammar",
      order: 2,
      title: { zh: "语法", en: "Grammar" },
      source: { source_id: "synthetic-lesson-reader-fixture", pdf_page: 1 },
      verification: { status: "unreviewed", source_origin: "generated" },
      content: { note: "Synthetic grammar fixture; not textbook material." },
    },
    {
      id: "dc2-ec1-l01-s09",
      type: "summary",
      order: 9,
      title: { zh: "小结", en: "Summary" },
      source: { source_id: "synthetic-lesson-reader-fixture", pdf_page: 1 },
      verification: { status: "unreviewed", source_origin: "generated" },
      content: { note: "Synthetic optional summary fixture; not textbook material." },
    },
    {
      id: "dc2-ec1-l01-s10",
      type: "summary",
      order: 10,
      title: { zh: "未收录", en: "Not supplied" },
      source: { source_id: "synthetic-lesson-reader-fixture", pdf_page: 1 },
      verification: { status: "unreviewed", source_origin: "generated" },
      content: {},
    },
  ],
};

const revision = "a".repeat(64);
let scrolled: string[];

beforeEach(async () => {
  window.history.replaceState(null, "", "/lessons/1");
  await db.lessonProgress.clear();
  await db.studyMarks.clear();
  await db.studyDestinations.clear();
  await db.preferences.clear();
  scrolled = [];
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
  vi.stubGlobal("scrollTo", vi.fn());
  HTMLElement.prototype.scrollIntoView = vi.fn(function (this: HTMLElement) {
    scrolled.push(this.id);
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView;
});

function renderReader() {
  return render(<LessonReader lesson={lesson} revision={revision} translations={{}} />);
}

function mapLinks() {
  return within(screen.getByRole("navigation", { name: "Section quick navigation" })).getAllByRole("link");
}

describe("lesson reader progress", () => {
  it("distinguishes loading progress from a lesson without a saved record", async () => {
    renderReader();
    expect(mapLinks()[0].getAttribute("aria-label")).toContain("Loading status");
    await waitFor(() => expect(mapLinks()[0].getAttribute("aria-label")).toContain("Unfinished"));
    expect(mapLinks()[0].getAttribute("aria-label")).not.toContain("Loading status");
  });

  it("marks a section studied and flags it without reloading the lesson", async () => {
    await db.lessonProgress.put({
      lessonId: lesson.id,
      lessonNumber: 1,
      lastSectionId: "dc2-ec1-l01-s01",
      completedSectionIds: [],
      updatedAt: "2026-11-03T00:00:00.000Z",
    });
    renderReader();
    const section = document.getElementById("dc2-ec1-l01-s01")!;
    await waitFor(() =>
      expect(mapLinks()[0].getAttribute("aria-label")).not.toContain("Loading status"),
    );
    fireEvent.click(within(section).getByRole("button", { name: "Mark studied" }));
    await waitFor(() =>
      expect(within(section).getByRole("button", { name: "Studied · undo" })).toBeTruthy(),
    );
    expect((await db.lessonProgress.get(lesson.id))?.completedSectionIds).toEqual(["dc2-ec1-l01-s01"]);
    fireEvent.click(within(section).getByRole("button", { name: "Flag for later" }));
    await waitFor(async () =>
      expect((await db.studyMarks.get("dc2-ec1-l01-s01"))?.flagged).toBe(true),
    );
    expect(
      (await db.lessonProgress.get(lesson.id))?.completedSectionIds,
    ).toEqual(["dc2-ec1-l01-s01"]);
  });
});

describe("lesson reader resume", () => {
  it("restores a saved optional progress section and opens its disclosure", async () => {
    window.history.replaceState(null, "", "/lessons/1?resume=1");
    await db.lessonProgress.put({
      lessonId: lesson.id,
      lessonNumber: 1,
      lastSectionId: "dc2-ec1-l01-s09",
      completedSectionIds: [],
      updatedAt: "2026-11-03T00:00:00.000Z",
    });
    renderReader();
    await waitFor(() =>
      expect(document.querySelector(".reader > .optional-practice")?.hasAttribute("open")).toBe(true),
    );
    await waitFor(() => expect(scrolled).toContain("dc2-ec1-l01-s09"));
    expect(mapLinks().some((link) => link.getAttribute("aria-current") === "location")).toBe(true);
    expect(screen.getByRole("button", { name: "Learning" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("opens Original source when the saved position is outside Learning", async () => {
    window.history.replaceState(null, "", "/lessons/1?resume=1");
    await db.lessonProgress.put({
      lessonId: lesson.id,
      lessonNumber: 1,
      lastSectionId: "dc2-ec1-l01-s10",
      completedSectionIds: [],
      updatedAt: "2026-11-03T00:00:00.000Z",
    });
    renderReader();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Original source" }).getAttribute("aria-pressed")).toBe("true"),
    );
    expect(screen.getByText("Your saved position is outside Learning; Original source is open.")).toBeTruthy();
    await waitFor(() => expect(scrolled).toContain("dc2-ec1-l01-s10"));
  });

  it("restores the navigation hub place through a different store", async () => {
    window.history.replaceState(null, "", "/lessons/1?resumeStudy=1");
    await db.studyDestinations.put({
      id: "lesson",
      href: "/lessons/1?view=learning#dc2-ec1-l01-s09",
      label: "Lesson 1",
      itemId: "dc2-ec1-l01-s09",
      position: 0,
      updatedAt: "2026-11-03T00:00:00.000Z",
    });
    renderReader();
    await waitFor(() =>
      expect(document.querySelector(".reader > .optional-practice")?.hasAttribute("open")).toBe(true),
    );
    const current = mapLinks().find((link) => link.getAttribute("aria-current") === "location");
    expect(current?.getAttribute("href")).toBe("#dc2-ec1-l01-s09");
    expect(screen.getByRole("button", { name: "Learning" }).getAttribute("aria-pressed")).toBe("true");
  });
});
