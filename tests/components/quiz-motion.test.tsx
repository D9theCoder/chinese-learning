// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QuizGame } from "@/components/quiz/QuizGame";
import { QuizResults } from "@/components/quiz/QuizResults";
import { createGame } from "@/lib/quiz/game";
import { db } from "@/lib/storage/db.client";
import type { ChoiceQuestion, QuizConfig, QuizDeck, QuizWord } from "@/lib/quiz/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const word1: QuizWord = { id: "w1", hanzi: "水", pinyin: "shuǐ", meaning: "water", lessonNumber: 1 };
const question1: ChoiceQuestion = {
  kind: "choice",
  id: "choice:w1",
  lessonNumber: 1,
  difficulty: 1,
  prompt: "水",
  promptZh: "水",
  promptPinyin: null,
  audio: null,
  tag: null,
  choiceLang: "en",
  choices: ["water", "fire", "mountain", "moon"],
  answer: 0,
  explanation: null,
  words: [word1],
};
const config: QuizConfig = { mode: "choice", difficulty: "medium", chapters: [1], length: 10, lives: 5, seed: "motion-test" };
const deck: QuizDeck = { questions: [question1], reserve: [] };

function stubMatchMedia(reduced: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)" ? reduced : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

const fakeCanvasContext = {
  scale: vi.fn(),
  clearRect: vi.fn(),
  save: vi.fn(),
  restore: vi.fn(),
  translate: vi.fn(),
  rotate: vi.fn(),
  beginPath: vi.fn(),
  arc: vi.fn(),
  fill: vi.fn(),
  fillRect: vi.fn(),
  strokeRect: vi.fn(),
} as unknown as CanvasRenderingContext2D;

beforeEach(async () => {
  delete document.documentElement.dataset.celebrations;
  stubMatchMedia(false);
  // `as never`: PixiJS brings WebGPU types, which add a `getContext` overload.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(fakeCanvasContext as never);
  await db.quizSessions.clear();
  await db.quizResults.clear();
});

afterEach(() => {
  delete document.documentElement.dataset.celebrations;
  cleanup();
  vi.restoreAllMocks();
});

describe("Quiz celebratory motion preferences", () => {
  it("omits celebratory quiz animations and confetti when data-celebrations is off", async () => {
    document.documentElement.dataset.celebrations = "off";
    const { container } = render(
      <QuizGame config={config} deck={deck} href="/quiz/play?seed=motion-off" chapters={[1]} all={false} />,
    );

    const waterBtn = await screen.findByRole("button", { name: /water/ });
    const questionCard = container.querySelector("section.quiz-paper");
    expect(questionCard?.className).not.toContain("animation:card-enter");

    fireEvent.click(waterBtn);
    await screen.findByRole("heading", { name: /Correct/ });

    const feedbackCard = container.querySelector("section.quiz-feedback");
    expect(feedbackCard?.className).not.toContain("animation:feedback-rise");
    expect(container.querySelector("[class*='animation:points-pop']")).toBeNull();
    expect(container.querySelector("[class*='animation:seal-stamp']")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Finish quiz/ }));
    await screen.findByRole("heading", { name: "Quiz cleared" });

    expect(document.querySelector("canvas.confetti-canvas")).toBeNull();
    expect(container.querySelector("[class*='animation:finish-burst']")).toBeNull();
    expect(container.querySelector("[class*='animation:finish-rise']")).toBeNull();
    expect(container.querySelector("[class*='animation:lantern-sway']")).toBeNull();
  });

  it("omits celebratory motion when prefers-reduced-motion matches", async () => {
    stubMatchMedia(true);
    const state = {
      ...createGame("/quiz/play?seed=reduced", deck, 5, "medium"),
      phase: "finished" as const,
      score: 100,
      answers: [{ questionId: question1.id, correct: true, points: 100 }],
    };
    const { container } = render(
      <QuizResults
        config={config}
        deck={deck}
        state={state}
        chapters={[1]}
        best={{ previous: 0, isNew: true }}
        storageError=""
        heading={{ current: null }}
      />,
    );

    expect(document.querySelector("canvas.confetti-canvas")).toBeNull();
    expect(container.querySelector("[class*='animation:seal-stamp']")).toBeNull();
    expect(container.querySelector("[class*='animation:finish-burst']")).toBeNull();
    expect(container.querySelector("[class*='animation:finish-rise']")).toBeNull();
  });

  it("plays celebrations when allowed and responds to live data-celebrations changes", async () => {
    const state = {
      ...createGame("/quiz/play?seed=allowed", deck, 5, "medium"),
      phase: "finished" as const,
      score: 100,
      answers: [{ questionId: question1.id, correct: true, points: 100 }],
    };
    const { container } = render(
      <QuizResults
        config={config}
        deck={deck}
        state={state}
        chapters={[1]}
        best={{ previous: 0, isNew: true }}
        storageError=""
        heading={{ current: null }}
      />,
    );

    expect(document.querySelector("canvas.confetti-canvas")).not.toBeNull();
    expect(container.querySelector("[class*='animation:finish-burst']")).not.toBeNull();
    expect(container.querySelector("[class*='animation:finish-rise']")).not.toBeNull();

    await act(async () => {
      document.documentElement.dataset.celebrations = "off";
    });

    await waitFor(() => {
      expect(document.querySelector("canvas.confetti-canvas")).toBeNull();
      expect(container.querySelector("[class*='animation:finish-burst']")).toBeNull();
      expect(container.querySelector("[class*='animation:finish-rise']")).toBeNull();
    });
  });
});
