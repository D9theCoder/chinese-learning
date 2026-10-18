import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createVoiceRecorder,
  type MicrophonePermission,
  type VoiceRecorderDeps,
  type VoiceRecorderState,
} from "@/lib/speech/recorder";

class FakeRecorder {
  static last: FakeRecorder | null = null;
  state = "inactive";
  mimeType = "audio/webm";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(readonly stream: MediaStream) {
    FakeRecorder.last = this;
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["voice"]) });
    this.onstop?.();
  }
}

function fakeStream() {
  const track = { stop: vi.fn() };
  return {
    stream: { getTracks: () => [track] } as unknown as MediaStream,
    track,
  };
}

function collect() {
  const states: VoiceRecorderState[] = [];
  return { states, notify: (state: VoiceRecorderState) => states.push(state) };
}

function recorderDeps(
  overrides: Partial<VoiceRecorderDeps> = {},
): VoiceRecorderDeps {
  return {
    getUserMedia: vi.fn(async () => fakeStream().stream),
    Recorder: FakeRecorder as unknown as typeof MediaRecorder,
    createUrl: () => "blob:test",
    revokeUrl: vi.fn(),
    isSecureContext: () => true,
    microphonePolicy: () => true,
    permissionState: async () => "unknown",
    ...overrides,
  };
}

afterEach(() => {
  FakeRecorder.last = null;
  vi.restoreAllMocks();
});

describe("local voice recorder", () => {
  it("does not request the microphone or query permissions on creation", () => {
    const getUserMedia = vi.fn(async () => fakeStream().stream);
    const permissionState = vi.fn(async () => "unknown" as const);
    const { states, notify } = collect();
    createVoiceRecorder(notify, recorderDeps({ getUserMedia, permissionState }));
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(permissionState).not.toHaveBeenCalled();
    expect(states).toHaveLength(0);
  });

  it("reports unsupported browsers without requesting the microphone", async () => {
    const getUserMedia = vi.fn(async () => fakeStream().stream);
    const { states, notify } = collect();
    const adapter = createVoiceRecorder(
      notify,
      recorderDeps({
        getUserMedia,
        Recorder: undefined,
        isSecureContext: () => true,
      }),
    );
    await adapter.start();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(states.at(-1)?.status).toBe("unsupported");
    expect(states.at(-1)?.message).toContain("cannot record");
  });

  it("names an insecure context before asking for access", async () => {
    const getUserMedia = vi.fn(async () => fakeStream().stream);
    const { states, notify } = collect();
    const adapter = createVoiceRecorder(
      notify,
      recorderDeps({ getUserMedia, isSecureContext: () => false }),
    );
    await adapter.start();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(states.at(-1)?.status).toBe("error");
    expect(states.at(-1)?.message).toContain("secure connection");
  });

  it("names an effective document microphone policy without blaming the learner", async () => {
    const getUserMedia = vi.fn(async () => fakeStream().stream);
    const { states, notify } = collect();
    const adapter = createVoiceRecorder(
      notify,
      recorderDeps({ getUserMedia, microphonePolicy: () => false }),
    );
    await adapter.start();
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(states.at(-1)?.status).toBe("error");
    expect(states.at(-1)?.message).toContain("security policy blocks microphone");
  });

  it.each([
    ["denied", "blocking microphone access"],
    ["prompt", "may be blocking"],
    ["granted", "did not start"],
    ["unknown", "was not granted"],
  ] as const)(
    "classifies NotAllowedError with %s permission honestly",
    async (permission, expected) => {
      const { states, notify } = collect();
      const adapter = createVoiceRecorder(
        notify,
        recorderDeps({
          getUserMedia: vi.fn(async () => {
            throw new DOMException("denied", "NotAllowedError");
          }),
          permissionState: async () => permission as MicrophonePermission,
        }),
      );
      await adapter.start();
      expect(states.at(-1)?.status).toBe("error");
      expect(states.at(-1)?.message).toContain(expected);
    },
  );

  it("still explains a security error when no policy verdict is available", async () => {
    const { states, notify } = collect();
    const adapter = createVoiceRecorder(
      notify,
      recorderDeps({
        getUserMedia: vi.fn(async () => {
          throw new DOMException("security", "SecurityError");
        }),
        microphonePolicy: () => undefined,
      }),
    );
    await adapter.start();
    expect(states.at(-1)?.message).toContain("security reasons");
  });

  it.each([
    ["NotFoundError", "No microphone was found"],
    ["NotReadableError", "could not start"],
    ["AbortError", "interrupted"],
    ["OverconstrainedError", "does not support"],
  ] as const)("maps %s to a concrete recovery message", async (name, expected) => {
    const { states, notify } = collect();
    const adapter = createVoiceRecorder(
      notify,
      recorderDeps({
        getUserMedia: vi.fn(async () => {
          throw new DOMException("failure", name);
        }),
      }),
    );
    await adapter.start();
    expect(states.at(-1)?.status).toBe("error");
    expect(states.at(-1)?.message).toContain(expected);
  });

  it("records, releases the microphone, and exposes the object URL", async () => {
    const { stream, track } = fakeStream();
    const revokeUrl = vi.fn();
    const { states, notify } = collect();
    const adapter = createVoiceRecorder(
      notify,
      recorderDeps({ getUserMedia: vi.fn(async () => stream), revokeUrl }),
    );
    await adapter.start();
    expect(states.at(-1)?.status).toBe("recording");
    expect(FakeRecorder.last?.stream).toBe(stream);
    adapter.stop();
    expect(track.stop).toHaveBeenCalled();
    expect(states.at(-1)?.status).toBe("ready");
    expect(states.at(-1)?.url).toBe("blob:test");
  });

  it("coalesces a double start into one microphone request", async () => {
    const getUserMedia = vi.fn(async () => fakeStream().stream);
    const { notify } = collect();
    const adapter = createVoiceRecorder(notify, recorderDeps({ getUserMedia }));
    await Promise.all([adapter.start(), adapter.start()]);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("does not publish readiness after disposal during a pending request", async () => {
    let resolveStream!: (stream: MediaStream) => void;
    const pending = new Promise<MediaStream>((resolve) => {
      resolveStream = resolve;
    });
    const { stream, track } = fakeStream();
    const { states, notify } = collect();
    const adapter = createVoiceRecorder(
      notify,
      recorderDeps({ getUserMedia: () => pending }),
    );
    const starting = adapter.start();
    adapter.dispose();
    resolveStream(stream);
    await starting;
    expect(track.stop).toHaveBeenCalled();
    expect(states.at(-1)?.status).toBe("requesting");
  });
});
