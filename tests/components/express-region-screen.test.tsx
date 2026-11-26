// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { RegionScreen } from "@/components/express/world/region/RegionScreen";
import type { WorldRegionResponse } from "@/lib/express/types";
import { regionNodes } from "@/lib/express/world/planets";
import { db } from "@/lib/storage/db.client";
import { clearSourceCache } from "@/lib/storage/source-cache";
import { act } from "@testing-library/react";
import { currentDiorama, markDioramaFailed, setStageStatus } from "@/components/express/world/stage/planet-anchors";

const REVISION = "c".repeat(64);
const envelope = <T,>(data: T) => ({ corpus_revision: REVISION, express_revision: REVISION, data, coverage: {} });

const step = { id: "s", kind: "note" as const, origin: "authored" as const, title: "n", text: "t" };
const sixSteps: [typeof step, typeof step, typeof step, typeof step, typeof step, typeof step] = [step, step, step, step, step, step];
const hook = "Every journey starts with one word. Say 你好 to light the gate!";

const regionPayload: WorldRegionResponse = {
  planet: { id: "hsk-1", hskLevel: 1, title: "Lantern Haven", status: "published", artId: "planet-hsk-1" },
  region: { id: "hsk-1-r01", planetId: "hsk-1", bookId: "dc2-ec1", lessonId: "dc2-ec1-l01", lessonNumber: 1, order: 1, title: "The Hello Gate", hook },
  status: "authored",
  nodes: regionNodes("hsk-1-r01", 5),
  content: {
    schemaVersion: 1,
    origin: "authored",
    id: "hsk-1-r01",
    planetId: "hsk-1",
    lessonId: "dc2-ec1-l01",
    title: "The Hello Gate",
    hook,
    castIds: ["ge-chan"],
    levels: [
      { index: 1, title: "Say hello", minutes: 4, steps: sixSteps },
      { index: 2, title: "Polite greetings", minutes: 5, steps: sixSteps },
      { index: 3, title: "Reply in kind", minutes: 4, steps: sixSteps },
      { index: 4, title: "Trace the strokes", minutes: 5, steps: sixSteps },
      { index: 5, title: "Gate rehearsal", minutes: 5, steps: sixSteps },
    ],
    pool: [{ id: "hsk-1-r01-i01", origin: "authored", type: "meaning-choice", levels: [1], wordId: "dc2-ec1-l01-v001", options: ["you", "good", "hello", "bye"], answer: "you" }],
  },
  contentRevision: "rev1",
  cast: [{ id: "ge-chan", name: "Ge-chan", hanzi: "戈酱", pinyin: "Gējiàng", bio: "Warm guide", protagonist: true }],
  words: {},
};

beforeEach(async () => {
  await clearSourceCache();
  await db.worldNodes.clear();
  await db.worldSessions.clear();
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(envelope(regionPayload)), { headers: { "Content-Type": "application/json" } })));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  act(() => setStageStatus("none"));
});

const stopHrefs = () =>
  screen.getAllByRole("link").map((link) => link.getAttribute("href")).filter((href) => href?.startsWith("/express/hsk-1/r01/"));

describe("RegionScreen", () => {
  it("shows the name, one progress line, one back control and the stops in order with the first level next", async () => {
    render(<RegionScreen planetId="hsk-1" order={1} />);

    expect(await screen.findByRole("heading", { name: "The Hello Gate", level: 1 })).toBeTruthy();
    expect(screen.getByText("0 of 5 levels done. Boss not beaten.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Lantern Haven" }).getAttribute("href")).toBe("/express/hsk-1");
    expect(stopHrefs()).toEqual([
      "/express/hsk-1/r01/l1", "/express/hsk-1/r01/l2", "/express/hsk-1/r01/l3", "/express/hsk-1/r01/a1",
      "/express/hsk-1/r01/l4", "/express/hsk-1/r01/l5", "/express/hsk-1/r01/boss",
    ]);
    const next = screen.getByRole("link", { name: "Level 1, Say hello, next" });
    expect(next.getAttribute("aria-current")).toBe("step");
    expect(screen.getByRole("link", { name: "Shadow duel 1, not tried" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Boss, not ready yet" })).toBeTruthy();
  });

  it("uses no banned wording: no tags, eyebrows or jargon", async () => {
    render(<RegionScreen planetId="hsk-1" order={1} />);
    await screen.findByRole("heading", { name: "The Hello Gate" });
    const text = document.body.textContent ?? "";
    for (const banned of ["Route nodes", "Region 1", "L1", "Command Deck", "Node", "Scored · Not counted", "BOSS"]) expect(text).not.toContain(banned);
  });

  it("reflects stored progress: done levels, the next stop moving on, a shadow duel score and the boss readiness", async () => {
    await db.worldNodes.bulkPut([
      { id: "hsk-1-r01-l1", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "level", done: true, attempts: 1, updatedAt: "2026-11-17T08:00:00Z" },
      { id: "hsk-1-r01-a1", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "assessment", bestScore: 83, attempts: 1, updatedAt: "2026-11-17T08:05:00Z" },
    ]);
    render(<RegionScreen planetId="hsk-1" order={1} />);

    expect(await screen.findByText("1 of 5 levels done. Boss not beaten.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Level 1, Say hello, done, 1 star" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Level 2, Polite greetings, next" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Shadow duel 1, best 83%" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Boss, ready" })).toBeTruthy();
  });

  it("marks a beaten boss and has no next stop", async () => {
    await db.worldNodes.bulkPut([
      { id: "hsk-1-r01-boss", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "boss", bestScore: 90, attempts: 1, updatedAt: "2026-11-17T08:10:00Z" },
    ]);
    render(<RegionScreen planetId="hsk-1" order={1} />);

    expect(await screen.findByText("0 of 5 levels done. Boss beaten.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Boss, beaten" })).toBeTruthy();
    expect(document.querySelector('[aria-current="step"]')).toBeNull();
  });

  it("makes the saved session's stop the next one", async () => {
    await db.worldSessions.put({
      id: "current",
      nodeId: "hsk-1-r01-a1",
      paper: { kind: "assessment", nodeId: "hsk-1-r01-a1", seed: "s1", contentRevision: "rev1", itemIds: [] },
      responses: {},
      position: 2,
      startedAt: "2026-11-17T08:11:00Z",
      updatedAt: "2026-11-17T08:12:00Z",
    });
    render(<RegionScreen planetId="hsk-1" order={1} />);
    await screen.findByRole("heading", { name: "The Hello Gate" });
    // The region's content can render from the session cache before saved progress is read.
    await waitFor(() => expect(document.querySelector('[aria-current="step"]')?.getAttribute("href")).toBe("/express/hsk-1/r01/a1"));
  });
});

describe("RegionScreen trail in the planet's 3D world", () => {
  it("lays the region's diorama under the links: pads with badges, plaques, nobody drawn flat", async () => {
    const { unmount } = render(<RegionScreen planetId="hsk-1" order={1} />);
    const next = await screen.findByRole("link", { name: "Level 1, Say hello, next" });
    expect(document.querySelector('[data-trail="diorama"]')).toBeTruthy();
    // Ge-chan stands on the next stop in 3D, so its link carries no badge; the others do.
    expect(next.textContent).toBe("");
    expect(screen.getByRole("link", { name: "Level 2, Polite greetings, not started" }).textContent).toBe("2");
    expect(document.querySelector("[data-ge-chan-group]")).toBeNull();
    expect(document.querySelector('a[data-stop="boss"] [data-boss-art]')).toBeNull();

    // The trail hands its spec to the stage from an effect, which can land after the links.
    await waitFor(() => expect(currentDiorama()?.planetId).toBe("hsk-1"));
    const spec = currentDiorama();
    expect(spec?.regionKey).toBe("hsk-1-r01");
    expect(spec?.anchor).toBe(0);
    expect(spec?.stops.map((stop) => `${stop.kind}:${stop.state}`)).toEqual([
      "level:next", "level:todo", "level:todo", "duel:todo", "level:todo", "level:todo", "boss:todo",
    ]);
    expect(spec?.element.closest('[data-trail="diorama"]')).toBeTruthy();

    unmount();
    expect(currentDiorama()).toBeNull();
  });

  it("draws the trail flat when the stage cannot run: tiles, the boss's portrait and Ge-chan beside the next stop", async () => {
    act(() => setStageStatus("failed"));
    render(<RegionScreen planetId="hsk-1" order={1} />);
    await screen.findByRole("link", { name: "Level 1, Say hello, next" });
    expect(document.querySelector('[data-trail="flat"]')).toBeTruthy();
    expect(document.querySelector('[data-ge-chan-group] [data-cast="ge-chan"]')).toBeTruthy();
    expect(document.querySelector('a[data-stop="boss"] [data-boss-art]')).toBeTruthy();
  });

  // Keep this test last: a planet's model failure lasts the whole session.
  it("goes flat when the region's models fail to load, instead of leaving bare links", async () => {
    render(<RegionScreen planetId="hsk-1" order={1} />);
    await screen.findByRole("link", { name: "Level 1, Say hello, next" });
    expect(document.querySelector('[data-trail="diorama"]')).toBeTruthy();

    act(() => markDioramaFailed("hsk-1"));
    await waitFor(() => expect(document.querySelector('[data-trail="flat"]')).toBeTruthy());
    await waitFor(() => expect(document.querySelector('[data-ge-chan-group] [data-cast="ge-chan"]')).toBeTruthy());
  });
});
