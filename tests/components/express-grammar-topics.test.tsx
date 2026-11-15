// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ExpressPage } from "@/components/express/ExpressPage";
import { db } from "@/lib/storage/db.client";
import { clearSourceCache } from "@/lib/storage/source-cache";
import type { ExpressOverview, GrammarIndexResponse, LearningEntry } from "@/lib/express/types";

const navState = vi.hoisted(() => ({
  pathname: "/express",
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

const overview: ExpressOverview = {
  books: [
    {
      id: "dc2-ec1",
      title: "Book 1",
      chapters: [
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
    { id: "phrase", title: "Phrase grammar", count: 1 },
    { id: "sentence", title: "Sentence grammar", count: 1 },
  ],
  courses: [
    {
      id: "hsk-1-curated",
      level: 1,
      title: "HSK 1",
      status: "published",
      bookIds: ["dc2-ec1"],
      alignment: "unverified",
      coverage: "Core HSK 1 topics",
      topicCount: 2,
      entryCount: 2,
    },
    {
      id: "hsk-2-curated",
      level: 2,
      title: "HSK 2",
      status: "upcoming",
      bookIds: [],
      alignment: "unverified",
      coverage: "Upcoming",
      topicCount: 0,
      entryCount: 0,
    },
  ],
  coverage: { words: 2, grammar: 3, unclassified: 0 },
};

const grammarIndex: GrammarIndexResponse = {
  bookId: "dc2-ec1",
  unclassified: 0,
  groups: [
    {
      id: "word",
      title: "Word grammar",
      points: [
        {
          pointId: "dc2-ec1-l01-g01",
          bookId: "dc2-ec1",
          lessonId: "dc2-ec1-l01",
          lessonNumber: 1,
          sectionId: "dc2-ec1-l01-s03",
          category: "word",
          pattern: "您好！",
          gloss: "Polite hello",
          glossProvenance: "source",
          rationale: "Word-level polite greeting.",
          sourceHref: "/lessons/1?view=source#dc2-ec1-l01-s03",
        },
      ],
    },
    {
      id: "phrase",
      title: "Phrase grammar",
      points: [
        {
          pointId: "dc2-ec1-l06-g01",
          bookId: "dc2-ec1",
          lessonId: "dc2-ec1-l06",
          lessonNumber: 6,
          sectionId: "dc2-ec1-l06-s03",
          category: "phrase",
          pattern: "多少钱",
          gloss: "How much money",
          glossProvenance: "source",
          rationale: "Question phrase.",
          sourceHref: "/lessons/6?view=source#dc2-ec1-l06-s03",
        },
      ],
    },
    {
      id: "sentence",
      title: "Sentence grammar",
      points: [
        {
          pointId: "dc2-ec1-l04-g01",
          bookId: "dc2-ec1",
          lessonId: "dc2-ec1-l04",
          lessonNumber: 4,
          sectionId: "dc2-ec1-l04-s03",
          category: "sentence",
          pattern: "S+V+O",
          gloss: "Subject + Verb + Object",
          glossProvenance: "source",
          rationale: "Basic word order.",
          sourceHref: "/lessons/4?view=source#dc2-ec1-l04-s03",
        },
      ],
    },
  ],
};

const grammarDetailEntry: LearningEntry = {
  locator: {
    bookId: "dc2-ec1",
    lessonId: "dc2-ec1-l04",
    lessonNumber: 4,
    sectionId: "dc2-ec1-l04-s03",
    sectionOrder: 3,
    itemId: "dc2-ec1-l04-g01",
    kind: "grammar",
    order: 1,
  },
  record: {
    id: "dc2-ec1-l04-g01",
    topic_zh: "我学习汉语",
    topic_en: "S+V+O word order",
    explanation_zh: "主语+动词+宾语。",
    explanation_en: "Chinese basic word order places the subject before the verb and object.",
    examples: [
      { id: "ex1", hanzi: "我学习汉语。", pinyin: "Wǒ xuéxí Hànyǔ.", translation: "I study Chinese." },
    ],
  },
  group: "Grammar",
  source: { source_id: "dc2-ec1" },
  verification: { status: "reviewed" },
  sourceHref: "/lessons/4?view=source#dc2-ec1-l04-s03",
  english: { text: "Chinese basic word order places the subject before the verb and object.", provenance: "source" },
  aids: {},
};

const topicMeta = {
  id: "essentials",
  courseId: "hsk-1-curated",
  order: 1,
  title: "40 Essential Sentences",
  description: "Everyday phrases",
  featured: true,
  entryCount: 2,
};

const topicMeta2 = {
  id: "food-and-drink",
  courseId: "hsk-1-curated",
  order: 2,
  title: "Food & Drink",
  description: "Ordering meals",
  featured: false,
  entryCount: 1,
};

const topicEntries: LearningEntry[] = [
  {
    locator: {
      bookId: "dc2-ec1",
      lessonId: "dc2-ec1-l04",
      lessonNumber: 4,
      sectionId: "dc2-ec1-l04-s02",
      sectionOrder: 2,
      itemId: "dc2-ec1-l04-d01",
      kind: "sentence",
      order: 1,
    },
    record: { id: "dc2-ec1-l04-d01", hanzi: "你学习汉语吗？", pinyin: "Nǐ xuéxí Hànyǔ ma?" },
    group: "Dialogue",
    source: { source_id: "dc2-ec1" },
    verification: { status: "reviewed" },
    sourceHref: "/lessons/4?view=source#dc2-ec1-l04-s02",
    english: { text: "Do you study Chinese?", provenance: "learning_aid" },
    aids: {},
  },
  {
    locator: {
      bookId: "dc2-ec1",
      lessonId: "dc2-ec1-l04",
      lessonNumber: 4,
      sectionId: "dc2-ec1-l04-s02",
      sectionOrder: 2,
      itemId: "dc2-ec1-l04-d02",
      kind: "sentence",
      order: 2,
    },
    record: { id: "dc2-ec1-l04-d02", hanzi: "我学习汉语。", pinyin: "Wǒ xuéxí Hànyǔ." },
    group: "Dialogue",
    source: { source_id: "dc2-ec1" },
    verification: { status: "reviewed" },
    sourceHref: "/lessons/4?view=source#dc2-ec1-l04-s02",
    english: { text: "I study Chinese.", provenance: "learning_aid" },
    aids: {},
  },
];

function mockFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/corpus/express/grammar-index")) {
        return new Response(JSON.stringify(envelope(grammarIndex)), {
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/corpus/express/grammar/sentence/dc2-ec1-l04-g01")) {
        return new Response(JSON.stringify(envelope(grammarDetailEntry)), {
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/corpus/express/topics/hsk-1-curated/essentials")) {
        return new Response(
          JSON.stringify(envelope({ topic: topicMeta, entries: topicEntries, next_cursor: null, available: 2 })),
          { headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/api/corpus/express/topics/hsk-1-curated")) {
        return new Response(
          JSON.stringify(
            envelope({
              course: overview.courses[0],
              // Return order 2 before order 1 to assert numeric sorting
              topics: [topicMeta2, topicMeta],
            }),
          ),
          { headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify(envelope(overview)), {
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
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    media: "",
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  if (!("getBBox" in SVGElement.prototype)) {
    Object.defineProperty(SVGElement.prototype, "getBBox", {
      configurable: true,
      value: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    });
  }
  navState.pathname = "/express";
  navState.search = "";
  await clearSourceCache();
  await db.studyMarks.clear();
  await db.collectionPractice.clear();
  await db.studyDestinations.clear();
  await db.preferences.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Express Learn hub, grammar index/detail, and HSK topics", () => {
  it("renders the 4 doors including By lesson and the daily fun fact on /express", async () => {
    mockFetch();
    render(<ExpressPage path={[]} />);

    expect((await screen.findByRole("link", { name: /^By lesson/ })).getAttribute("href")).toBe("/express/lessons");
    expect(screen.getByRole("link", { name: /^Word list/ }).getAttribute("href")).toBe("/express/words");
    expect(screen.getByRole("link", { name: /^Grammar/ }).getAttribute("href")).toBe("/express/grammar");
    expect(screen.getByRole("link", { name: /^Specialized HSK topics/ })).toBeTruthy();

    // The fun fact arrives as a floating note about a second after the page settles.
    const note = await screen.findByRole("complementary", { name: "Fun fact of the day" }, { timeout: 3000 });
    expect(note.textContent).toContain("Study tip");
    const toggle = note.querySelector<HTMLElement>("[aria-expanded]")!;
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(note.querySelector(`[id="${toggle.getAttribute("aria-controls")}"]`)).toBeTruthy();
    fireEvent.keyDown(toggle, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Fun fact of the day" })).toBeNull());
    // Dismissed for today on this device.
    await waitFor(async () => expect((await db.preferences.get("funFactSeen"))?.value).toBeTruthy());
  });

  it("renders /express/grammar as a grouped pattern index with studied counts and seal", async () => {
    navState.pathname = "/express/grammar";
    await db.studyMarks.put({ id: "dc2-ec1-l01-g01", flagged: false, studied: true, updatedAt: "2026-11-15T00:00:00Z" });
    mockFetch();

    render(<ExpressPage path={["grammar"]} />);

    expect(await screen.findByRole("heading", { name: "Word grammar" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Phrase grammar" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Sentence grammar" })).toBeTruthy();
    expect(await screen.findByText("1 of 1 studied")).toBeTruthy();
    expect(screen.getByText("Polite hello")).toBeTruthy();
  });

  it("renders GrammarDetail worked examples and verifies Build the sentence word bank via ResultBand", async () => {
    navState.pathname = "/express/grammar/sentence/dc2-ec1-l04-g01";
    navState.search = "book=dc2-ec1";
    mockFetch();

    render(<ExpressPage path={["grammar", "sentence", "dc2-ec1-l04-g01"]} />);

    expect(await screen.findByRole("heading", { name: "Source examples" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Build the sentence" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "See in lesson" })[0].getAttribute("href")).toBe(
      "/lessons/4?view=source#dc2-ec1-l04-s03",
    );

    const bank = screen.getByRole("group", { name: "Word bank" });
    for (const word of ["我", "学习", "汉语"]) {
      fireEvent.click(within(bank).getByRole("button", { name: word }));
    }
    fireEvent.click(screen.getByRole("button", { name: "Check sentence" }));
    expect(await screen.findByText("Correct")).toBeTruthy();
  });

  it("renders HSK topics as a numbered stamped route while keeping upcoming levels non-actionable", async () => {
    navState.pathname = "/express/topics";
    mockFetch();

    render(<ExpressPage path={["topics"]} />);
    expect(await screen.findByRole("link", { name: /^HSK 1/ })).toBeTruthy();
    expect(screen.getByText("Upcoming")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /HSK 2/ })).toBeNull();

    cleanup();
    await clearSourceCache();
    await db.collectionPractice.put({
      id: "/express/topics/hsk-1-curated/essentials",
      entryIds: ["dc2-ec1-l04-d01", "dc2-ec1-l04-d02"],
      revision: REVISION,
      expressRevision: REVISION,
      answers: ["recalled", "recalled"],
      revealed: false,
      updatedAt: "2026-11-15T00:00:00Z",
    });
    navState.pathname = "/express/topics/hsk-1-curated";
    render(<ExpressPage path={["topics", "hsk-1-curated"]} />);

    const stop1 = await screen.findByRole("link", { name: /40 Essential Sentences/ });
    const stop2 = screen.getByRole("link", { name: /Food & Drink/ });
    expect(stop1.compareDocumentPosition(stop2) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await within(stop1).findByText("Completed")).toBeTruthy();
  });

  it("opens topic entries on a goal banner, steps one entry at a time, and finishes on a seal recap", async () => {
    navState.pathname = "/express/topics/hsk-1-curated/essentials";
    mockFetch();

    render(<ExpressPage path={["topics", "hsk-1-curated", "essentials"]} />);

    expect(await screen.findByText("2 sentences")).toBeTruthy();
    expect(screen.getByText("你学习汉语吗？")).toBeTruthy();
    expect(screen.getByRole("link", { name: "See in lesson" }).getAttribute("href")).toBe(
      "/lessons/4?view=source#dc2-ec1-l04-s02",
    );

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("我学习汉语。")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(await screen.findByText("Topic complete")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to topics" }).getAttribute("href")).toBe(
      "/express/topics/hsk-1-curated",
    );
  });
});
