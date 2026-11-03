// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QuizGame } from "@/components/quiz/QuizGame";
import { db } from "@/lib/storage/db.client";
import type { ChoiceQuestion, QuizConfig, QuizDeck } from "@/lib/quiz/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const local = { lang: "zh-CN", localService: true } as SpeechSynthesisVoice;
function speech() {
  const engine = { getVoices: () => [local], speak: vi.fn(), cancel: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() };
  vi.stubGlobal("speechSynthesis", engine);
  vi.stubGlobal("SpeechSynthesisUtterance", class { text: string; constructor(value: string) { this.text = value; } });
  return engine;
}

function listen(id: string, hanzi: string): ChoiceQuestion {
  return {
    kind: "choice", id, lessonNumber: 1, prompt: "Which word do you hear?", promptZh: null, promptPinyin: null,
    audio: hanzi, tag: "Listen", difficulty: 2, choiceLang: "zh", choices: [hanzi, "猫", "狗", "鱼"], answer: 0, explanation: null,
    words: [{ id: `word-${id}`, hanzi, pinyin: "x", meaning: "x", lessonNumber: 1 }],
  };
}
const deck: QuizDeck = { questions: [listen("a", "你好"), listen("b", "谢谢")], reserve: [] };
const config: QuizConfig = { mode: "listen", difficulty: "medium", chapters: [1], length: 10, lives: 5, seed: "test" };

let now = 0;
beforeEach(async () => {
  now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  window.matchMedia = ((query: string) => ({
    matches: true, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  await db.quizSessions.clear();
  await db.quizResults.clear();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

async function start() {
  const engine = speech();
  render(<QuizGame config={config} deck={deck} href="/quiz/play?test" chapters={[1]} chapterLabel="Chapter 1" />);
  const play = await screen.findByRole("button", { name: "Play the word" });
  return { engine, play };
}

describe("Listen and pick", () => {
  it("starts the speed-bonus clock on the first play, not on arrival", async () => {
    const { play } = await start();
    expect(screen.getByText(/starts when you play the word/u)).toBeTruthy();
    now = 30_000; // a long pause before listening
    fireEvent.click(play);
    now = 32_000;
    fireEvent.click(screen.getByRole("button", { name: /你好/u }));
    expect(await screen.findByText("Correct, +150")).toBeTruthy();
  });

  it("gives no speed bonus when answering without playing the word", async () => {
    await start();
    fireEvent.click(screen.getByRole("button", { name: /你好/u }));
    expect(await screen.findByText("Correct, +100")).toBeTruthy();
  });

  it("stops the previous word when moving to the next question", async () => {
    const { engine, play } = await start();
    fireEvent.click(play);
    fireEvent.click(screen.getByRole("button", { name: /你好/u }));
    const cancels = engine.cancel.mock.calls.length;
    await act(async () => { fireEvent.click(await screen.findByRole("button", { name: "Next question" })); });
    expect(engine.cancel.mock.calls.length).toBeGreaterThan(cancels);
  });
});
