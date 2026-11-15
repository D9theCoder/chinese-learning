// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QuizSetup } from "@/components/quiz/QuizSetup";
import { QuizGame } from "@/components/quiz/QuizGame";
import { db } from "@/lib/storage/db.client";
import type { QuizChapterSummary, QuizConfig, QuizDeck, SpeakQuestion } from "@/lib/quiz/types";
import type { RecognitionState, SpeechRecognitionAdapter } from "@/lib/speech/recognition";
import type { PcmCapture } from "@/lib/speech/pcm";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const SAMPLE_RATE = 16_000;

function toneSamples(hzAt: (progress: number) => number, durationSec = 0.3): Float32Array {
  const length = Math.round(SAMPLE_RATE * durationSec);
  const out = new Float32Array(length);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const progress = i / (length - 1);
    phase += (2 * Math.PI * hzAt(progress)) / SAMPLE_RATE;
    out[i] = 0.25 * Math.sin(phase);
  }
  return out;
}

function makeMockRecognition(transcript: string) {
  let listener: (state: RecognitionState) => void = () => {};
  const adapter: SpeechRecognitionAdapter = {
    async check() {
      listener({ status: "ready", message: "Ready", transcript: "", canInstall: false, canCheck: false });
    },
    async install() {},
    start() {
      listener({ status: "recording", message: "Listening…", transcript: "", canInstall: false, canCheck: false });
      listener({ status: "result", message: "Transcript ready.", transcript, canInstall: false, canCheck: false });
    },
    stop() {},
    dispose() {},
  };
  return (notify: (state: RecognitionState) => void): SpeechRecognitionAdapter => {
    listener = notify;
    notify({ status: "idle", message: "Idle", transcript: "", canInstall: false, canCheck: true });
    return adapter;
  };
}

function makePcm(samples: Float32Array): () => Promise<PcmCapture> {
  return async () => ({
    level: () => 0.4,
    async stop() {
      return { samples, seconds: samples.length / SAMPLE_RATE };
    },
    cancel() {},
  });
}

const chapters: QuizChapterSummary[] = [
  {
    lessonNumber: 1,
    titleZh: "你好",
    titleEn: "Hello",
    drillWords: ["好", "猫"],
    authoredChoice: 0,
    fill: 0,
    toneWords: ["好"],
    scrambleSentences: [],
  },
];

function speakQuestion(id: string, hanzi: string, pinyin: string, meaning: string): SpeakQuestion {
  return {
    kind: "speak",
    id,
    lessonNumber: 1,
    difficulty: 2,
    word: { id: `word-${id}`, hanzi, pinyin, meaning, lessonNumber: 1 },
  };
}

const speakDeck: QuizDeck = {
  questions: [
    speakQuestion("a", "好", "hǎo", "good"),
    speakQuestion("b", "猫", "māo", "cat"),
  ],
  reserve: [],
};

const speakConfig: QuizConfig = {
  mode: "speak",
  difficulty: "medium",
  chapters: [1],
  length: 10,
  lives: 3,
  seed: "speaktest",
};

beforeEach(async () => {
  localStorage.clear();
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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Quiz Say it setup & game", () => {
  it("allows selecting Say it in setup and disables Start quiz with a reason when mic/recognition is unavailable", async () => {
    render(<QuizSetup chapters={chapters} />);

    const sayItTile = screen.getByRole("button", { name: /Say it/i });
    expect(sayItTile).toBeTruthy();
    fireEvent.click(sayItTile);

    expect(sayItTile.getAttribute("aria-pressed")).toBe("true");
    // The panel's Start and the phone start bar's Start (both present without CSS).
    const startButtons = screen.getAllByRole("button", { name: "Start quiz" }) as HTMLButtonElement[];
    expect(startButtons.every((button) => button.disabled)).toBe(true);
    expect(screen.getByRole("status").textContent).toMatch(/not available in this browser/i);
  });

  it("scores a passing spoken attempt with combo and lets Skip speaking advance without losing a lantern", async () => {
    const createRecognition = makeMockRecognition("好");
    const startPcmCapture = makePcm(
      toneSamples((p) => (p < 0.5 ? 165 - 90 * p : 120 + 130 * (p - 0.5)), 0.35),
    );

    render(
      <QuizGame
        config={speakConfig}
        deck={speakDeck}
        href="/quiz/play?mode=speak"
        chapters={[1]}
        all={false}
        speakingDeps={{ createRecognition, startPcmCapture, canCapturePcm: () => true }}
      />,
    );

    expect(await screen.findByText("Say this word aloud.")).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Record" }));
    });

    expect(await screen.findByText("Correct, +100", {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByText("What the recognizer heard")).toBeTruthy();
    expect(screen.getByText("Tone pitch contour")).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Next question" }));
    });

    expect(await screen.findByText("猫")).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Skip speaking" }));
    });

    expect(await screen.findByText("Speaking skipped")).toBeTruthy();
    expect(screen.getByRole("img", { name: /3 of 3 lanterns lit/i })).toBeTruthy();
    // Pitch analysis is CPU-bound; its own wait above allows 5s, so the test needs headroom on slow CI runners.
  }, 15000);

  it("costs a lantern on a failed spoken attempt unless Shield is raised", async () => {
    const createRecognition = makeMockRecognition("狗");
    const startPcmCapture = makePcm(toneSamples(() => 230, 0.3));

    render(
      <QuizGame
        config={speakConfig}
        deck={speakDeck}
        href="/quiz/play?mode=speak-fail"
        chapters={[1]}
        all={false}
        speakingDeps={{ createRecognition, startPcmCapture, canCapturePcm: () => true }}
      />,
    );

    expect(await screen.findByText("Say this word aloud.")).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Record" }));
    });

    expect(await screen.findByText("Not quite")).toBeTruthy();
    expect(screen.getByRole("img", { name: /2 of 3 lanterns lit/i })).toBeTruthy();
  });
});
