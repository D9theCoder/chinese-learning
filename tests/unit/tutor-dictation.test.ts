import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const capture = vi.hoisted(() => ({
  stop: vi.fn(),
  cancel: vi.fn(),
}));

vi.mock("@/lib/speech/pcm", async () => {
  const actual = await vi.importActual<typeof import("@/lib/speech/pcm")>("@/lib/speech/pcm");
  return { ...actual, startPcmCapture: vi.fn(async () => ({ level: () => 0, stop: capture.stop, cancel: capture.cancel })) };
});

import { bytesToBase64, startDictation } from "@/lib/tutor/dictation.client";

const speech = (seconds: number, amplitude = 0.2) => ({ samples: new Float32Array(Math.round(seconds * 16_000)).fill(amplitude), seconds });

class FakeWorker {
  static messages: unknown[] = [];
  static text = "你好 hello";
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  postMessage(request: { id: number; samples?: Float32Array }) {
    FakeWorker.messages.push(request);
    queueMicrotask(() => {
      this.onmessage?.({ data: { id: request.id, type: "progress", loaded: 1, total: 2 } });
      this.onmessage?.({ data: { id: request.id, type: "text", text: FakeWorker.text } });
    });
  }
}

describe("startDictation", () => {
  beforeEach(() => {
    FakeWorker.messages = [];
    vi.stubGlobal("Worker", FakeWorker);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("uses the provider's transcript when it succeeds", async () => {
    capture.stop.mockResolvedValue(speech(2));
    const remote = vi.fn(async () => "  这是中文  ");
    const dictation = await startDictation(remote);
    expect(await dictation.finish(() => {})).toBe("这是中文");
    expect(remote).toHaveBeenCalledOnce();
    expect(FakeWorker.messages).toHaveLength(0);
  });

  it("falls back to the on-device model when the provider fails", async () => {
    capture.stop.mockResolvedValue(speech(2));
    const remote = vi.fn(async () => {
      throw new Error("404");
    });
    const phases: string[] = [];
    const dictation = await startDictation(remote);
    expect(await dictation.finish((progress) => phases.push(progress.phase))).toBe("你好 hello");
    expect(phases).toContain("loading");
    expect(FakeWorker.messages).toHaveLength(1);
  });

  it("uses the on-device model without a provider", async () => {
    capture.stop.mockResolvedValue(speech(1));
    const dictation = await startDictation();
    expect(await dictation.finish(() => {})).toBe("你好 hello");
  });

  it("returns nothing for silence or a tap without speaking", async () => {
    const remote = vi.fn(async () => "ghost");
    capture.stop.mockResolvedValueOnce(speech(2, 0));
    expect(await (await startDictation(remote)).finish(() => {})).toBe("");
    capture.stop.mockResolvedValueOnce(speech(0.1));
    expect(await (await startDictation(remote)).finish(() => {})).toBe("");
    expect(remote).not.toHaveBeenCalled();
  });

  it("cancels the capture", async () => {
    (await startDictation(async () => "")).cancel();
    expect(capture.cancel).toHaveBeenCalledOnce();
  });
});

describe("bytesToBase64", () => {
  it("encodes large buffers without overflowing the call stack", () => {
    const bytes = new Uint8Array(200_000).fill(65);
    expect(atob(bytesToBase64(bytes))).toHaveLength(200_000);
  });
});
