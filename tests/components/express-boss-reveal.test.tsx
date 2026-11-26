// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { RevealView } from "@/components/express/world/boss/RevealView";
import { BREAK_MS, END_MS, STEP_MS } from "@/components/express/world/boss/useReveal";
import type { GradedPaper } from "@/lib/express/world/session";
import * as soundModule from "@/lib/express/world/sound";

function graded(units: number[]): GradedPaper {
  const results = units.map((earnedUnits, index) => ({ itemId: `i${index}`, correct: earnedUnits >= 10, earnedUnits, maxUnits: 10 }));
  const earned = units.reduce((sum, value) => sum + value, 0);
  const max = units.length * 10;
  return {
    kind: "boss",
    nodeId: "hsk-1-r01-boss",
    planetId: "hsk-1",
    regionId: "r01",
    paper: {} as GradedPaper["paper"],
    responses: {},
    results,
    score: { earnedUnits: earned, maxUnits: max, percent: Math.round((100 * earned) / max) },
    bestScore: Math.round((100 * earned) / max),
    answerKey: results.map((result, index) => ({
      itemId: result.itemId,
      item: {} as GradedPaper["answerKey"][number]["item"],
      result,
      response: null as never,
      promptSummary: `Prompt ${index + 1}`,
      learnerAnswer: "x",
      correctAnswer: "y",
    })),
  };
}

function mount(paper: GradedPaper, duel = false) {
  return render(
    <RevealView graded={paper} planetId="hsk-1" duel={duel} planetTitle="Lantern Haven" landingHref="/express/hsk-1" regionHref="/express/hsk-1/1" soundEnabled onRetry={vi.fn()} />,
  );
}

function stubMotion(reduced: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: reduced && query.includes("reduce"), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
}

describe("RevealView", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("plays the answers back one by one, then ends with the defeat and the answer key", () => {
    stubMotion(false);
    const sound = vi.spyOn(soundModule, "playWorldSound");
    // 10 hits and 2 misses = 83%: the boss falls.
    mount(graded([10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 0, 0]));

    expect(screen.queryByRole("region", { name: "Answer key" })).toBeNull();
    expect(screen.getByRole("button", { name: "Skip" })).toBeTruthy();
    expect(document.querySelector('[data-boss-art][data-state="idle"]')).toBeTruthy();

    act(() => void vi.advanceTimersByTime(BREAK_MS + 1));
    expect(document.querySelectorAll("[data-outcome]")).toHaveLength(1);
    expect(document.querySelector('[data-react="hit"]')).toBeTruthy();
    expect(sound).toHaveBeenCalledWith("bossHit", true);

    act(() => void vi.advanceTimersByTime(STEP_MS * 12 + END_MS + 50));
    expect(screen.getByRole("heading", { name: "Boss defeated" })).toBeTruthy();
    expect(document.querySelector('[data-boss-art][data-state="defeated"]')).toBeTruthy();
    expect(document.querySelectorAll("[data-answer-item]")).toHaveLength(12);
    expect(sound).toHaveBeenCalledWith("whiff", true);
    expect(sound).toHaveBeenCalledWith("bossDefeated", true);
    expect(screen.getByRole("link", { name: "Back to Lantern Haven" })).toBeTruthy();
  });

  it("lets the boss survive below the pass mark, with a retry", () => {
    stubMotion(false);
    const sound = vi.spyOn(soundModule, "playWorldSound");
    mount(graded([10, 10, 10, 10, 10, 10, 0, 0, 0, 0, 0, 0]));
    act(() => void vi.advanceTimersByTime(BREAK_MS + STEP_MS * 12 + END_MS + 50));
    expect(screen.getByRole("heading", { name: "Boss not defeated" })).toBeTruthy();
    expect(document.querySelector('[data-boss-art][data-state="triumphant"]')).toBeTruthy();
    expect(sound).toHaveBeenCalledWith("bossSurvives", true);
    expect(sound).not.toHaveBeenCalledWith("bossDefeated", true);
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("plays a partial hit for handwriting credit", () => {
    stubMotion(false);
    const sound = vi.spyOn(soundModule, "playWorldSound");
    mount(graded([8, 10]));
    act(() => void vi.advanceTimersByTime(BREAK_MS + 1));
    expect(document.querySelector('[data-react="partial"]')).toBeTruthy();
    expect(screen.getByText("80%, partial hit")).toBeTruthy();
    expect(sound).toHaveBeenCalledWith("hitPartial", true);
  });

  it("Skip jumps straight to the ending", () => {
    stubMotion(false);
    mount(graded([10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10]));
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.getByRole("heading", { name: "Boss defeated" })).toBeTruthy();
    expect(document.querySelectorAll("[data-answer-item]")).toHaveLength(12);
  });

  it("under reduced motion shows the static result and answer key at once, with no effect", () => {
    stubMotion(true);
    mount(graded([10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 0, 0]));
    expect(screen.getByRole("heading", { name: "Boss defeated" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    expect(document.querySelectorAll("[data-answer-item]")).toHaveLength(12);
    expect(document.querySelector("[data-react]")).toBeNull();
  });

  it("with Celebrations off shows the static result at once, with no Skip and no effect", () => {
    stubMotion(false);
    document.documentElement.dataset.celebrations = "off";
    try {
      mount(graded([10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 0, 0]));
      expect(screen.getByRole("heading", { name: "Boss defeated" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
      expect(document.querySelectorAll("[data-answer-item]")).toHaveLength(12);
      expect(document.querySelector("[data-react]")).toBeNull();
    } finally {
      delete document.documentElement.dataset.celebrations;
    }
  });

  it("frames a duel as practice: no defeat ending, the shadow, and a levelClear cue when it goes well", () => {
    stubMotion(true);
    const sound = vi.spyOn(soundModule, "playWorldSound");
    mount(graded([10, 10, 10, 10]), true);
    expect(screen.getByRole("heading", { name: "Shadow duel complete" })).toBeTruthy();
    expect(screen.getByText("You scored 100%. A shadow duel is practice for the boss.")).toBeTruthy();
    expect(document.querySelector("[data-boss-stage][data-shadow]")).toBeTruthy();
    expect(sound).toHaveBeenCalledWith("levelClear", true);
    expect(sound).not.toHaveBeenCalledWith("bossDefeated", true);
  });
});
