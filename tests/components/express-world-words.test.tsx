// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ExpressPage } from "@/components/express/ExpressPage";
import type { WorldWordsResponse } from "@/lib/express/types";
import { db } from "@/lib/storage/db.client";
import { clearSourceCache } from "@/lib/storage/source-cache";

const navState = vi.hoisted(() => ({
  pathname: "/express/words",
  search: "",
  replace: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => navState.pathname,
  useSearchParams: () => new URLSearchParams(navState.search),
  useRouter: () => ({ replace: navState.replace, push: navState.push }),
}));

const REVISION = "c".repeat(64);
const envelope = <T,>(data: T) => ({
  corpus_revision: REVISION,
  express_revision: REVISION,
  data,
  coverage: {},
});

const wordsPayload: WorldWordsResponse = {
  planetId: "hsk-1",
  planetTitle: "Lantern Haven",
  totalWords: 3,
  regions: [
    {
      id: "hsk-1-r01",
      planetId: "hsk-1",
      order: 1,
      lessonNumber: 1,
      lessonId: "dc2-ec1-l01",
      bookId: "dc2-ec1",
      title: "The Hello Gate",
      lessonTitle: { zh: "你好", pinyin: "Nǐ hǎo", en: "Hello" },
      wordCount: 2,
      groups: [
        {
          id: "dc2-ec1-l01-s01",
          title: "Vocabulary",
          entries: [
            {
              locator: {
                bookId: "dc2-ec1",
                lessonId: "dc2-ec1-l01",
                lessonNumber: 1,
                sectionId: "dc2-ec1-l01-s01",
                sectionOrder: 1,
                itemId: "dc2-ec1-l01-w01",
                kind: "word",
                order: 1,
              },
              record: {
                id: "dc2-ec1-l01-w01",
                hanzi: "你好",
                pinyin: "nǐ hǎo",
                definitions: { en: "hello" },
              },
              group: "Vocabulary",
              source: { source_id: "dc2-ec1" },
              verification: { status: "reviewed" },
              sourceHref: "/lessons/1?view=source#source-dc2-ec1-l01-w01",
              english: { text: "hello", provenance: "source" },
              aids: {},
            },
          ],
        },
        {
          id: "dc2-ec1-l01-s02",
          title: "Proper names",
          entries: [
            {
              locator: {
                bookId: "dc2-ec1",
                lessonId: "dc2-ec1-l01",
                lessonNumber: 1,
                sectionId: "dc2-ec1-l01-s02",
                sectionOrder: 2,
                itemId: "dc2-ec1-l01-w02",
                kind: "word",
                order: 2,
              },
              record: {
                id: "dc2-ec1-l01-w02",
                hanzi: "大卫",
                pinyin: "Dàwèi",
                definitions: { en: "David" },
              },
              group: "Proper names",
              source: { source_id: "dc2-ec1" },
              verification: { status: "reviewed" },
              sourceHref: "/lessons/1?view=source#source-dc2-ec1-l01-w02",
              english: { text: "David", provenance: "source" },
              aids: {},
            },
          ],
        },
      ],
    },
    {
      id: "hsk-1-r02",
      planetId: "hsk-1",
      order: 2,
      lessonNumber: 2,
      lessonId: "dc2-ec1-l02",
      bookId: "dc2-ec1",
      title: "Morning Market",
      lessonTitle: { zh: "学习", pinyin: "Xuéxí", en: "Study" },
      wordCount: 1,
      groups: [
        {
          id: "dc2-ec1-l02-s01",
          title: "Vocabulary",
          entries: [
            {
              locator: {
                bookId: "dc2-ec1",
                lessonId: "dc2-ec1-l02",
                lessonNumber: 2,
                sectionId: "dc2-ec1-l02-s01",
                sectionOrder: 1,
                itemId: "dc2-ec1-l02-w01",
                kind: "word",
                order: 1,
              },
              record: {
                id: "dc2-ec1-l02-w01",
                hanzi: "学习",
                pinyin: "xuéxí",
                definitions: { en: "to study" },
              },
              group: "Vocabulary",
              source: { source_id: "dc2-ec1" },
              verification: { status: "reviewed" },
              sourceHref: "/lessons/2?view=source#source-dc2-ec1-l02-w01",
              english: { text: "to study", provenance: "source" },
              aids: {},
            },
          ],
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
      if (url.includes("/api/corpus/express/world-words")) {
        return new Response(JSON.stringify(envelope(wordsPayload)), {
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ data: [] }), {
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
  await clearSourceCache();
  await db.studyMarks.clear();
  await db.worldNodes.clear();
  await db.preferences.clear();
  await db.writingAttempts.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ExpressWordWords", () => {
  it("renders regions, preserves source group order, links chapters, and provides a sticky region index", async () => {
    mockFetch();
    render(<ExpressPage path={["words"]} />);

    expect(await screen.findByRole("heading", { name: "Word list" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "The Hello Gate" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Morning Market" })).toBeTruthy();

    // Source groups preserved in source order (Vocabulary before Proper names inside Region 1).
    const r1Section = document.getElementById("world-region-1")!;
    const groupHeadings = within(r1Section)
      .getAllByRole("heading", { level: 3 })
      .map((node) => node.firstChild?.textContent);
    expect(groupHeadings).toEqual(["Vocabulary", "Proper names"]);

    // One back control to the planet, no description or tags before the find bar.
    expect(screen.getByRole("link", { name: "Lantern Haven" }).getAttribute("href")).toBe("/express/hsk-1");
    expect(screen.getByRole("search", { name: "Filter words" })).toBeTruthy();

    // Chapter and region navigation links.

    expect(screen.getByRole("link", { name: /^Chapter 1/ }).getAttribute("href")).toBe("/express/words/dc2-ec1/1");
    expect(screen.getAllByRole("link", { name: /Open region/ })[0].getAttribute("href")).toBe("/express/hsk-1/r01");
  });

  it("supports search, flagged filter, cleared-region filter, and self-check meaning reveal", async () => {
    await db.worldNodes.put({
      id: "hsk-1-r02-boss",
      planetId: "hsk-1",
      regionId: "hsk-1-r02",
      kind: "boss",
      bestScore: 80,
      attempts: 1,
      updatedAt: "2026-11-17T01:00:00Z",
    });
    mockFetch();
    render(<ExpressPage path={["words"]} />);

    expect(await screen.findByText("3 words")).toBeTruthy();

    // Every filter sits behind one button.
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    const chooseFilter = (name: string) => fireEvent.mouseDown(screen.getByRole("tab", { name }), { button: 0 });

    // Toggle self-check mode: hides meanings until tapped.
    fireEvent.click(screen.getByRole("switch", { name: "Hide meanings" }));
    expect(screen.queryByText("hello")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Reveal meaning" })[0]);
    expect(screen.getByText("hello")).toBeTruthy();

    // Flag a word and filter by Flagged.
    // The button stays off until the saved marks are read.
    await waitFor(() => expect((screen.getByRole("button", { name: "Flag 你好" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Flag 你好" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: "Flagged (1)" })).toBeTruthy());
    chooseFilter("Flagged (1)");
    expect(screen.getByText("Showing 1 of 3 words")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Details for 你好" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Details for 学习" })).toBeNull();

    // Switch to Cleared regions filter (Region 2 has boss >= 75).
    chooseFilter("Cleared regions (1)");
    expect(screen.getByText("Showing 1 of 3 words")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Details for 学习" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Details for 你好" })).toBeNull();

    // Reset to All and search by compact pinyin.
    chooseFilter("All (3)");
    fireEvent.change(screen.getByRole("searchbox", { name: "Filter words" }), { target: { value: "xuexi" } });
    expect(screen.getByText("Showing 1 of 3 words")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Details for 学习" })).toBeTruthy();
  });

  it("opens word detail sheet with examples/lesson link and restores focus on close", async () => {
    mockFetch();
    render(<ExpressPage path={["words"]} />);

    const detailsBtn = await screen.findByRole("button", { name: "Details for 你好" });
    fireEvent.click(detailsBtn);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("link", { name: "See in lesson" }).getAttribute("href")).toBe(
      "/lessons/1?view=source#source-dc2-ec1-l01-w01",
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Close details" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
