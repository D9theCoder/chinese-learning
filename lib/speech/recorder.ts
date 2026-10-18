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

export type MicrophonePermission = "granted" | "denied" | "prompt" | "unknown";

export type VoiceRecorderDeps = {
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  Recorder?: typeof MediaRecorder;
  createUrl?: (blob: Blob) => string;
  revokeUrl?: (url: string) => void;
  /** Injected for tests; defaults to window.isSecureContext when available. */
  isSecureContext?: () => boolean | undefined;
  /** Injected for tests; defaults to document.permissionsPolicy/featurePolicy. */
  microphonePolicy?: () => boolean | undefined;
  /** Injected for tests; defaults to navigator.permissions.query. */
  permissionState?: () => Promise<MicrophonePermission>;
};

const IDLE: VoiceRecorderState = { status: "idle", message: "", url: null };

function defaultIsSecureContext(): boolean | undefined {
  if (typeof window === "undefined") return undefined;
  return window.isSecureContext;
}

/**
 * Whether this document's effective Permissions-Policy allows the microphone.
 * `undefined` means the browser cannot tell us, so no claim is made.
 */
function defaultMicrophonePolicy(): boolean | undefined {
  if (typeof document === "undefined") return undefined;
  const scope = document as Document & {
    permissionsPolicy?: { allowsFeature?: (feature: string) => boolean };
    featurePolicy?: { allowsFeature?: (feature: string) => boolean };
  };
  const policy = scope.permissionsPolicy ?? scope.featurePolicy;
  if (!policy || typeof policy.allowsFeature !== "function") return undefined;
  try {
    return policy.allowsFeature("microphone");
  } catch {
    return undefined;
  }
}

function defaultPermissionState(): Promise<MicrophonePermission> {
  if (typeof navigator === "undefined" || !navigator.permissions)
    return Promise.resolve("unknown");
  try {
    return navigator.permissions
      .query({ name: "microphone" })
      .then((status) => status.state as MicrophonePermission)
      .catch(() => "unknown" as const);
  } catch {
    return Promise.resolve("unknown");
  }
}

/**
 * A blocker we can state with confidence before asking for access. It never
 * asserts that the learner denied anything.
 */
function microphoneBlockMessage(
  secure: boolean | undefined,
  policy: boolean | undefined,
): string | null {
  if (secure === false)
    return "Recording needs a secure connection. Open this app over HTTPS or on localhost and try again.";
  if (policy === false)
    return "This site's security policy blocks microphone access, so recording cannot start. You can still self-rate this practice.";
  return null;
}

async function describeRecorderError(
  error: unknown,
  context: {
    secure: boolean | undefined;
    policy: boolean | undefined;
    permission: () => Promise<MicrophonePermission>;
  },
): Promise<string> {
  const name =
    error !== null && typeof error === "object" && "name" in error
      ? String(error.name)
      : "";
  const blocked = microphoneBlockMessage(context.secure, context.policy);
  if (name === "NotAllowedError") {
    if (blocked) return blocked;
    let permission: MicrophonePermission = "unknown";
    try {
      permission = await context.permission();
    } catch {
      permission = "unknown";
    }
    if (permission === "denied")
      return "Your browser is blocking microphone access for this site. Allow the microphone in this site's settings and try again.";
    if (permission === "prompt")
      return "The microphone request was not granted. Your browser or operating system may be blocking it; check both and try again.";
    if (permission === "granted")
      return "The microphone is allowed for this site but did not start. It may be in use by another app or blocked by your operating system.";
    return "Microphone access was not granted. Check this site's permissions and your operating system privacy settings, then try again.";
  }
  if (name === "SecurityError") {
    if (blocked) return blocked;
    return "The browser blocked microphone access for security reasons. Check this site's settings and try again.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError")
    return "No microphone was found on this device. You can still self-rate this practice.";
  if (name === "NotReadableError" || name === "TrackStartError")
    return "The microphone could not start. Close other apps using it and try again.";
  if (name === "AbortError")
    return "Microphone access was interrupted. Try again.";
  if (name === "OverconstrainedError")
    return "The microphone does not support the requested audio settings. Try a different microphone.";
  return "Recording could not start. Check microphone access and try again.";
}

const UNSUPPORTED_NO_DEVICES =
  "This browser does not offer microphone recording. You can still self-rate this practice.";
const UNSUPPORTED_NO_RECORDER =
  "This browser cannot record audio. You can still self-rate this practice.";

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
  const isSecureContext = deps.isSecureContext ?? defaultIsSecureContext;
  const microphonePolicy = deps.microphonePolicy ?? defaultMicrophonePolicy;
  const permissionState = deps.permissionState ?? defaultPermissionState;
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
    if (disposed || state.status === "requesting" || state.status === "recording")
      return;
    const secure = isSecureContext();
    const policy = microphonePolicy();
    const blocked = microphoneBlockMessage(secure, policy);
    if (!getUserMedia || !Recorder) {
      update({
        status: "unsupported",
        message:
          blocked ?? (getUserMedia ? UNSUPPORTED_NO_RECORDER : UNSUPPORTED_NO_DEVICES),
        url: null,
      });
      return;
    }
    if (blocked) {
      update({ status: "error", message: blocked, url: null });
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
      if (disposed) return;
      // Querying permissions does not prompt or request the microphone.
      const message = await describeRecorderError(error, {
        secure,
        policy,
        permission: permissionState,
      });
      if (disposed) return;
      update({ status: "error", message, url: null });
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
