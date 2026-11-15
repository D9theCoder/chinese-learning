// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SpeakingStep, type SpeakingOutcome } from "@/components/speech/SpeakingStep";
import type { RecognitionState, SpeechRecognitionAdapter } from "@/lib/speech/recognition";
import type { PcmCapture } from "@/lib/speech/pcm";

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

function makeMockRecognition(onStartBehavior: (notify: (state: RecognitionState) => void) => void) {
  let listener: (state: RecognitionState) => void = () => {};
  const adapter: SpeechRecognitionAdapter = {
    async check() {
      listener({
        status: "ready",
        message: "On-device recognition is ready.",
        transcript: "",
        canInstall: false,
        canCheck: false,
      });
    },
    async install() {},
    start() {
      listener({
        status: "recording",
        message: "Listening…",
        transcript: "",
        canInstall: false,
        canCheck: false,
      });
      onStartBehavior(listener);
    },
    stop() {},
    dispose() {},
  };

  return (notify: (state: RecognitionState) => void): SpeechRecognitionAdapter => {
    listener = notify;
    notify({
      status: "idle",
      message: "Idle",
      transcript: "",
      canInstall: false,
      canCheck: true,
    });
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

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("SpeakingStep", () => {
  it("never probes the microphone on mount and surfaces permission denied cleanly", async () => {
    const startPcmCapture = vi.fn().mockRejectedValue(Object.assign(new Error("Denied"), { name: "NotAllowedError" }));
    const createRecognition = makeMockRecognition(() => {});

    render(
      <SpeakingStep
        targetHanzi="你好"
        targetPinyin="nǐ hǎo"
        meaning="hello"
        onSkip={vi.fn()}
        deps={{ createRecognition, startPcmCapture, canCapturePcm: () => true }}
      />,
    );

    expect(startPcmCapture).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Record" }));
    });

    expect(startPcmCapture).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Microphone access was blocked/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Skip speaking" })).toBeTruthy();
  });

  it("handles no speech heard without producing a fake score", async () => {
    const onResult = vi.fn();
    const createRecognition = makeMockRecognition((notify) => {
      notify({
        status: "error",
        message: "No speech was detected. Try again and speak a little closer to the microphone.",
        transcript: "",
        canInstall: false,
        canCheck: true,
      });
    });

    render(
      <SpeakingStep
        targetHanzi="你好"
        targetPinyin="nǐ hǎo"
        onResult={onResult}
        onSkip={vi.fn()}
        deps={{
          createRecognition,
          startPcmCapture: makePcm(new Float32Array(SAMPLE_RATE * 0.3)),
          canCapturePcm: () => true,
        }}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Record" }));
    });

    expect(await screen.findByText(/No speech was heard/i)).toBeTruthy();
    expect(onResult).not.toHaveBeenCalled();
  });

  it("shows separate recognition match and tone feedback for a partial match", async () => {
    const results: SpeakingOutcome[] = [];
    const createRecognition = makeMockRecognition((notify) => {
      notify({
        status: "result",
        message: "Transcript ready.",
        transcript: "你",
        canInstall: false,
        canCheck: false,
      });
    });

    render(
      <SpeakingStep
        targetHanzi="你好"
        targetPinyin="nǐ hǎo"
        onResult={(outcome) => results.push(outcome)}
        onSkip={vi.fn()}
        deps={{
          createRecognition,
          startPcmCapture: makePcm(toneSamples((p) => (p < 0.5 ? 165 - 90 * p : 120 + 130 * (p - 0.5)), 0.4)),
          canCapturePcm: () => true,
        }}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Record" }));
    });

    expect(await screen.findByText("What the recognizer heard")).toBeTruthy();
    expect(screen.getByText("Tone pitch contour")).toBeTruthy();
    expect(screen.getByText("50% · 1 of 2 syllables heard")).toBeTruthy();
    expect(screen.getByText("Missed")).toBeTruthy();
    expect(results[0]?.passed).toBe(false);
  });

  it("passes on full recognition and matching tone contour, keeping self-rating available", async () => {
    const results: SpeakingOutcome[] = [];
    const createRecognition = makeMockRecognition((notify) => {
      notify({
        status: "result",
        message: "Transcript ready.",
        transcript: "好",
        canInstall: false,
        canCheck: false,
      });
    });

    render(
      <SpeakingStep
        targetHanzi="好"
        targetPinyin="hǎo"
        onResult={(outcome) => results.push(outcome)}
        onSkip={vi.fn()}
        deps={{
          createRecognition,
          startPcmCapture: makePcm(toneSamples((p) => (p < 0.5 ? 165 - 90 * p : 120 + 130 * (p - 0.5)), 0.35)),
          canCapturePcm: () => true,
        }}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Record" }));
    });

    expect(await screen.findByText("Practice check passed")).toBeTruthy();
    expect(screen.getByText("100% · 1 of 1 syllables heard")).toBeTruthy();
    expect(screen.getByText("Tone pitch contour")).toBeTruthy();
    expect(screen.getByRole("button", { name: "I said it well" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Keep practicing" })).toBeTruthy();
    expect(results[0]?.passed).toBe(true);
  });

  it("reports no usable pitch signal honestly when audio lacks voicing", async () => {
    const results: SpeakingOutcome[] = [];
    const createRecognition = makeMockRecognition((notify) => {
      notify({
        status: "result",
        message: "Transcript ready.",
        transcript: "你好",
        canInstall: false,
        canCheck: false,
      });
    });

    render(
      <SpeakingStep
        targetHanzi="你好"
        targetPinyin="nǐ hǎo"
        onResult={(outcome) => results.push(outcome)}
        onSkip={vi.fn()}
        deps={{
          createRecognition,
          startPcmCapture: makePcm(new Float32Array(SAMPLE_RATE * 0.3)),
          canCapturePcm: () => true,
        }}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Record" }));
    });

    expect(await screen.findByText("100% · 2 of 2 syllables heard")).toBeTruthy();
    expect(screen.getByText("No usable pitch signal was detected in the recording.")).toBeTruthy();
    expect(results[0]?.pitch.status).toBe("no-pitch");
    expect(results[0]?.pitch.score).toBeNull();
  });
});
