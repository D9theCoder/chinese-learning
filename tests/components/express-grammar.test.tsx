// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ExpressPage } from "@/components/express/ExpressPage";
import { db } from "@/lib/storage/db.client";
import { clearSourceCache } from "@/lib/storage/source-cache";
import type { ExpressOverview, LearningEntry, WorldGrammarResponse } from "@/lib/express/types";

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
  coverage: { words: 2, grammar: 3, unclassified: 0 },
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

const worldGrammarData: WorldGrammarResponse = {
  bookId: "dc2-ec1",
  planetId: "hsk-1",
  planetTitle: "Lantern Haven",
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
          planetId: "hsk-1",
          regionId: "hsk-1-r01",
          regionOrder: 1,
          regionTitle: "The Hello Gate",
          entry: {
            locator: {
              bookId: "dc2-ec1",
              lessonId: "dc2-ec1-l01",
              lessonNumber: 1,
              sectionId: "dc2-ec1-l01-s03",
              sectionOrder: 3,
              itemId: "dc2-ec1-l01-g01",
              kind: "grammar",
              order: 1,
            },
            record: {
              id: "dc2-ec1-l01-g01",
              topic_zh: "您好！",
              topic_en: "Polite hello",
              examples: [{ id: "g1-ex", hanzi: "您好！", pinyin: "Nín hǎo!", translation: "Hello (polite)!" }],
            },
            group: "Grammar",
            source: { source_id: "dc2-ec1" },
            verification: { status: "reviewed" },
            sourceHref: "/lessons/1?view=source#dc2-ec1-l01-s03",
            english: { text: "Polite hello", provenance: "source" },
            aids: {},
          },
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
          planetId: "hsk-1",
          regionId: "hsk-1-r06",
          regionOrder: 6,
          regionTitle: "Market Square",
          entry: {
            locator: {
              bookId: "dc2-ec1",
              lessonId: "dc2-ec1-l06",
              lessonNumber: 6,
              sectionId: "dc2-ec1-l06-s03",
              sectionOrder: 3,
              itemId: "dc2-ec1-l06-g01",
              kind: "grammar",
              order: 1,
            },
            record: {
              id: "dc2-ec1-l06-g01",
              topic_zh: "多少钱",
              topic_en: "How much money",
              examples: [],
            },
            group: "Grammar",
            source: { source_id: "dc2-ec1" },
            verification: { status: "reviewed" },
            sourceHref: "/lessons/6?view=source#dc2-ec1-l06-s03",
            english: { text: "How much money", provenance: "source" },
            aids: {},
          },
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
          planetId: "hsk-1",
          regionId: "hsk-1-r04",
          regionOrder: 4,
          regionTitle: "Study Hall",
          entry: grammarDetailEntry,
        },
      ],
    },
  ],
};

function mockFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/corpus/express/world-grammar")) {
        return new Response(JSON.stringify(envelope(worldGrammarData)), {
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/corpus/express/grammar/sentence/dc2-ec1-l04-g01")) {
        return new Response(JSON.stringify(envelope(grammarDetailEntry)), {
          headers: { "Content-Type": "application/json" },
        });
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

describe("Express Learn hub and grammar index/detail", () => {
  it("renders the 3 doors and the daily fun fact on /express, with no HSK topics door", async () => {
    mockFetch();
    render(<ExpressPage path={[]} />);

    expect((await screen.findByRole("link", { name: /^By lesson/ })).getAttribute("href")).toBe("/express/lessons");
    expect(screen.getByRole("link", { name: /^Word list/ }).getAttribute("href")).toBe("/express/words");
    expect(screen.getByRole("link", { name: /^Grammar/ }).getAttribute("href")).toBe("/express/grammar");
    expect(screen.queryByRole("link", { name: /HSK topics/ })).toBeNull();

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

  it("renders /express/grammar with category groups, studied counts, region links, and inline try-it check", async () => {
    navState.pathname = "/express/grammar";
    await db.studyMarks.put({ id: "dc2-ec1-l01-g01", flagged: false, studied: true, updatedAt: "2026-11-15T00:00:00Z" });
    mockFetch();

    render(<ExpressPage path={["grammar"]} />);

    expect(await screen.findByRole("heading", { name: "Word grammar" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Phrase grammar" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Sentence grammar" })).toBeTruthy();
    expect(await screen.findByText("1 of 1 studied")).toBeTruthy();
    expect(screen.getByText("Polite hello")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Study Hall" }).getAttribute("href")).toBe("/express/hsk-1/r04");

    const showAnswerBtn = screen.getByRole("button", { name: "Show answer" });
    fireEvent.click(showAnswerBtn);
    expect(screen.getByRole("button", { name: "Hide answer" })).toBeTruthy();

    const bank = screen.getByRole("group", { name: "Word bank for S+V+O" });
    const card = bank.closest("article")!;
    for (const word of ["我", "学习", "汉语"]) {
      fireEvent.click(within(bank).getByRole("button", { name: word }));
    }
    fireEvent.click(within(card).getByRole("button", { name: "Check sentence" }));
    expect(await within(card).findByText("Correct")).toBeTruthy();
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
});
