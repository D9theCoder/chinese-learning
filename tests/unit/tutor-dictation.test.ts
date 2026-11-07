import { afterEach, describe, expect, it, vi } from "vitest";

import { isBraveBrowser, startLiveDictation } from "@/lib/tutor/dictation.client";

type FakeRecognition = {
  lang: string;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function installRecognition() {
  const instances: FakeRecognition[] = [];
  class Fake implements FakeRecognition {
    lang = "";
    onerror: ((event: { error: string }) => void) | null = null;
    start = vi.fn();
    stop = vi.fn();
    abort = vi.fn();
    constructor() {
      instances.push(this);
    }
  }
  vi.stubGlobal("window", { SpeechRecognition: Fake });
  return instances;
}

const handlers = () => ({ onText: vi.fn(), onEnd: vi.fn(), onError: vi.fn() });

describe("startLiveDictation errors", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("passes the browser's error code with the message", () => {
    const instances = installRecognition();
    const on = handlers();
    startLiveDictation("zh-CN", on);
    instances[0].onerror?.({ error: "network" });
    expect(on.onError).toHaveBeenCalledWith("Speech recognition needs a connection in this browser.", "network");
  });

  it("stays silent for aborted and no-speech events", () => {
    const instances = installRecognition();
    const on = handlers();
    startLiveDictation("en-US", on);
    instances[0].onerror?.({ error: "aborted" });
    instances[0].onerror?.({ error: "no-speech" });
    expect(on.onError).not.toHaveBeenCalled();
  });
});

describe("isBraveBrowser", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("recognizes Brave by its navigator.brave object", () => {
    vi.stubGlobal("navigator", { brave: {} });
    expect(isBraveBrowser()).toBe(true);
  });

  it("does not treat Chrome as Brave", () => {
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 Chrome/140" });
    expect(isBraveBrowser()).toBe(false);
  });
});
