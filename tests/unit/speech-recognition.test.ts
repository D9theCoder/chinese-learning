import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createSpeechRecognition,
  type RecognitionErrorEvent,
  type RecognitionResultEvent,
  type RecognitionState,
} from "@/lib/speech/recognition";

type Availability = "available" | "downloadable" | "downloading" | "unavailable";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

class FakeRecognition {
  static availability: Availability | string = "available";
  static installs = 0;
  static last: FakeRecognition | null = null;
  static aborted = 0;
  static availableImpl: (() => Promise<Availability | string>) | null = null;
  static installImpl: (() => Promise<boolean>) | null = null;
  static async available() {
    if (FakeRecognition.availableImpl) return FakeRecognition.availableImpl();
    return FakeRecognition.availability;
  }
  static async install() {
    FakeRecognition.installs += 1;
    if (FakeRecognition.installImpl) return FakeRecognition.installImpl();
    FakeRecognition.availability = "available";
    return true;
  }
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  processLocally?: boolean;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onresult: ((event: RecognitionResultEvent) => void) | null = null;
  onerror: ((event: RecognitionErrorEvent) => void) | null = null;
  constructor() {
    FakeRecognition.last = this;
  }
  start() {
    this.onstart?.();
  }
  stop() {
    this.onend?.();
  }
  abort() {
    FakeRecognition.aborted += 1;
  }
}

class CloudOnlyRecognition {
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  processLocally?: boolean;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onresult: ((event: RecognitionResultEvent) => void) | null = null;
  onerror: ((event: RecognitionErrorEvent) => void) | null = null;
  start() {}
  stop() {}
  abort() {}
}

function collect() {
  const states: RecognitionState[] = [];
  return { states, notify: (state: RecognitionState) => states.push(state) };
}

function resultEvent(transcript: string): RecognitionResultEvent {
  const alternative = { transcript };
  const result = { 0: alternative, length: 1 };
  return { resultIndex: 0, results: { 0: result, length: 1 } };
}

afterEach(() => {
  FakeRecognition.availability = "available";
  FakeRecognition.installs = 0;
  FakeRecognition.last = null;
  FakeRecognition.aborted = 0;
  FakeRecognition.availableImpl = null;
  FakeRecognition.installImpl = null;
  vi.useRealTimers();
});

describe("on-device speech recognition", () => {
  it("reports unsupported browsers without requesting audio", () => {
    const { states, notify } = collect();
    createSpeechRecognition(notify, { ctor: null });
    expect(states.at(-1)?.status).toBe("unsupported");
    expect(states.at(-1)?.canInstall).toBe(false);
    expect(states.at(-1)?.canCheck).toBe(true);
  });

  it("never probes the device speech service on creation", async () => {
    let probes = 0;
    class CountingRecognition extends FakeRecognition {
      static async available() {
        probes += 1;
        return "available" as const;
      }
    }
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: CountingRecognition });
    expect(states.at(-1)?.status).toBe("idle");
    expect(probes).toBe(0);
    await adapter.check();
    expect(probes).toBe(1);
    expect(states.at(-1)?.status).toBe("ready");
    expect(states.at(-1)?.canInstall).toBe(false);
    expect(states.at(-1)?.canCheck).toBe(false);
  });

  it("refuses cloud-only engines instead of silently falling back", async () => {
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, {
      ctor: CloudOnlyRecognition,
    });
    await adapter.check();
    expect(states.at(-1)?.status).toBe("unsupported");
    expect(states.at(-1)?.message).toContain("cloud");
  });

  it("becomes ready without starting the microphone", async () => {
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    expect(states.at(-1)?.status).toBe("ready");
    expect(FakeRecognition.last).toBeNull();
  });

  it("reports a downloading language pack honestly without offering install", async () => {
    FakeRecognition.availability = "downloading";
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    const state = states.at(-1);
    expect(state?.status).toBe("downloading");
    expect(state?.message).toContain("downloading");
    expect(state?.canInstall).toBe(false);
    expect(state?.canCheck).toBe(true);
    expect(FakeRecognition.installs).toBe(0);
  });

  it("installs a missing language pack before recognition", async () => {
    FakeRecognition.availability = "downloadable";
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    expect(states.at(-1)?.status).toBe("language_pack_missing");
    expect(states.at(-1)?.canInstall).toBe(true);
    expect(states.at(-1)?.canCheck).toBe(true);
    await adapter.install();
    expect(FakeRecognition.installs).toBe(1);
    expect(states.at(-1)?.status).toBe("ready");
  });

  it("treats a false install result as an actionable failure", async () => {
    FakeRecognition.availability = "downloadable";
    FakeRecognition.installImpl = async () => false;
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    await adapter.install();
    expect(FakeRecognition.installs).toBe(1);
    expect(FakeRecognition.availability).toBe("downloadable");
    const state = states.at(-1);
    expect(state?.status).toBe("error");
    expect(state?.canInstall).toBe(true);
    expect(state?.canCheck).toBe(true);
    expect(state?.message).toContain("not installed");
  });

  it("surfaces a rejected install with permission guidance", async () => {
    FakeRecognition.availability = "downloadable";
    FakeRecognition.installImpl = async () => {
      throw new DOMException("blocked", "NotAllowedError");
    };
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    await adapter.install();
    const state = states.at(-1);
    expect(state?.status).toBe("error");
    expect(state?.canInstall).toBe(true);
    expect(state?.message).toContain("blocked");
  });

  it("allows a retry after a synchronous install throw and keeps the receiver", async () => {
    class SyncThrowRecognition extends FakeRecognition {
      static syncInstalls = 0;
      static receiverOk = false;
      static install() {
        SyncThrowRecognition.receiverOk = this === SyncThrowRecognition;
        SyncThrowRecognition.syncInstalls += 1;
        if (SyncThrowRecognition.syncInstalls === 1)
          throw new Error("synchronous failure");
        SyncThrowRecognition.availability = "available";
        return Promise.resolve(true);
      }
    }
    SyncThrowRecognition.availability = "downloadable";
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, {
      ctor: SyncThrowRecognition,
    });
    await adapter.check();
    await adapter.install();
    expect(SyncThrowRecognition.syncInstalls).toBe(1);
    expect(SyncThrowRecognition.receiverOk).toBe(true);
    expect(states.at(-1)?.status).toBe("error");
    expect(states.at(-1)?.canInstall).toBe(true);
    await adapter.install();
    expect(SyncThrowRecognition.syncInstalls).toBe(2);
    expect(states.at(-1)?.status).toBe("ready");
  });

  it("shows installing and never overlaps a pending install", async () => {
    FakeRecognition.availability = "downloadable";
    const pending = deferred<boolean>();
    FakeRecognition.installImpl = () => pending.promise;
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    const first = adapter.install();
    const second = adapter.install();
    expect(second).toBe(first);
    expect(FakeRecognition.installs).toBe(1);
    expect(states.at(-1)?.status).toBe("installing");
    expect(states.at(-1)?.canInstall).toBe(false);
    expect(states.at(-1)?.canCheck).toBe(true);
    FakeRecognition.availability = "available";
    pending.resolve(true);
    await first;
    expect(states.at(-1)?.status).toBe("ready");
  });

  it("recovers from a stalled install without cancelling or duplicating it", async () => {
    vi.useFakeTimers();
    FakeRecognition.availability = "downloadable";
    const pending = deferred<boolean>();
    FakeRecognition.installImpl = () => pending.promise;
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, {
      ctor: FakeRecognition,
      installTimeoutMs: 50,
    });
    await adapter.check();
    const installing = adapter.install();
    expect(states.at(-1)?.status).toBe("installing");
    await vi.advanceTimersByTimeAsync(50);
    expect(states.at(-1)?.status).toBe("downloading");
    expect(states.at(-1)?.canInstall).toBe(false);
    expect(states.at(-1)?.canCheck).toBe(true);
    expect(states.at(-1)?.message).toContain("cannot be cancelled");
    // A retry click must not start a second browser install.
    expect(adapter.install()).toBe(installing);
    expect(FakeRecognition.installs).toBe(1);
    // Recheck is the recovery path; the browser finished in the background.
    FakeRecognition.availability = "available";
    await adapter.check();
    expect(states.at(-1)?.status).toBe("ready");
    // The original attempt settles late; it must not overwrite the fresh state.
    pending.resolve(false);
    await installing;
    expect(states.at(-1)?.status).toBe("ready");
    expect(FakeRecognition.installs).toBe(1);
  });

  it("ignores a stale check that settles after a newer one", async () => {
    const slow = deferred<Availability | string>();
    let calls = 0;
    FakeRecognition.availableImpl = () => {
      calls += 1;
      return calls === 1 ? slow.promise : Promise.resolve("available");
    };
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    const stale = adapter.check();
    await adapter.check();
    expect(states.at(-1)?.status).toBe("ready");
    slow.resolve("downloadable");
    await stale;
    expect(states.at(-1)?.status).toBe("ready");
  });

  it("does not publish an install completion after dispose", async () => {
    FakeRecognition.availability = "downloadable";
    const pending = deferred<boolean>();
    FakeRecognition.installImpl = () => pending.promise;
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    const installing = adapter.install();
    adapter.dispose();
    pending.resolve(false);
    await installing;
    expect(states.at(-1)?.status).toBe("installing");
  });

  it("clears the stall watchdog on dispose", async () => {
    vi.useFakeTimers();
    FakeRecognition.availability = "downloadable";
    const pending = deferred<boolean>();
    FakeRecognition.installImpl = () => pending.promise;
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, {
      ctor: FakeRecognition,
      installTimeoutMs: 50,
    });
    await adapter.check();
    const installing = adapter.install();
    adapter.dispose();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(states.at(-1)?.status).toBe("installing");
    pending.resolve(false);
    await installing;
    expect(states.at(-1)?.status).toBe("installing");
  });

  it("uses on-device processing and returns the transcript", async () => {
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    adapter.start();
    expect(FakeRecognition.last?.processLocally).toBe(true);
    expect(FakeRecognition.last?.lang).toBe("zh-CN");
    expect(states.at(-1)?.status).toBe("recording");
    FakeRecognition.last?.onresult?.(resultEvent("我学习汉语"));
    expect(states.at(-1)?.status).toBe("result");
    expect(states.at(-1)?.transcript).toBe("我学习汉语");
  });

  it("starts a fresh engine when listening again from a transcript", async () => {
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    adapter.start();
    const first = FakeRecognition.last;
    first?.onresult?.(resultEvent("我学习汉语"));
    expect(states.at(-1)?.status).toBe("result");
    adapter.start();
    expect(FakeRecognition.last).not.toBe(first);
    expect(FakeRecognition.aborted).toBe(1);
    expect(states.at(-1)?.status).toBe("recording");
    expect(states.at(-1)?.transcript).toBe("");
  });

  it("maps permission and no-speech errors to actionable states", async () => {
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    adapter.start();
    FakeRecognition.last?.onerror?.({ error: "not-allowed" });
    expect(states.at(-1)?.status).toBe("error");
    expect(states.at(-1)?.message).toContain("blocked");
    expect(states.at(-1)?.canCheck).toBe(true);
    adapter.start();
    FakeRecognition.last?.onerror?.({ error: "no-speech" });
    expect(states.at(-1)?.message).toContain("No speech");
  });

  it("aborts the active engine on dispose", async () => {
    const { notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    adapter.start();
    adapter.dispose();
    expect(FakeRecognition.aborted).toBe(1);
  });
});
