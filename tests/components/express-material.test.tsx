// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ExpressPage } from "@/components/express/ExpressPage";
import { db } from "@/lib/storage/db.client";
import { clearSourceCache } from "@/lib/storage/source-cache";

const replace = vi.fn();
const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/express/words/dc2-ec1/4",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace, push }),
}));

const revision = "a".repeat(64);
const envelope = <T,>(data: T) => ({
  corpus_revision: revision,
  express_revision: revision,
  data,
  coverage: {},
});

const chapter = {
  bookId: "dc2-ec1",
  lessonNumber: 4,
  lessonId: "dc2-ec1-l04",
  title: { zh: "第四课", pinyin: "dì sì kè", en: "Lesson four" },
  wordCount: 1,
};
const overview = {
  books: [{ id: "dc2-ec1", title: "Book one", chapters: [chapter] }],
  categories: [],
  coverage: { words: 1, grammar: 0, unclassified: 0 },
};
const word = {
  locator: {
    bookId: "dc2-ec1",
    lessonId: "dc2-ec1-l04",
    lessonNumber: 4,
    sectionId: "dc2-ec1-l04-s01",
    sectionOrder: 1,
    itemId: "dc2-ec1-l04-v003",
    kind: "word",
    order: 3,
  },
  record: { id: "dc2-ec1-l04-v003", hanzi: "学习", pinyin: "xuéxí", definitions: { en: "study" } },
  group: "Vocabulary",
  source: { source_id: "dc2-ec1" },
  verification: { status: "reviewed" },
  sourceHref: null,
  english: { text: "study", provenance: "source" },
  aids: {},
};
const words = { entries: [word], next_cursor: "next-page", available: 2 };

function respond(body: unknown, init?: ResponseInit) {
  return async () => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" }, ...init });
}

beforeEach(async () => {
  await db.studyMarks.clear();
  await db.studyDestinations.clear();
  await clearSourceCache();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Express material surface", () => {
  it("renders the chapter heading, filter tools, word rows and paging", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const response = String(input).includes("/words")
          ? respond(envelope(words))()
          : respond(envelope(overview))();
        return response;
      }),
    );
    const { container } = render(<ExpressPage path={["words", "dc2-ec1", "4"]} />);
    expect(await screen.findByRole("heading", { name: "Chapter 4" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "All chapters" }).getAttribute("href")).toBe("/express/words");
    expect(screen.getByText("Find and filter")).toBeTruthy();
    expect(screen.getByText("no filters")).toBeTruthy();
    await waitFor(() => expect(container.querySelectorAll(".express-word-row").length).toBe(1));
    expect(document.getElementById("express-chapter")).toBeTruthy();
    expect(document.getElementById("express-query")).toBeTruthy();
    expect(screen.getByText(/1 of 2 words/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Load more/ })).toBeTruthy();
  });

  it("reports an unavailable source and reloads the collection on retry", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("/words")
          ? respond({ error: "Unavailable" }, { status: 503 })()
          : respond(envelope(overview))(),
      ),
    );
    render(<ExpressPage path={["words", "dc2-ec1", "5"]} />);
    expect(await screen.findByText(/textbook material could not be loaded/)).toBeTruthy();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes("/words") ? respond(envelope(words))() : respond(envelope(overview))(),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(/1 of 2 words/)).toBeTruthy();
  });
});
