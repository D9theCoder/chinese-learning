/**
 * Local voice recording for speaking practice. Audio stays in the browser:
 * it is held as an object URL, never uploaded or stored in IndexedDB.
 */
export type VoiceRecorderState = {
  status: "unsupported" | "idle" | "requesting" | "recording" | "ready" | "error";
  message: string;
  url: string | null;
};

export type VoiceRecorder = {
  start(): Promise<void>;
  stop(): void;
  dispose(): void;
};

export type VoiceRecorderDeps = {
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  Recorder?: typeof MediaRecorder;
  createUrl?: (blob: Blob) => string;
  revokeUrl?: (url: string) => void;
};

const IDLE: VoiceRecorderState = { status: "idle", message: "", url: null };

function recorderError(error: unknown): string {
  const name =
    error !== null && typeof error === "object" && "name" in error
      ? String(error.name)
      : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Microphone access was blocked. Allow it in your browser settings to record.";
  if (name === "NotFoundError" || name === "DevicesNotFoundError")
    return "No microphone was found on this device. You can still self-rate this practice.";
  if (name === "NotReadableError")
    return "The microphone could not start. Close other apps using it and try again.";
  return "Recording could not start. Check microphone access and try again.";
}

export function createVoiceRecorder(
  notify: (state: VoiceRecorderState) => void,
  deps: VoiceRecorderDeps = {},
): VoiceRecorder {
  const getUserMedia =
    deps.getUserMedia ??
    (typeof navigator !== "undefined" && navigator.mediaDevices
      ? navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
      : undefined);
  const Recorder =
    deps.Recorder ??
    (typeof MediaRecorder === "undefined" ? undefined : MediaRecorder);
  const createUrl = deps.createUrl ?? ((blob: Blob) => URL.createObjectURL(blob));
  const revokeUrl = deps.revokeUrl ?? ((url: string) => URL.revokeObjectURL(url));
  let state = IDLE;
  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let chunks: Blob[] = [];
  let disposed = false;

  const update = (patch: Partial<VoiceRecorderState>) => {
    state = { ...state, ...patch };
    notify(state);
  };
  const release = () => {
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    recorder = null;
    chunks = [];
  };

  async function start() {
    if (!getUserMedia || !Recorder) {
      update({
        status: "unsupported",
        message:
          "This browser cannot record audio. You can still self-rate this practice.",
        url: null,
      });
      return;
    }
    update({ status: "requesting", message: "Requesting microphone access…" });
    try {
      stream = await getUserMedia({ audio: true });
      if (disposed) {
        release();
        return;
      }
      recorder = new Recorder(stream);
      chunks = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, {
          type: recorder?.mimeType || "audio/webm",
        });
        release();
        if (disposed) return;
        if (state.url) revokeUrl(state.url);
        update(
          blob.size
            ? {
                status: "ready",
                message: "Recording ready. Play it back or rate your own speaking.",
                url: createUrl(blob),
              }
            : {
                status: "error",
                message: "Nothing was recorded. Try again.",
                url: null,
              },
        );
      };
      recorder.start();
      update({ status: "recording", message: "Recording… press stop when finished." });
    } catch (error) {
      release();
      update({ status: "error", message: recorderError(error), url: null });
    }
  }

  function stop() {
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        release();
        update({ status: "error", message: "Recording could not finish.", url: null });
      }
      return;
    }
    release();
  }

  function dispose() {
    disposed = true;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // The recorder is already gone.
      }
    }
    release();
    if (state.url) revokeUrl(state.url);
    state = IDLE;
  }

  return { start, stop, dispose };
}
