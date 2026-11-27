// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import CollectionPractice from "@/components/express/material/CollectionPractice";
import type { LearningEntry } from "@/lib/express/types";
import { db } from "@/lib/storage/db.client";

const enrollVocabulary = vi.hoisted(() => vi.fn());
vi.mock("@/lib/review/fsrs", async (original) => ({ ...(await original<object>()), enrollVocabulary }));

const route = "/express/words/dc2-ec1/4";
const entries: LearningEntry[] = [{ locator: { bookId: "dc2-ec1", lessonNumber: 4, itemId: "dc2-ec1-l04-v003", kind: "word" } as LearningEntry["locator"], record: { id: "dc2-ec1-l04-v003", hanzi: "学习", pinyin: "xuéxí", definitions: { en: "study" } }, group: "Words", source: {}, verification: {}, sourceHref: null, english: { text: "study", provenance: "source" }, aids: {} }];
const props = { entries, selection: entries, revision: "a", expressRevision: "b", route, title: "Chapter 4", active: false, onActiveChange: vi.fn() };
beforeEach(async () => { for (const table of db.tables) await table.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
describe("explicit collection practice", () => {
  it("starts only explicitly, hides answers, persists reveal and ratings, and leaves other progress alone", async () => {
    const view = render(<CollectionPractice {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: "Practice this collection" }));
    fireEvent.click(screen.getByRole("button", { name: "Start practice" }));
    await waitFor(async () => expect(await db.collectionPractice.count()).toBe(1));
    view.rerender(<CollectionPractice {...props} active />);
    expect(await screen.findByText("学习")).toBeTruthy();
    expect(screen.queryByText("study")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reveal supporting text" }));
    expect(await screen.findByText("study")).toBeTruthy();
    expect((await db.collectionPractice.get(route))?.revealed).toBe(true);
    view.unmount();
    render(<CollectionPractice {...props} active />);
    expect(await screen.findByText("study")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "I recalled it" }));
    expect(await screen.findByText("Practice session complete")).toBeTruthy();
    expect((await db.collectionPractice.get(route))?.answers).toEqual(["recalled"]);
    for (const store of [db.lessonProgress, db.studyMarks, db.reviewCards]) expect(await store.count()).toBe(0);
  });
  it("preserves a saved session when its source revision no longer matches", async () => {
    await db.collectionPractice.put({ id: route, entryIds: [entries[0].locator.itemId], revision: "old", expressRevision: "b", answers: [], revealed: true, updatedAt: new Date().toISOString() });
    render(<CollectionPractice {...props} active />);
    expect(await screen.findByText("Start a fresh practice session")).toBeTruthy();
    expect((await db.collectionPractice.get(route))?.revision).toBe("old");
    expect(screen.queryByText("study")).toBeNull();
  });
  it("replaces an earlier enrollment confirmation with a later failure", async () => {
    await db.collectionPractice.put({ id: route, entryIds: [entries[0].locator.itemId], revision: "a", expressRevision: "b", answers: [], revealed: true, updatedAt: new Date().toISOString() });
    render(<CollectionPractice {...props} active />);
    enrollVocabulary.mockResolvedValueOnce(true);
    fireEvent.click(await screen.findByRole("button", { name: "Add to vocabulary review" }));
    expect(await screen.findByText("Added to vocabulary review.")).toBeTruthy();
    enrollVocabulary.mockRejectedValueOnce(new Error("storage"));
    fireEvent.click(screen.getByRole("button", { name: "Add to vocabulary review" }));
    expect(await screen.findByText(/Review enrollment could not be saved/)).toBeTruthy();
    expect(screen.queryByText("Added to vocabulary review.")).toBeNull();
  });
});
