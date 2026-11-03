// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QuizGame } from "@/components/quiz/QuizGame";
import { db } from "@/lib/storage/db.client";
import type { MatchQuestion, QuizConfig, QuizDeck, QuizWord, ScrambleQuestion } from "@/lib/quiz/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const word = (id: string, hanzi: string, meaning: string): QuizWord => ({ id, hanzi, pinyin: "x", meaning, lessonNumber: 1 });
const words = [word("w1", "水", "water"), word("w2", "火", "fire"), word("w3", "山", "mountain"), word("w4", "月", "moon")];
const board: MatchQuestion = {
  kind: "match", id: "match:w1", lessonNumber: 1, difficulty: 2, showPinyin: false,
  hanzi: words, meanings: [words[1], words[3], words[0], words[2]],
};
const sentence: ScrambleQuestion = {
  kind: "scramble", id: "scramble:我爱你", lessonNumber: 1, difficulty: 1, answer: "我爱你", sentence: "我爱你。",
  translation: "I love you.", pinyin: null, fromSource: false, words: [],
  tiles: [{ text: "你", decoy: false }, { text: "猫", decoy: true }, { text: "我", decoy: false }, { text: "爱", decoy: false }],
};
const config = (mode: QuizConfig["mode"]): QuizConfig => ({ mode, difficulty: "medium", chapters: [1], length: 10, lives: 5, seed: "test" });

beforeEach(async () => {
  window.matchMedia = ((query: string) => ({
    matches: true, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  await db.quizSessions.clear();
  await db.quizResults.clear();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function play(mode: QuizConfig["mode"], deck: QuizDeck) {
  render(<QuizGame config={config(mode)} deck={deck} href={`/quiz/play?${mode}`} chapters={[1]} chapterLabel="Chapter 1" />);
}
const link = (hanzi: string, meaning: string) => {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${hanzi}`, "u") }));
  fireEvent.click(screen.getByRole("button", { name: meaning }));
};

describe("Pair lanterns", () => {
  it("puts out a lantern for a wrong link and keeps the board playable", async () => {
    play("match", { questions: [board], reserve: [] });
    await screen.findByRole("group", { name: "Words" });
    link("水", "fire");
    expect(screen.getByRole("img", { name: /4 of 5 lanterns lit/u })).toBeTruthy();
    expect(screen.queryByText(/Board cleared/u)).toBeNull();
  });
  it("scores the board once every pair is linked", async () => {
    play("match", { questions: [board], reserve: [] });
    await screen.findByRole("group", { name: "Words" });
    link("水", "water");
    link("火", "fire");
    link("山", "mountain");
    expect(screen.queryByText(/Board cleared/u)).toBeNull();
    link("月", "moon");
    expect(await screen.findByText("Board cleared, +100")).toBeTruthy();
    expect(screen.getByRole("img", { name: /5 of 5 lanterns lit/u })).toBeTruthy();
  });
});

describe("Sentence scramble", () => {
  const tap = (text: string) => fireEvent.click(screen.getByRole("button", { name: text }));
  it("needs every sentence tile before it can be checked, and accepts the right order", async () => {
    play("scramble", { questions: [sentence], reserve: [] });
    const check = await screen.findByRole("button", { name: "Check sentence" });
    expect((check as HTMLButtonElement).disabled).toBe(true);
    for (const text of ["我", "爱"]) tap(text);
    expect((check as HTMLButtonElement).disabled).toBe(true);
    tap("你");
    expect((check as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(check);
    expect(await screen.findByText("Correct, +100")).toBeTruthy();
  });
  it("costs a lantern for a wrong order and reveals the sentence", async () => {
    play("scramble", { questions: [sentence], reserve: [] });
    await screen.findByRole("button", { name: "Check sentence" });
    for (const text of ["你", "爱", "我"]) tap(text);
    fireEvent.click(screen.getByRole("button", { name: "Check sentence" }));
    expect(await screen.findByText("Not quite")).toBeTruthy();
    expect(screen.getByRole("img", { name: /4 of 5 lanterns lit/u })).toBeTruthy();
    expect(screen.getByText("我爱你。")).toBeTruthy();
  });
  it("lets a placed tile be taken back", async () => {
    play("scramble", { questions: [sentence], reserve: [] });
    await screen.findByRole("button", { name: "Check sentence" });
    tap("我");
    fireEvent.click(screen.getByRole("button", { name: "我, position 1. Tap to remove." }));
    expect(screen.getByRole("button", { name: "我" })).toBeTruthy();
  });
});
