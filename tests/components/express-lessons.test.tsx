// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ExpressPage } from "@/components/express/ExpressPage";
import { StepEngine } from "@/components/express/StepEngine";
import { PronunciationProvider } from "@/components/pronunciation/Pronunciation";
import { db } from "@/lib/storage/db.client";
import { clearSourceCache } from "@/lib/storage/source-cache";
import type { ExpressLessonDetail, ExpressLessonsList, ExpressOverview } from "@/lib/express/types";

const navState = vi.hoisted(() => ({
  pathname: "/express/lessons",
  search: "",
  replace: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => navState.pathname,
  useSearchParams: () => new URLSearchParams(navState.search),
  useRouter: () => ({ replace: navState.replace, push: navState.push }),
}));

const REVISION = "a".repeat(64);
const envelope = <T,>(data: T) => ({
  corpus_revision: REVISION,
  express_revision: REVISION,
  data,
  coverage: {},
});

const mockOverview: ExpressOverview = {
  books: [
    {
      id: "dc2-ec1",
      title: "Book 1",
      chapters: [
        {
          bookId: "dc2-ec1",
          lessonNumber: 1,
          lessonId: "dc2-ec1-l01",
          title: { zh: "你好", pinyin: "Nǐ hǎo", en: "Hello" },
          wordCount: 2,
        },
        {
          bookId: "dc2-ec1",
          lessonNumber: 4,
          lessonId: "dc2-ec1-l04",
          title: { zh: "学习汉语", pinyin: "Xuéxí Hànyǔ", en: "Study Chinese" },
          wordCount: 2,
        },
      ],
    },
  ],
  categories: [
    { id: "word", title: "Word grammar", count: 1 },
    { id: "phrase", title: "Phrase grammar", count: 0 },
    { id: "sentence", title: "Sentence grammar", count: 0 },
  ],
  coverage: { words: 4, grammar: 1, unclassified: 0 },
};

const mockLessonsList: ExpressLessonsList = {
  bookId: "dc2-ec1",
  bookTitle: "Developing Chinese Elementary Comprehensive 1",
  lessons: [
    // Deliberately unsorted incoming array to verify numeric sorting in UI
    {
      bookId: "dc2-ec1",
      lessonId: "dc2-ec1-l04",
      lessonNumber: 4,
      title: { zh: "学习汉语", pinyin: "Xuéxí Hànyǔ", en: "Study Chinese" },
      coreSectionIds: ["dc2-ec1-l04-s01", "dc2-ec1-l04-s02"],
      optionalSectionIds: ["dc2-ec1-l04-s04"],
      wordCount: 2,
      exerciseCount: 1,
      grammarCount: 0,
    },
    {
      bookId: "dc2-ec1",
      lessonId: "dc2-ec1-l01",
      lessonNumber: 1,
      title: { zh: "你好", pinyin: "Nǐ hǎo", en: "Hello" },
      coreSectionIds: ["dc2-ec1-l01-s01"],
      optionalSectionIds: [],
      wordCount: 2,
      exerciseCount: 0,
      grammarCount: 0,
    },
  ],
};

const mockLesson4Detail: ExpressLessonDetail = {
  bookId: "dc2-ec1",
  revision: REVISION,
  translations: { "你学习汉语吗？": "Do you study Chinese?" },
  sourceLinks: {
    "dc2-ec1-l04-s01": "/lessons/4?view=source#dc2-ec1-l04-s01",
    "dc2-ec1-l04-s02": "/lessons/4?view=source#dc2-ec1-l04-s02",
    "dc2-ec1-l04-v001": "/lessons/4?view=source#dc2-ec1-l04-s01",
    "dc2-ec1-l04-v002": "/lessons/4?view=source#dc2-ec1-l04-s01",
    "dc2-ec1-l04-d01": "/lessons/4?view=source#dc2-ec1-l04-s02",
    "dc2-ec1-l04-ex02": "/lessons/4?view=source#dc2-ec1-l04-s04",
  },
  lesson: {
    id: "dc2-ec1-l04",
    lesson_number: 4,
    title: { zh: "学习汉语", pinyin: "Xuéxí Hànyǔ", en: "Study Chinese" },
    sections: [
      {
        id: "dc2-ec1-l04-s01",
        order: 1,
        type: "vocabulary",
        title: { zh: "生词", pinyin: "Shēngcí", en: "Vocabulary" },
        content: {
          entries: [
            { id: "dc2-ec1-l04-v001", hanzi: "你好", pinyin: "nǐ hǎo", definitions: { en: "hello" } },
            { id: "dc2-ec1-l04-v002", hanzi: "学习", pinyin: "xuéxí", definitions: { en: "to study" } },
          ],
        },
      },
      {
        id: "dc2-ec1-l04-s02",
        order: 2,
        type: "text",
        title: { zh: "课文", pinyin: "Kèwén", en: "Text" },
        content: {
          dialogues: [
            {
              lines: [
                {
                  id: "dc2-ec1-l04-d01",
                  speaker: "A",
                  hanzi: "你学习汉语吗？",
                  pinyin: "Nǐ xuéxí Hànyǔ ma?",
                },
              ],
            },
          ],
        },
      },
      {
        id: "dc2-ec1-l04-s04",
        order: 4,
        type: "exercise",
        title: { zh: "练习", pinyin: "Liànxí", en: "Exercises" },
        content: {
          exercises: [
            {
              id: "dc2-ec1-l04-ex02",
              exercise_type: "fill_in_the_blank",
              prompt_zh: "填空",
              prompt_en: "Fill in the blank",
              answer_status: "provided",
              scoring: { mode: "exact_items" },
              options: ["吗", "呢"],
              items: [{ id: "ex-i01", number: 1, prompt_zh: "你学习汉语（ ）？", answers: ["吗"] }],
            },
          ],
        },
      },
    ],
  } as unknown as ExpressLessonDetail["lesson"],
  plan: {
    core: [
      {
        excludedCount: 0,
        section: {
          id: "dc2-ec1-l04-s01",
          order: 1,
          type: "vocabulary",
          title: { zh: "生词", pinyin: "Shēngcí", en: "Vocabulary" },
          content: {
            entries: [
              { id: "dc2-ec1-l04-v001", hanzi: "你好", pinyin: "nǐ hǎo", definitions: { en: "hello" } },
              { id: "dc2-ec1-l04-v002", hanzi: "学习", pinyin: "xuéxí", definitions: { en: "to study" } },
            ],
          },
        } as unknown as ExpressLessonDetail["lesson"]["sections"][number],
      },
      {
        excludedCount: 0,
        section: {
          id: "dc2-ec1-l04-s02",
          order: 2,
          type: "text",
          title: { zh: "课文", pinyin: "Kèwén", en: "Text" },
          content: {
            dialogues: [
              {
                lines: [
                  {
                    id: "dc2-ec1-l04-d01",
                    speaker: "A",
                    hanzi: "你学习汉语吗？",
                    pinyin: "Nǐ xuéxí Hànyǔ ma?",
                  },
                ],
              },
            ],
          },
        } as unknown as ExpressLessonDetail["lesson"]["sections"][number],
      },
    ],
    optional: [
      {
        excludedCount: 0,
        note: "Optional practice",
        section: {
          id: "dc2-ec1-l04-s04",
          order: 4,
          type: "exercise",
          title: { zh: "练习", pinyin: "Liànxí", en: "Exercises" },
          content: {
            exercises: [
              {
                id: "dc2-ec1-l04-ex02",
                exercise_type: "fill_in_the_blank",
                prompt_zh: "填空",
                prompt_en: "Fill in the blank",
                answer_status: "provided",
                scoring: { mode: "exact_items" },
                options: ["吗", "呢"],
                items: [{ id: "ex-i01", number: 1, prompt_zh: "你学习汉语（ ）？", answers: ["吗"] }],
              },
            ],
          },
        } as unknown as ExpressLessonDetail["lesson"]["sections"][number],
      },
    ],
    unavailable: [],
    excludedItems: 0,
  },
};

function mockFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/corpus/express/lessons/4")) {
        return new Response(JSON.stringify(envelope(mockLesson4Detail)), {
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/corpus/express/lessons")) {
        return new Response(JSON.stringify(envelope(mockLessonsList)), {
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify(envelope(mockOverview)), {
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
}

beforeEach(async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  navState.pathname = "/express/lessons";
  navState.search = "";
  await clearSourceCache();
  await db.lessonProgress.clear();
  await db.studyMarks.clear();
  await db.studyDestinations.clear();
  await db.exerciseAttempts.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("StepEngine", () => {
  it("renders stamped cells for <= 20 steps, cancels active pronunciation on navigation, and ends with a seal recap", () => {
    const cancel = vi.fn();
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ lang: "zh-CN", localService: true }],
      speak: vi.fn(),
      cancel,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });

    let currentStep = 0;
    let isCompleted = false;
    const steps = [
      { id: "s1", label: "First", sourceHref: "/lessons/4?view=source#s1" },
      { id: "s2", label: "Second", sourceHref: "/lessons/4?view=source#s2" },
    ];

    const { rerender } = render(
      <PronunciationProvider>
        <StepEngine
          steps={steps}
          index={currentStep}
          onIndexChange={(next) => {
            currentStep = next;
          }}
          completed={isCompleted}
          onCompleteChange={(next) => {
            isCompleted = next;
          }}
          getSourceHref={(step) => step.sourceHref}
          renderStep={(step) => <p>{step.label}</p>}
          recap={{ title: "Section complete", summary: "Finished 2 steps." }}
        />
      </PronunciationProvider>,
    );

    const progress = screen.getByRole("progressbar");
    expect(progress.getAttribute("data-slot")).toBe("progress-cells");
    expect(progress.getAttribute("aria-valuetext")).toBe("Step 1 of 2, 0 finished");
    expect(progress.querySelectorAll('[data-slot="seal"]')).toHaveLength(0);
    expect(progress.querySelector('.hanzi-cell')?.getAttribute("data-state")).toBe("visited");
    expect(screen.getByText("First")).toBeTruthy();
    expect(screen.getByRole("link", { name: "See in lesson" }).getAttribute("href")).toBe(
      "/lessons/4?view=source#s1",
    );

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(cancel).toHaveBeenCalled();

    rerender(
      <PronunciationProvider>
        <StepEngine
          steps={steps}
          index={currentStep}
          onIndexChange={(next) => {
            currentStep = next;
          }}
          completed={isCompleted}
          onCompleteChange={(next) => {
            isCompleted = next;
          }}
          cellStates={["finished", "pending"]}
          getSourceHref={(step) => step.sourceHref}
          renderStep={(step) => <p>{step.label}</p>}
          recap={{ title: "Section complete", summary: "Finished 2 steps." }}
        />
      </PronunciationProvider>,
    );

    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe("Step 2 of 2, 1 finished");
    expect(screen.getByRole("progressbar").querySelectorAll('[data-slot="seal"]')).toHaveLength(1);
    expect(screen.getByText("Second")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));

    rerender(
      <PronunciationProvider>
        <StepEngine
          steps={steps}
          index={currentStep}
          onIndexChange={(next) => {
            currentStep = next;
          }}
          completed={isCompleted}
          onCompleteChange={(next) => {
            isCompleted = next;
          }}
          cellStates={["finished", "finished"]}
          getSourceHref={(step) => step.sourceHref}
          renderStep={(step) => <p>{step.label}</p>}
          recap={{ title: "Section complete", summary: "Finished 2 steps." }}
        />
      </PronunciationProvider>,
    );

    expect(screen.getByText("Section complete")).toBeTruthy();
    expect(screen.getByText("Study tip")).toBeTruthy();
  });
});

describe("Express By lesson path", () => {
  it("lists lessons in numeric order and preserves previously studied counts and seal from db.lessonProgress", async () => {
    await db.lessonProgress.put({
      lessonId: "dc2-ec1-l01",
      lessonNumber: 1,
      lastSectionId: "dc2-ec1-l01-s01",
      completedSectionIds: ["dc2-ec1-l01-s01"],
      updatedAt: "2026-11-15T00:00:00Z",
    });
    mockFetch();

    render(<ExpressPage path={["lessons"]} />);

    const lesson1Link = await screen.findByRole("link", { name: /Lesson 1/ });
    const lesson4Link = screen.getByRole("link", { name: /Lesson 4/ });
    expect(lesson1Link.getAttribute("href")).toBe("/express/lessons/1");
    expect(lesson4Link.getAttribute("href")).toBe("/express/lessons/4");
    expect(lesson1Link.compareDocumentPosition(lesson4Link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await within(lesson1Link).findByText(/1 of 1 sections studied/)).toBeTruthy();
    expect(within(lesson4Link).getByText(/1 exercise\b/)).toBeTruthy();
  });

  it("deep-links to ?item=<recordId>, falls back to step 0 when unknown, shows Study tip bubbles, and saves lessonProgress", async () => {
    navState.pathname = "/express/lessons/4";
    navState.search = "item=dc2-ec1-l04-ex02";
    mockFetch();

    render(<ExpressPage path={["lessons", "4"]} />);

    // Deep-linked into the optional exercise section
    expect(await screen.findByText("Question 1 of 1")).toBeTruthy();
    expect(screen.getByRole("link", { name: "See in lesson" }).getAttribute("href")).toBe(
      "/lessons/4?view=source#dc2-ec1-l04-s04",
    );

    // Unknown ?item falls back to step 0 (first word 你好), which triggers a Study tip bubble
    cleanup();
    await clearSourceCache();
    navState.search = "item=nonexistent-record";
    render(<ExpressPage path={["lessons", "4"]} />);

    expect(await screen.findByText("你好")).toBeTruthy();
    const tipTrigger = screen.getByRole("button", { name: /Tone note/ });
    fireEvent.click(tipTrigger);
    await waitFor(() => {
      expect(document.querySelector('[data-slot="bubble-attribution"]')?.textContent).toBe("Study tip");
    });

    // Advance step, finish section, and mark section studied in canonical lessonProgress
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("学习")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    const markButtons = await screen.findAllByRole("button", { name: "Mark section studied" });
    fireEvent.click(markButtons[markButtons.length - 1]);

    await waitFor(async () => {
      const saved = await db.lessonProgress.get("dc2-ec1-l04");
      expect(saved?.completedSectionIds).toContain("dc2-ec1-l04-s01");
    });
  });

  it("deep-links to an optional exercise inside a core section via ?item=<recordId>", async () => {
    const detailWithCoreAndOptionalEx: ExpressLessonDetail = {
      ...mockLesson4Detail,
      plan: {
        ...mockLesson4Detail.plan,
        core: [
          {
            excludedCount: 0,
            section: {
              id: "dc2-ec1-l04-s03",
              order: 3,
              type: "exercise",
              title: { zh: "综合练习", en: "Comprehensive Exercises" },
              content: {
                exercises: [
                  {
                    id: "dc2-ec1-l04-ex01",
                    number: 1,
                    exercise_type: "fill_in_the_blank",
                    prompt_zh: "填空",
                    scoring: { mode: "exact_items" },
                    options: ["吗", "呢"],
                    items: [{ id: "ex01-i01", number: 1, prompt_zh: "你（ ）？", answers: ["呢"] }],
                  },
                ],
              },
            } as unknown as ExpressLessonDetail["lesson"]["sections"][number],
            optionalExercises: [
              {
                id: "dc2-ec1-l04-ex07",
                number: 7,
                exercise_type: "writing",
                prompt_zh: "说一说，写一写",
              },
            ],
          },
        ],
      },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify(envelope(detailWithCoreAndOptionalEx)), {
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    navState.pathname = "/express/lessons/4";
    navState.search = "item=dc2-ec1-l04-ex07";

    render(<ExpressPage path={["lessons", "4"]} />);

    expect(await screen.findByText("说一说，写一写")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Showing optional" }).getAttribute("aria-pressed")).toBe("true");
    expect(await screen.findByRole("button", { name: "Save self-rated practice" })).toBeTruthy();
  });

  it("links Back to the source lesson when opened with ?item in world mode", async () => {
    mockFetch();
    navState.pathname = "/express/lessons/4";
    navState.search = "item=dc2-ec1-l04-ex02";

    render(<ExpressPage path={["lessons", "4"]} expressVersion="world" />);

    const backLink = await screen.findByRole("link", { name: "Lesson 4" });
    expect(backLink.getAttribute("href")).toBe("/lessons/4");
  });
});
