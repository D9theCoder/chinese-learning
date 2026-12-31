// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createEmptyCard, FSRSVersion } from "ts-fsrs";
import { ReviewPage } from "@/components/review/ReviewPage";
import { db } from "@/lib/storage/db.client";

const NOW = 1_800_000_000_000;

function reviewCard(id: string, due: number) {
  return {
    id,
    sourceItemId: "dc2-ec1-l04-v003",
    kind: "recognition" as const,
    front: "学",
    back: "xué\nstudy",
    corpusRevision: "a".repeat(64),
    card: createEmptyCard(new Date(0)),
    due,
    algorithmVersion: FSRSVersion,
  };
}

beforeEach(async () => {
  vi.stubGlobal("Date", Object.assign(new Date(0).constructor, { now: () => NOW, parse: Date.parse, UTC: Date.UTC }));
  await db.reviewCards.clear();
});

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await db.reviewCards.clear();
});

describe("review states", () => {
  it("distinguishes no enrollment from caught up", async () => {
    const { unmount } = render(<ReviewPage />);
    expect(await screen.findByText("No review cards yet")).toBeTruthy();
    expect(document.body.textContent?.match(/words join review/gi) ?? []).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Explore vocabulary" })).toBeNull();
    unmount();
    await db.reviewCards.add(reviewCard("future", NOW + 86_400_000));
    render(<ReviewPage />);
    expect(await screen.findByText("All caught up")).toBeTruthy();
    expect(screen.getByText(/next review opens/)).toBeTruthy();
    expect(screen.queryByText("No review cards yet")).toBeNull();
  });

  it("shows due cards, and after the last rating shows the resulting state", async () => {
    await db.reviewCards.add(reviewCard("due", NOW - 1_000));
    render(<ReviewPage />);
    expect(await screen.findByRole("button", { name: "Show meaning" })).toBeTruthy();
    expect(document.querySelector(".review-front")?.textContent).toBe("学");
    fireEvent.click(screen.getByRole("button", { name: "Show meaning" }));
    fireEvent.click(screen.getByRole("button", { name: "Good" }));
    expect(await screen.findByText("Round complete")).toBeTruthy();
    expect(screen.getByText(/^All caught up\./)).toBeTruthy();
    expect(screen.queryByText(/Add a source vocabulary entry/)).toBeNull();
  });

  it("shows a storage failure and recovers on retry", async () => {
    vi.spyOn(db.reviewCards, "toArray").mockRejectedValueOnce(new Error("storage blocked"));
    render(<ReviewPage />);
    expect(await screen.findByText(/Your saved review cards could not be read/)).toBeTruthy();
    expect(screen.queryByText("No review cards yet")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("No review cards yet")).toBeTruthy();
  });

  it("does not briefly present loading as no enrollment", () => {
    render(<ReviewPage />);
    expect(screen.getByText("Checking your cards…")).toBeTruthy();
    expect(screen.queryByText("No review cards yet")).toBeNull();
  });
});
