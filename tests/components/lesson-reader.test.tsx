// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { LessonReader } from "@/components/lessons/LessonReader";
import { db } from "@/lib/storage/db.client";
import { lessonSourceHref } from "@/lib/corpus/ids";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";

const prefetch = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ prefetch }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const vocabEntries = Array.from({ length: 7 }, (_, index) => ({
  id: `dc2-ec1-l01-v00${index + 1}`,
  hanzi: ["你", "好", "吗", "我", "很", "也", "呢"][index],
  pinyin: ["nǐ", "hǎo", "ma", "wǒ", "hěn", "yě", "ne"][index],
  definitions: { en: ["you", "good", "question", "I", "very", "also", "and you?"][index] },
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
      type: "phonetics",
      order: 1,
      title: { zh: "语音", en: "Listening & Phonetics" },
      source: { source_id: "synthetic-lesson-reader-fixture", pdf_page: 1 },
      verification: { status: "unreviewed", source_origin: "generated" },
      content: {
        audio: { track_indicator: "1-1", available: false, note: "Audio CD track 1-1" },
        exercises: [{ id: "dc2-ec1-l01-pe01", number: 1, prompt_zh: "听读", prompt_en: "Listen and read" }],
      },
    },
    {
      id: "dc2-ec1-l01-s02",
      type: "vocabulary",
      order: 2,
      title: { zh: "生词", en: "Vocabulary" },
      source: { source_id: "synthetic-lesson-reader-fixture", pdf_page: 1 },
      verification: { status: "unreviewed", source_origin: "generated" },
      content: { entries: vocabEntries },
    },
    {
      id: "dc2-ec1-l01-s03",
      type: "exercise",
      order: 3,
      title: { zh: "练习", en: "Exercises" },
      source: { source_id: "synthetic-lesson-reader-fixture", pdf_page: 1 },
      verification: { status: "unreviewed", source_origin: "generated" },
      content: {
        exercises: [
          {
            id: "dc2-ec1-l01-ex01",
            number: 1,
            exercise_type: "fill_in_blank",
            prompt_en: "Complete the dialogue.",
            items: [{ number: 1, prompt_zh: "你好！B: ______!", answers: ["你好"] }],
          },
        ],
      },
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
  await db.exerciseAttempts.clear();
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

function renderReader(options?: { hasNextLesson?: boolean }) {
  return render(
    <LessonReader
      lesson={lesson}
      revision={revision}
      translations={{}}
      hasNextLesson={options?.hasNextLesson}
    />,
  );
}

/** Layout and display switches live behind the reader's View button. */
function openView() {
  fireEvent.click(screen.getByRole("button", { name: "View" }));
}

function mapLinks() {
  return within(screen.getByRole("navigation", { name: "Section quick navigation" })).getAllByRole("link");
}

describe("lesson reader canonical book & layout", () => {
  it("shows Paged (default) and Full page controls without Learning / Original source toggle", () => {
    renderReader();
    expect(screen.getByRole("heading", { level: 1 }).className).toContain("text-(length:--type-lesson-title)");
    openView();
    expect(screen.queryByRole("button", { name: "Learning" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Original source" })).toBeNull();
    expect(screen.getByRole("button", { name: "Paged" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Full page" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("switch", { name: "Pinyin" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("switch", { name: "Meanings" }).getAttribute("aria-checked")).toBe("true");
    expect(document.getElementById("dc2-ec1-l01-s01")?.getAttribute("data-layout")).toBe("paged");
  });

  it("persists layout preference and maps legacy saved view modes", async () => {
    await db.preferences.put({ id: "readerLayout", value: "source" });
    renderReader();
    openView();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Full page" }).getAttribute("aria-pressed")).toBe("true"),
    );
    expect(document.getElementById("dc2-ec1-l01-s03")?.hasAttribute("hidden")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Paged" }));
    await waitFor(async () =>
      expect((await db.preferences.get("readerLayout"))?.value).toBe("paged"),
    );
  });

  it("puts one device-voice button in a listening section's heading and shows nothing without a voice", () => {
    const speak = vi.fn();
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ lang: "zh-CN", localService: true }],
      speak,
      cancel: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal("SpeechSynthesisUtterance", class {
      text: string;
      constructor(value: string) {
        this.text = value;
      }
    });

    const view = renderReader();
    expect(speak).not.toHaveBeenCalled();
    expect(screen.queryByText(/Textbook recording not bundled/)).toBeNull();
    const voiceBtn = screen.getByRole("button", { name: "Play this section (device voice)" });
    expect(voiceBtn.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(voiceBtn);
    expect(speak).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("button", { name: "Play this section (device voice)" }).getAttribute("aria-pressed"),
    ).toBe("true");
    view.unmount();

    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ lang: "en-US", localService: true }],
      speak: vi.fn(),
      cancel: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    renderReader();
    expect(screen.queryByRole("button", { name: "Play this section (device voice)" })).toBeNull();
  });

  it("renders exercises as printed by default and practises inline without redirecting to Express", async () => {
    renderReader();
    fireEvent.click(screen.getByRole("link", { name: /3\. Exercises/ }));
    const section = document.getElementById("dc2-ec1-l01-s03")!;
    expect(within(section).getByText("Complete the dialogue.")).toBeTruthy();
    expect(within(section).queryByRole("textbox")).toBeNull();
    expect(within(section).queryByRole("button", { name: /Check/ })).toBeNull();
    expect(within(section).queryByRole("link", { name: /^Practise this/ })).toBeNull();

    const practiseBtn = within(section).getByRole("button", { name: /^Practise this/ });
    expect(practiseBtn.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(practiseBtn);

    const input = await within(section).findByRole("textbox");
    expect(within(section).getByRole("button", { name: /^Show printed/ }).getAttribute("aria-expanded")).toBe("true");
    fireEvent.change(input, { target: { value: "你好" } });
    fireEvent.click(within(section).getByRole("button", { name: "Check answer" }));
    expect(await within(section).findByText("Correct")).toBeTruthy();

    fireEvent.click(within(section).getByRole("button", { name: /^Show printed/ }));
    expect(within(section).queryByRole("textbox")).toBeNull();
    expect(within(section).getByRole("button", { name: /^Practise this/ })).toBeTruthy();
  });

  it("opens the named exercise in practice mode when ?practice=<id> is in the URL", async () => {
    window.history.replaceState(null, "", "/lessons/1?practice=dc2-ec1-l01-ex01#source-dc2-ec1-l01-ex01");
    renderReader();
    const section = document.getElementById("dc2-ec1-l01-s03")!;
    await waitFor(() => expect(section.hasAttribute("hidden")).toBe(false));
    expect(await within(section).findByRole("textbox")).toBeTruthy();
    expect(within(section).getByRole("button", { name: /^Show printed/ })).toBeTruthy();
  });

  it("offers Next lesson on the last slide when hasNextLesson is true", () => {
    renderReader({ hasNextLesson: true });
    fireEvent.click(screen.getByRole("link", { name: /10\. Not supplied/ }));
    expect(screen.getByRole("link", { name: "Next lesson" }).getAttribute("href")).toBe("/lessons/2");
  });

  it("updates the URL fragment when jumping from the section map in both layouts", async () => {
    window.history.replaceState(null, "", "/lessons/1?view=source");
    renderReader();
    fireEvent.click(screen.getByRole("link", { name: /3\. Exercises/ }));
    expect(window.location.search).toBe("?view=source");
    expect(window.location.hash).toBe("#dc2-ec1-l01-s03");
    expect(document.getElementById("dc2-ec1-l01-s03")?.hasAttribute("hidden")).toBe(false);

    openView();
    fireEvent.click(screen.getByRole("button", { name: "Full page" }));
    fireEvent.click(screen.getByRole("link", { name: /10\. Not supplied/ }));
    expect(window.location.hash).toBe("#dc2-ec1-l01-s10");
    await waitFor(() => expect(scrolled).toContain("dc2-ec1-l01-s10"));
  });

  it("resolves lessonSourceHref fragments onto the right slide in Paged mode", async () => {
    window.history.replaceState(null, "", lessonSourceHref("dc2-ec1-l01-v007"));
    renderReader();
    await waitFor(() => {
      const target = document.getElementById("source-dc2-ec1-l01-v007");
      expect(target?.closest("section")?.hasAttribute("hidden")).toBe(false);
      expect(target?.hasAttribute("data-source-target")).toBe(true);
    });
    await waitFor(() => expect(scrolled).toContain("source-dc2-ec1-l01-v007"));
  });
});

describe("lesson reader layout switch", () => {
  it("returns to Paged on the section last read in Full page", async () => {
    renderReader();
    openView();
    fireEvent.click(screen.getByRole("button", { name: "Full page" }));
    const third = document.getElementById("dc2-ec1-l01-s03")!;
    // Marking a section studied in Full page makes it the section being read.
    fireEvent.click(within(third).getByRole("button", { name: "Mark studied" }));
    await waitFor(() =>
      expect(within(third).getByRole("button", { name: "Mark studied" }).getAttribute("aria-pressed")).toBe("true"),
    );
    if (!screen.queryByRole("button", { name: "Paged" })) openView();
    fireEvent.click(screen.getByRole("button", { name: "Paged" }));
    await waitFor(() => expect(document.getElementById("dc2-ec1-l01-s03")?.hasAttribute("hidden")).toBe(false));
    expect(document.getElementById("dc2-ec1-l01-s01")?.hasAttribute("hidden")).toBe(true);
  });
});

describe("lesson reader progress & resume", () => {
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
    const studyBtn = within(section).getByRole("button", { name: "Mark studied" });
    expect(studyBtn.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(studyBtn);
    await waitFor(() =>
      expect(within(section).getByRole("button", { name: "Mark studied" }).getAttribute("aria-pressed")).toBe("true"),
    );
    expect((await db.lessonProgress.get(lesson.id))?.completedSectionIds).toEqual(["dc2-ec1-l01-s01"]);
    const flagBtn = within(section).getByRole("button", { name: "Flag for later" });
    expect(flagBtn.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(flagBtn);
    await waitFor(async () =>
      expect((await db.studyMarks.get("dc2-ec1-l01-s01"))?.flagged).toBe(true),
    );
    await waitFor(() =>
      expect(within(section).getByRole("button", { name: "Flag for later" }).getAttribute("aria-pressed")).toBe("true"),
    );
    expect(
      (await db.lessonProgress.get(lesson.id))?.completedSectionIds,
    ).toEqual(["dc2-ec1-l01-s01"]);
  });

  it("restores a saved lessonProgress section onto its slide", async () => {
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
      expect(document.getElementById("dc2-ec1-l01-s10")?.hasAttribute("hidden")).toBe(false),
    );
    await waitFor(() => expect(scrolled).toContain("dc2-ec1-l01-s10"));
    expect(mapLinks().some((link) => link.getAttribute("aria-current") === "location")).toBe(true);
  });

  it("restores the navigation hub place through studyDestinations", async () => {
    window.history.replaceState(null, "", "/lessons/1?resumeStudy=1");
    await db.studyDestinations.put({
      id: "lesson",
      href: "/lessons/1#dc2-ec1-l01-s03",
      label: "Lesson 1",
      itemId: "dc2-ec1-l01-s03",
      position: 0,
      updatedAt: "2026-11-03T00:00:00.000Z",
    });
    renderReader();
    await waitFor(() =>
      expect(document.getElementById("dc2-ec1-l01-s03")?.hasAttribute("hidden")).toBe(false),
    );
    const current = mapLinks().find((link) => link.getAttribute("aria-current") === "location");
    expect(current?.getAttribute("href")).toBe("#dc2-ec1-l01-s03");
  });
});
