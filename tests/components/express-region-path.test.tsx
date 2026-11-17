// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { RegionPath } from "@/components/express/world/RegionPath";
import type { WorldRegionResponse } from "@/lib/express/types";
import { regionNodes } from "@/lib/express/world/planets";
import { db } from "@/lib/storage/db.client";
import { clearSourceCache } from "@/lib/storage/source-cache";

const REVISION = "c".repeat(64);
const envelope = <T,>(data: T) => ({
  corpus_revision: REVISION,
  express_revision: REVISION,
  data,
  coverage: {},
});

const step = { id: "s", kind: "note" as const, origin: "authored" as const, title: "n", text: "t" };
const sixSteps: [typeof step, typeof step, typeof step, typeof step, typeof step, typeof step] = [step, step, step, step, step, step];

const regionPayload: WorldRegionResponse = {
  planet: {
    id: "hsk-1",
    hskLevel: 1,
    title: "Lantern Haven",
    status: "published",
    artId: "planet-hsk-1",
  },
  region: {
    id: "hsk-1-r01",
    planetId: "hsk-1",
    bookId: "dc2-ec1",
    lessonId: "dc2-ec1-l01",
    lessonNumber: 1,
    order: 1,
    title: "The Hello Gate",
    hook: "Every journey starts with one word. Say 你好 to light the gate!",
  },
  status: "authored",
  nodes: regionNodes("hsk-1-r01", 5),
  content: {
    schemaVersion: 1,
    origin: "authored",
    id: "hsk-1-r01",
    planetId: "hsk-1",
    lessonId: "dc2-ec1-l01",
    title: "The Hello Gate",
    hook: "Every journey starts with one word. Say 你好 to light the gate!",
    castIds: ["ge-chan"],
    levels: [
      { index: 1, title: "Say hello", minutes: 4, steps: sixSteps },
      { index: 2, title: "Polite greetings", minutes: 5, steps: sixSteps },
      { index: 3, title: "Reply in kind", minutes: 4, steps: sixSteps },
      { index: 4, title: "Trace the strokes", minutes: 5, steps: sixSteps },
      { index: 5, title: "Gate rehearsal", minutes: 5, steps: sixSteps },
    ],
    pool: [
      { id: "hsk-1-r01-i01", origin: "authored", type: "meaning-choice", levels: [1], wordId: "dc2-ec1-l01-v001", options: ["you", "good", "hello", "bye"], answer: "you" },
    ],
  },
  contentRevision: "rev1",
  cast: [{ id: "ge-chan", name: "Ge-chan", hanzi: "戈酱", pinyin: "Gējiàng", bio: "Warm guide", protagonist: true }],
  words: {},
};

beforeEach(async () => {
  await clearSourceCache();
  await db.worldNodes.clear();
  await db.worldSessions.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(envelope(regionPayload)), { headers: { "Content-Type": "application/json" } })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("RegionPath", () => {
  it("renders ordered L1 L2 L3 A1 L4 L5 BOSS nodes with Ge-chan hook, ArtSlots, and pass mark 75", async () => {
    render(<RegionPath planetId="hsk-1" order={1} />);

    expect(await screen.findByRole("heading", { name: "The Hello Gate" })).toBeTruthy();
    expect(screen.getByText(regionPayload.region.hook!)).toBeTruthy();
    expect(screen.getByText("Scored · Not counted")).toBeTruthy();
    expect(screen.getByText("Pass mark 75")).toBeTruthy();
    expect(screen.getByRole("img", { name: "The Hello Gate boss monster" })).toBeTruthy();

    const routeLinks = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"))
      .filter((href) => href?.startsWith("/express/hsk-1/r01/"));

    expect(routeLinks).toEqual([
      "/express/hsk-1/r01/l1",
      "/express/hsk-1/r01/l2",
      "/express/hsk-1/r01/l3",
      "/express/hsk-1/r01/a1",
      "/express/hsk-1/r01/l4",
      "/express/hsk-1/r01/l5",
      "/express/hsk-1/r01/boss",
    ]);
  });

  it("reflects v9 done levels, assessment best score, cleared boss seal, and active session resume link", async () => {
    await db.worldNodes.bulkPut([
      { id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "level", done: true, attempts: 1, updatedAt: "2026-11-17T08:00:00Z" },
      { id: "hsk-1-r01-a1", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "assessment", bestScore: 83, attempts: 1, updatedAt: "2026-11-17T08:05:00Z" },
      { id: "hsk-1-r01-boss", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "boss", bestScore: 90, attempts: 1, updatedAt: "2026-11-17T08:10:00Z" },
    ]);
    await db.worldSessions.put({
      id: "current",
      nodeId: "hsk-1-r01-a1",
      paper: { kind: "assessment", nodeId: "hsk-1-r01-a1", seed: "s1", contentRevision: "rev1", itemIds: [] },
      responses: {},
      position: 2,
      startedAt: "2026-11-17T08:11:00Z",
      updatedAt: "2026-11-17T08:12:00Z",
    });

    render(<RegionPath planetId="hsk-1" order={1} />);

    expect(await screen.findByText("Region cleared")).toBeTruthy();
    expect(screen.getByText("1/5 levels")).toBeTruthy();
    expect(screen.getByText("Best 83%")).toBeTruthy();
    expect(screen.getByText("Boss cleared · Best 90%")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Resume Assessment 1" }).getAttribute("href")).toBe("/express/hsk-1/r01/a1");
  });
});
