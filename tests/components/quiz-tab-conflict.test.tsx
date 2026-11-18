// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QuizGame } from "@/components/quiz/QuizGame";
import { db } from "@/lib/storage/db.client";
import type { ChoiceQuestion, QuizConfig, QuizDeck, QuizWord } from "@/lib/quiz/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const word1: QuizWord = { id: "w1", hanzi: "水", pinyin: "shuǐ", meaning: "water", lessonNumber: 1 };
const word2: QuizWord = { id: "w2", hanzi: "火", pinyin: "huǒ", meaning: "fire", lessonNumber: 1 };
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
const question2: ChoiceQuestion = {
  ...question1,
  id: "choice:w2",
  prompt: "火",
  promptZh: "火",
  answer: 1,
  words: [word2],
};
const config: QuizConfig = { mode: "choice", difficulty: "medium", chapters: [1], length: 10, lives: 5, seed: "tab-test" };
const deck: QuizDeck = { questions: [question1, question2], reserve: [] };

const listeners = new Set<FakeChannel>();
class FakeChannel {
  name: string;
  onmessage: ((event: MessageEvent) => void) | null = null;
  constructor(name: string) {
    this.name = name;
    listeners.add(this);
  }
  postMessage(data: unknown) {
    for (const peer of listeners) {
      if (peer !== this && peer.name === this.name) {
        peer.onmessage?.({ data } as MessageEvent);
      }
    }
  }
  close() {
    listeners.delete(this);
  }
}

beforeEach(async () => {
  listeners.clear();
  vi.stubGlobal("BroadcastChannel", FakeChannel);
  window.matchMedia = ((query: string) => ({
    matches: true,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  await db.quizSessions.clear();
  await db.quizResults.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Quiz multi-tab conflict guard", () => {
  it("pauses writes and offers takeover when another tab starts a quiz", async () => {
    render(<QuizGame config={config} deck={deck} href="/quiz/play?seed=tab1" chapters={[1]} all={false} />);

    await screen.findByRole("button", { name: /water/ });
    await waitFor(async () => {
      const saved = await db.quizSessions.get("current");
      expect(saved?.ownerId).toBeTruthy();
    });

    const firstOwner = (await db.quizSessions.get("current"))!.ownerId!;

    // Simulate a second tab writing & broadcasting a claim.
    const otherSession = {
      id: "current" as const,
      state: { ...(await db.quizSessions.get("current"))!.state, key: "/quiz/play?seed=tab2" },
      updatedAt: new Date().toISOString(),
      ownerId: "other-tab-id",
    };
    await db.quizSessions.put(otherSession);
    const otherTab = new FakeChannel("ez-quiz-session");
    otherTab.postMessage({ type: "claim", ownerId: "other-tab-id" });

    expect(
      await screen.findByText(/Another tab opened or updated this quiz\. Saving is paused here/),
    ).toBeTruthy();

    // Answering in the conflicted tab must not overwrite the second tab's saved run.
    fireEvent.click(screen.getByRole("button", { name: /water/ }));
    await screen.findByRole("heading", { name: /Correct/ });
    expect((await db.quizSessions.get("current"))?.ownerId).toBe("other-tab-id");

    // Clicking "Take over here" restores ownership to the first tab.
    fireEvent.click(screen.getByRole("button", { name: "Take over here" }));
    await waitFor(async () => {
      expect((await db.quizSessions.get("current"))?.ownerId).toBe(firstOwner);
    });
    expect(screen.queryByText(/Another tab opened or updated this quiz/)).toBeNull();
    otherTab.close();
  });

  it("detects another tab via ownerId mismatch even without BroadcastChannel messages", async () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    render(<QuizGame config={config} deck={deck} href="/quiz/play?seed=tab1" chapters={[1]} all={false} />);

    await screen.findByRole("button", { name: /water/ });
    await waitFor(async () => {
      expect((await db.quizSessions.get("current"))?.ownerId).toBeTruthy();
    });

    const current = (await db.quizSessions.get("current"))!;
    await db.quizSessions.put({
      ...current,
      state: { ...current.state, key: "/quiz/play?seed=tab2" },
      ownerId: "silent-other-tab",
    });

    fireEvent.click(screen.getByRole("button", { name: /water/ }));
    expect(
      await screen.findByText(/Another tab opened or updated this quiz\. Saving is paused here/),
    ).toBeTruthy();
    expect((await db.quizSessions.get("current"))?.ownerId).toBe("silent-other-tab");
  });
});
