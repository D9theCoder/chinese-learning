/**
 * On-device speech recognition adapter. It refuses cloud-only engines: no
 * audio leaves the device, and microphone access starts only on demand.
 */
export type RecognitionStatus =
  | "idle"
  | "unsupported"
  | "checking"
  | "language_pack_missing"
  | "ready"
  | "recording"
  | "result"
  | "error";

export type RecognitionState = {
  status: RecognitionStatus;
  message: string;
  transcript: string;
  canInstall: boolean;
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
};

const CHECKING: RecognitionState = {
  status: "checking",
  message: "Checking on-device Mandarin speech recognition…",
  transcript: "",
  canInstall: false,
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

export function createSpeechRecognition(
  notify: (state: RecognitionState) => void,
  deps: RecognitionDeps = {},
): SpeechRecognitionAdapter {
  const ctor = deps.ctor === undefined ? resolveConstructor() : deps.ctor;
  const lang = deps.lang ?? "zh-CN";
  let state: RecognitionState = ctor
    ? typeof ctor.available === "function"
      ? {
          status: "idle",
          message:
            "On-device recognition is optional. Check support before using it; checking neither records nor sends audio.",
          transcript: "",
          canInstall: false,
        }
      : {
          status: "unsupported",
          message:
            "This browser only offers cloud speech recognition, which this app does not use. Record yourself and self-rate instead.",
          transcript: "",
          canInstall: false,
        }
    : {
        status: "unsupported",
        message:
          "On-device speech recognition is not available in this browser. Record yourself and self-rate instead.",
        transcript: "",
        canInstall: false,
      };
  let instance: BrowserRecognition | null = null;
  let generation = 0;
  let disposed = false;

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
    const token = ++generation;
    if (!ctor) {
      update({
        status: "unsupported",
        message:
          "On-device speech recognition is not available in this browser. Record yourself and self-rate instead.",
        canInstall: false,
      });
      return;
    }
    if (typeof ctor.available !== "function") {
      update({
        status: "unsupported",
        message:
          "This browser only offers cloud speech recognition, which this app does not use. Record yourself and self-rate instead.",
        canInstall: false,
      });
      return;
    }
    update({ ...CHECKING, transcript: "" });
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
          canInstall: false,
        });
      } else if (availability === "downloadable" || availability === "downloading") {
        update({
          status: "language_pack_missing",
          message:
            "The on-device Mandarin language pack is not installed yet. Install it once in this browser to use recognition.",
          canInstall: typeof ctor.install === "function",
        });
      } else {
        update({
          status: "unsupported",
          message:
            "This device does not offer on-device Mandarin recognition. Record yourself and self-rate instead.",
          canInstall: false,
        });
      }
    } catch {
      if (token !== generation || disposed) return;
      update({
        status: "error",
        message:
          "The on-device recognition check failed. Try again later or self-rate instead.",
        canInstall: false,
      });
    }
  }

  async function install() {
    if (!ctor || typeof ctor.install !== "function") return;
    update({ message: "Installing the on-device Mandarin language pack…", canInstall: false });
    try {
      await ctor.install({ langs: [lang], processLocally: true });
    } catch {
      if (disposed) return;
      update({
        status: "language_pack_missing",
        message:
          "The language pack could not be installed. Check browser support and try again.",
        canInstall: true,
      });
      return;
    }
    if (disposed) return;
    await check();
  }

  function start() {
    if (!ctor || state.status !== "ready") return;
    release();
    let capture: BrowserRecognition;
    try {
      capture = new ctor();
    } catch {
      update({
        status: "error",
        message: "Speech recognition could not start. Self-rate or try again.",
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
      });
    };
    capture.onerror = (event) => {
      if (instance !== capture) return;
      const message = recognitionError(event.error);
      if (!message) return;
      update({ status: "error", message, transcript: "" });
    };
    capture.onend = () => {
      if (instance !== capture) return;
      instance = null;
      if (state.status === "recording")
        update({ status: "ready", message: "No speech was recognized. Try again." });
    };
    instance = capture;
    try {
      capture.start();
    } catch {
      release();
      update({
        status: "error",
        message: "Speech recognition could not start. Self-rate or try again.",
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
  }

  // Never probe the device speech service on creation: some Chromium builds
  // terminate the renderer when the on-device service is missing. Checking is
  // an explicit learner action in the speaking form.
  notify(state);
  return { check, install, start, stop, dispose };
}
