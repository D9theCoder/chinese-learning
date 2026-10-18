import { afterEach, describe, expect, it } from "vitest";
import {
  createSpeechRecognition,
  type RecognitionErrorEvent,
  type RecognitionResultEvent,
  type RecognitionState,
} from "@/lib/speech/recognition";

type Availability = "available" | "downloadable" | "downloading" | "unavailable";

class FakeRecognition {
  static availability: Availability = "available";
  static installs = 0;
  static last: FakeRecognition | null = null;
  static aborted = 0;
  static async available() {
    return FakeRecognition.availability;
  }
  static async install() {
    FakeRecognition.installs += 1;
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
});

describe("on-device speech recognition", () => {
  it("reports unsupported browsers without requesting audio", () => {
    const { states, notify } = collect();
    createSpeechRecognition(notify, { ctor: null });
    expect(states.at(-1)?.status).toBe("unsupported");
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

  it("installs a missing language pack before recognition", async () => {
    FakeRecognition.availability = "downloadable";
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    expect(states.at(-1)?.status).toBe("language_pack_missing");
    expect(states.at(-1)?.canInstall).toBe(true);
    await adapter.install();
    expect(FakeRecognition.installs).toBe(1);
    expect(states.at(-1)?.status).toBe("ready");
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

  it("maps permission and no-speech errors to actionable states", async () => {
    const { states, notify } = collect();
    const adapter = createSpeechRecognition(notify, { ctor: FakeRecognition });
    await adapter.check();
    adapter.start();
    FakeRecognition.last?.onerror?.({ error: "not-allowed" });
    expect(states.at(-1)?.status).toBe("error");
    expect(states.at(-1)?.message).toContain("blocked");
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
