/**
 * On-device speech recognition adapter. It refuses cloud-only engines: no
 * audio leaves the device, and microphone access starts only on demand.
 */
export type RecognitionStatus =
  | "idle"
  | "unsupported"
  | "checking"
  | "language_pack_missing"
  | "downloading"
  | "installing"
  | "ready"
  | "recording"
  | "result"
  | "error";

export type RecognitionState = {
  status: RecognitionStatus;
  message: string;
  transcript: string;
  canInstall: boolean;
  canCheck: boolean;
};

type RecognitionAlternative = { transcript: string };
type RecognitionResult = {
  readonly length: number;
  readonly [index: number]: RecognitionAlternative;
};
type RecognitionResultList = {
  readonly length: number;
  readonly [index: number]: RecognitionResult;
};
export type RecognitionResultEvent = {
  resultIndex?: number;
  results: RecognitionResultList;
};
export type RecognitionErrorEvent = { error: string };

type BrowserRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
};

type Availability = "available" | "downloadable" | "downloading" | "unavailable";

export type RecognitionConstructor = {
  new (): BrowserRecognition;
  available?: (options: {
    langs: string[];
    processLocally: boolean;
  }) => Promise<Availability | string>;
  install?: (options: {
    langs: string[];
    processLocally: boolean;
  }) => Promise<boolean>;
};

export type SpeechRecognitionAdapter = {
  check(): Promise<void>;
  install(): Promise<void>;
  start(): void;
  stop(): void;
  dispose(): void;
};

export type RecognitionDeps = {
  ctor?: RecognitionConstructor | null;
  lang?: string;
  /** How long an unresolved browser install may hold the "installing" state. */
  installTimeoutMs?: number;
};

const DEFAULT_INSTALL_TIMEOUT_MS = 120_000;

const CHECKING: RecognitionState = {
  status: "checking",
  message: "Checking on-device Mandarin speech recognition…",
  transcript: "",
  canInstall: false,
  canCheck: false,
};

function resolveConstructor(): RecognitionConstructor | null {
  const scope: unknown = globalThis;
  if (scope === null || typeof scope !== "object") return null;
  const candidate =
    "SpeechRecognition" in scope
      ? scope.SpeechRecognition
      : "webkitSpeechRecognition" in scope
        ? scope.webkitSpeechRecognition
        : undefined;
  if (typeof candidate !== "function") return null;
  // DOM constructors are structurally compatible; lib.dom does not declare them.
  const ctor = candidate as RecognitionConstructor;
  return ctor;
}

function recognitionError(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access was blocked. Allow it in your browser settings to use speech recognition.";
    case "no-speech":
      return "No speech was detected. Try again and speak a little closer to the microphone.";
    case "audio-capture":
      return "No microphone was found on this device. You can still record yourself or self-rate.";
    case "network":
      return "On-device recognition reported a network error. Check your connection and try again.";
    case "language-not-supported":
      return "On-device Mandarin recognition is not supported here. Record yourself and self-rate instead.";
    case "aborted":
      return "";
    default:
      return "Speech recognition stopped unexpectedly. Try again or self-rate instead.";
  }
}

function installError(error: unknown): string {
  const name =
    error !== null && typeof error === "object" && "name" in error
      ? String(error.name)
      : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "The browser blocked the language pack download. Check this site's permissions and try again.";
  return "The language pack could not be installed. Check browser support, available storage, and your connection, then try again.";
}

export function createSpeechRecognition(
  notify: (state: RecognitionState) => void,
  deps: RecognitionDeps = {},
): SpeechRecognitionAdapter {
  const ctor = deps.ctor === undefined ? resolveConstructor() : deps.ctor;
  const lang = deps.lang ?? "zh-CN";
  const installTimeoutMs = Math.max(
    0,
    deps.installTimeoutMs ?? DEFAULT_INSTALL_TIMEOUT_MS,
  );
  let state: RecognitionState = ctor
    ? typeof ctor.available === "function"
      ? {
          status: "idle",
          message:
            "On-device recognition is optional. Check support before using it; checking neither records nor sends audio.",
          transcript: "",
          canInstall: false,
          canCheck: true,
        }
      : {
          status: "unsupported",
          message:
            "This browser only offers cloud speech recognition, which this app does not use. Record yourself and self-rate instead.",
          transcript: "",
          canInstall: false,
          canCheck: true,
        }
    : {
        status: "unsupported",
        message:
          "On-device speech recognition is not available in this browser. Record yourself and self-rate instead.",
        transcript: "",
        canInstall: false,
        canCheck: true,
      };
  let instance: BrowserRecognition | null = null;
  let generation = 0;
  let disposed = false;
  // A browser install cannot be cancelled. Keep a single in-flight attempt so
  // repeated clicks never start overlapping downloads.
  let installAttempt: Promise<void> | null = null;
  let cancelStall: (() => void) | null = null;
  let settleInstall: (() => void) | null = null;

  const update = (patch: Partial<RecognitionState>) => {
    state = { ...state, ...patch };
    notify(state);
  };
  const release = () => {
    if (!instance) return;
    try {
      instance.abort();
    } catch {
      // The engine may already be stopped.
    }
    instance = null;
  };

  async function check() {
    if (disposed) return;
    const token = ++generation;
    if (!ctor) {
      update({
        status: "unsupported",
        message:
          "On-device speech recognition is not available in this browser. Record yourself and self-rate instead.",
        transcript: "",
        canInstall: false,
        canCheck: true,
      });
      return;
    }
    if (typeof ctor.available !== "function") {
      update({
        status: "unsupported",
        message:
          "This browser only offers cloud speech recognition, which this app does not use. Record yourself and self-rate instead.",
        transcript: "",
        canInstall: false,
        canCheck: true,
      });
      return;
    }
    // An active engine owns the state; probing mid-listen would strand it.
    if (state.status === "recording") return;
    update(CHECKING);
    try {
      const availability = await ctor.available({
        langs: [lang],
        processLocally: true,
      });
      if (token !== generation || disposed) return;
      if (availability === "available") {
        update({
          status: "ready",
          message: "On-device recognition is ready. Audio stays on this device.",
          transcript: "",
          canInstall: false,
          canCheck: false,
        });
      } else if (availability === "downloading") {
        update({
          status: "downloading",
          message:
            "Your browser is downloading the on-device Mandarin language pack. This can take a while; check again when it has finished.",
          transcript: "",
          canInstall: false,
          canCheck: true,
        });
      } else if (availability === "downloadable") {
        const canInstall =
          typeof ctor.install === "function" && installAttempt === null;
        update({
          status: "language_pack_missing",
          message: canInstall
            ? "The on-device Mandarin language pack is not installed yet. Install it once in this browser to use recognition."
            : installAttempt
              ? "The browser is still working on the language pack installation. Check again in a moment."
              : "The on-device Mandarin language pack is not installed, and this browser cannot install it from this page. Update your browser and check again.",
          transcript: "",
          canInstall,
          canCheck: true,
        });
      } else {
        update({
          status: "unsupported",
          message:
            "This device does not offer on-device Mandarin recognition. Record yourself and self-rate instead.",
          transcript: "",
          canInstall: false,
          canCheck: true,
        });
      }
    } catch {
      if (token !== generation || disposed) return;
      update({
        status: "error",
        message:
          "The on-device recognition check failed. Try again later or self-rate instead.",
        transcript: "",
        canInstall: false,
        canCheck: true,
      });
    }
  }

  function install(): Promise<void> {
    if (disposed || !ctor) return Promise.resolve();
    const installPack = ctor.install;
    if (typeof installPack !== "function") return Promise.resolve();
    // Return the in-flight operation instead of starting a second download.
    if (installAttempt) return installAttempt;
    const token = ++generation;
    update({
      status: "installing",
      message:
        "Installing the on-device Mandarin language pack… This can take a while; you can keep practicing.",
      transcript: "",
      canInstall: false,
      canCheck: true,
    });
    const stallTimer = setTimeout(() => {
      if (token !== generation || disposed || installAttempt === null) return;
      // The browser gives no progress or cancellation. Expose an honest
      // "still working" state and let check() recover when it finishes; the
      // original installation is left running rather than duplicated.
      update({
        status: "downloading",
        message:
          "The browser has not finished installing the language pack. The installation may still be running and cannot be cancelled from this page; check again when it finishes.",
        transcript: "",
        canInstall: false,
        canCheck: true,
      });
    }, installTimeoutMs);
    cancelStall = () => clearTimeout(stallTimer);
    let settleAttempt!: () => void;
    const attempt = new Promise<void>((resolve) => {
      settleAttempt = resolve;
    });
    // Own the attempt before invoking the browser API: a synchronous throw
    // must not be overwritten by a later assignment to a settled promise.
    installAttempt = attempt;
    settleInstall = settleAttempt;
    let pending: Promise<boolean>;
    try {
      // Keep the constructor as the receiver; some implementations use `this`.
      pending = Promise.resolve(
        installPack.call(ctor, { langs: [lang], processLocally: true }),
      );
    } catch (error) {
      cancelStall?.();
      cancelStall = null;
      installAttempt = null;
      settleInstall = null;
      update({
        status: "error",
        message: installError(error),
        transcript: "",
        canInstall: true,
        canCheck: true,
      });
      settleAttempt();
      return attempt;
    }
    pending
      .then((result) => {
        if (disposed || token !== generation) return;
        if (result !== true) {
          update({
            status: "error",
            message:
              "The browser reported that the language pack was not installed. Check available storage and your connection, then try again.",
            transcript: "",
            canInstall: true,
            canCheck: true,
          });
          return;
        }
        return check();
      }, (error: unknown) => {
        if (disposed || token !== generation) return;
        update({
          status: "error",
          message: installError(error),
          transcript: "",
          canInstall: true,
          canCheck: true,
        });
      })
      .catch(() => {})
      .finally(() => {
        cancelStall?.();
        cancelStall = null;
        installAttempt = null;
        settleInstall = null;
        settleAttempt();
      });
    return attempt;
  }

  function start() {
    if (
      disposed ||
      !ctor ||
      (state.status !== "ready" && state.status !== "result")
    )
      return;
    generation++;
    release();
    let capture: BrowserRecognition;
    try {
      capture = new ctor();
    } catch {
      update({
        status: "error",
        message: "Speech recognition could not start. Self-rate or try again.",
        transcript: "",
        canInstall: false,
        canCheck: true,
      });
      return;
    }
    capture.lang = lang;
    capture.continuous = false;
    capture.interimResults = false;
    capture.maxAlternatives = 1;
    capture.processLocally = true;
    capture.onstart = () => {
      if (instance !== capture) return;
      update({
        status: "recording",
        message: "Listening… speak the expected sentence.",
        transcript: "",
        canInstall: false,
        canCheck: false,
      });
    };
    capture.onresult = (event) => {
      if (instance !== capture) return;
      const parts: string[] = [];
      for (let index = event.resultIndex ?? 0; index < event.results.length; index++) {
        const alternative = event.results[index]?.[0];
        if (alternative?.transcript) parts.push(alternative.transcript);
      }
      const transcript = parts.join(" ").trim();
      update({
        status: "result",
        transcript,
        message: transcript
          ? "Transcript ready. Edit it before comparing."
          : "No speech was recognized. Try again or self-rate.",
        canInstall: false,
        canCheck: false,
      });
    };
    capture.onerror = (event) => {
      if (instance !== capture) return;
      const message = recognitionError(event.error);
      if (!message) return;
      update({
        status: "error",
        message,
        transcript: "",
        canInstall: false,
        canCheck: true,
      });
    };
    capture.onend = () => {
      if (instance !== capture) return;
      instance = null;
      if (state.status === "recording")
        update({
          status: "ready",
          message: "No speech was recognized. Try again.",
          transcript: "",
          canInstall: false,
          canCheck: false,
        });
    };
    instance = capture;
    try {
      capture.start();
    } catch {
      release();
      update({
        status: "error",
        message: "Speech recognition could not start. Self-rate or try again.",
        transcript: "",
        canInstall: false,
        canCheck: true,
      });
    }
  }

  function stop() {
    if (!instance) return;
    try {
      instance.stop();
    } catch {
      instance = null;
    }
  }

  function dispose() {
    disposed = true;
    generation++;
    release();
    // Drop the watchdog and release any awaiting install() caller; the browser
    // download itself is left alone because this page cannot cancel it.
    cancelStall?.();
    cancelStall = null;
    installAttempt = null;
    const settle = settleInstall;
    settleInstall = null;
    settle?.();
  }

  // Never probe the device speech service on creation: some Chromium builds
  // terminate the renderer when the on-device service is missing. Checking is
  // an explicit learner action in the speaking form.
  notify(state);
  return { check, install, start, stop, dispose };
}
