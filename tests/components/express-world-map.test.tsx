// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { WorldMap } from "@/components/express/world/WorldMap";
import type { PlanetsMapResponse } from "@/lib/express/types";
import { db } from "@/lib/storage/db.client";
import { clearSourceCache } from "@/lib/storage/source-cache";

const navState = vi.hoisted(() => ({
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navState.push }),
}));

const REVISION = "b".repeat(64);
const envelope = <T,>(data: T) => ({
  corpus_revision: REVISION,
  express_revision: REVISION,
  data,
  coverage: {},
});

const payload: PlanetsMapResponse = {
  planets: [
    {
      id: "hsk-1",
      hskLevel: 1,
      title: "Lantern Haven",
      status: "published",
      bookIds: ["dc2-ec1"],
      artId: "planet-hsk-1",
      regions: [
        {
          id: "hsk-1-r01",
          planetId: "hsk-1",
          bookId: "dc2-ec1",
          lessonId: "dc2-ec1-l01",
          lessonNumber: 1,
          order: 1,
        },
        {
          id: "hsk-1-r02",
          planetId: "hsk-1",
          bookId: "dc2-ec1",
          lessonId: "dc2-ec1-l02",
          lessonNumber: 2,
          order: 2,
        },
      ],
    },
    {
      id: "hsk-2",
      hskLevel: 2,
      title: "Bamboo Reach",
      status: "locked",
      bookIds: [],
      artId: "planet-hsk-2",
      regions: [],
    },
  ],
  regionSummaries: {
    "hsk-1-r01": {
      id: "hsk-1-r01",
      planetId: "hsk-1",
      order: 1,
      lessonNumber: 1,
      lessonId: "dc2-ec1-l01",
      bookId: "dc2-ec1",
      title: "The Hello Gate",
      hook: "Say 你好 to light the lanterns.",
      status: "authored",
      levelCount: 5,
      assessmentCount: 1,
      nodes: [],
      wordCount: 10,
      grammarCount: 2,
      lessonTitle: { zh: "你好", pinyin: "Nǐ hǎo", en: "Hello" },
      arrival: null,
    },
    "hsk-1-r02": {
      id: "hsk-1-r02",
      planetId: "hsk-1",
      order: 2,
      lessonNumber: 2,
      lessonId: "dc2-ec1-l02",
      bookId: "dc2-ec1",
      title: "Morning Market",
      hook: "Count tea cups.",
      status: "authored",
      levelCount: 5,
      assessmentCount: 1,
      nodes: [],
      wordCount: 12,
      grammarCount: 3,
      lessonTitle: { zh: "谢谢你", pinyin: "Xièxie nǐ", en: "Thank you" },
      arrival: null,
    },
  },
  coverage: { words: 501, grammar: 54, unclassified: 0 },
};

beforeEach(async () => {
  navState.push.mockReset();
  await clearSourceCache();
  await db.worldNodes.clear();
  await db.worldSessions.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(envelope(payload)), { headers: { "Content-Type": "application/json" } })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("WorldMap", () => {
  it("renders planets, Ge-chan, Word list & Grammar entry cards, and open regions with zero progress", async () => {
    render(<WorldMap planetId="hsk-1" />);

    expect(await screen.findByRole("heading", { name: "Lantern Haven" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /^Word list/ }).getAttribute("href")).toBe("/express/words");
    expect(screen.getByRole("link", { name: /^Grammar/ }).getAttribute("href")).toBe("/express/grammar");
    expect(screen.getByRole("img", { name: "Ge-chan companion" })).toBeTruthy();

    // All regions stay open with zero progress (G2)
    const regionsSection = screen.getByRole("region", { name: "Regions" });
    expect(within(regionsSection).getByRole("link", { name: /The Hello Gate/ }).getAttribute("href")).toBe("/express/hsk-1/r01");
    expect(within(regionsSection).getByRole("link", { name: /Morning Market/ }).getAttribute("href")).toBe("/express/hsk-1/r02");
    expect(screen.getByRole("link", { name: /^Start: Region 1/ }).getAttribute("href")).toBe("/express/hsk-1/r01");
  });

  it("keeps locked planets focusable, announces locked state, and explains without entering", async () => {
    render(<WorldMap planetId="hsk-1" />);

    const lockedBtn = await screen.findByRole("button", { name: "HSK 2: Bamboo Reach, locked, coming later" });
    expect(lockedBtn.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(lockedBtn);

    expect(await screen.findByText("HSK 2: Bamboo Reach is locked")).toBeTruthy();
    expect(navState.push).not.toHaveBeenCalled();
  });

  it("surfaces v9 progress (levels done, assessment best score, boss status, and resumable session)", async () => {
    await db.worldNodes.bulkPut([
      { id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "level", done: true, attempts: 1, updatedAt: "2026-11-17T08:00:00Z" },
      { id: "hsk-1-r01-a1", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "assessment", bestScore: 88, attempts: 1, updatedAt: "2026-11-17T08:05:00Z" },
      { id: "hsk-1-r01-boss", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "boss", bestScore: 80, attempts: 1, updatedAt: "2026-11-17T08:10:00Z" },
      { id: "hsk-1-r02-boss", planetId: "hsk-1", regionId: "hsk-1-r02", kind: "boss", bestScore: 60, attempts: 1, updatedAt: "2026-11-17T08:12:00Z" },
    ]);
    await db.worldSessions.put({
      id: "current",
      nodeId: "hsk-1-r02-a1",
      paper: { kind: "assessment", nodeId: "hsk-1-r02-a1", seed: "s1", contentRevision: "rev", itemIds: [] },
      responses: {},
      position: 1,
      startedAt: "2026-11-17T08:15:00Z",
      updatedAt: "2026-11-17T08:16:00Z",
    });

    render(<WorldMap planetId="hsk-1" />);

    expect(await screen.findByText("1 of 2 cleared")).toBeTruthy();
    expect(screen.getByText("1/5 levels")).toBeTruthy();
    expect(screen.getByText("Best 88%")).toBeTruthy();
    expect(screen.getByText("Boss cleared")).toBeTruthy();
    expect(screen.getByText("Boss not defeated")).toBeTruthy();
    expect(screen.getByRole("link", { name: /^Continue: Region 2, Assessment 1/ }).getAttribute("href")).toBe("/express/hsk-1/r02/a1");
  });
});
