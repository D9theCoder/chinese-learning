import { canCaptureAudio, startCapture } from "@/lib/speech/capture";

/** Voice input for the tutor composer. Browsers with speech recognition
 * transcribe live; others record a short clip for the provider to transcribe. */
export type DictationLanguage = "zh-CN" | "en-US" | "id-ID";

type RecognitionAlternative = { transcript: string };
type RecognitionResult = { isFinal: boolean; length: number; [index: number]: RecognitionAlternative };
type RecognitionEvent = { resultIndex: number; results: { length: number; [index: number]: RecognitionResult } };
type BrowserRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionConstructor = new () => BrowserRecognition;

function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

export function canDictateLive() {
  return recognitionConstructor() !== null;
}

/** Brave exposes `navigator.brave` and cannot reach the speech service that live recognition uses, so it always fails there. */
export function isBraveBrowser() {
  return typeof navigator !== "undefined" && "brave" in navigator;
}

export const canRecordAudio = canCaptureAudio;

const dictationErrors: Record<string, string> = {
  "not-allowed": "Microphone access is blocked. Allow it in the browser's site settings.",
  "service-not-allowed": "Speech recognition is turned off in this browser.",
  "audio-capture": "No microphone was found.",
  network: "Speech recognition needs a connection in this browser.",
  "language-not-supported": "This browser cannot recognize the chosen language.",
};

export type LiveDictation = { stop(): void; cancel(): void };

/** Streams recognized speech: `onText(final, interim)` receives the
 * finished transcript so far and the words still being recognized. */
export function startLiveDictation(
  language: DictationLanguage,
  handlers: { onText(final: string, interim: string): void; onEnd(): void; onError(message: string, code: string): void },
): LiveDictation {
  const Recognition = recognitionConstructor();
  if (!Recognition) throw new Error("unsupported");
  const recognition = new Recognition();
  recognition.lang = language;
  recognition.continuous = true;
  recognition.interimResults = true;
  let finalText = "";
  recognition.onresult = (event) => {
    let interim = "";
    for (let index = event.resultIndex; index < event.results.length; index++) {
      const result = event.results[index];
      const transcript = result[0]?.transcript ?? "";
      if (result.isFinal) finalText += transcript;
      else interim += transcript;
    }
    handlers.onText(finalText, interim);
  };
  recognition.onerror = (event) => {
    if (event.error === "aborted" || event.error === "no-speech") return;
    handlers.onError(dictationErrors[event.error] ?? "Speech recognition stopped unexpectedly.", event.error);
  };
  recognition.onend = () => handlers.onEnd();
  recognition.start();
  return { stop: () => recognition.stop(), cancel: () => recognition.abort() };
}

export type AudioClip = { data: string; mediaType: string };
export type ClipRecorder = { stop(): Promise<AudioClip>; cancel(): void };

export async function startClipRecorder(maxMs = 60_000): Promise<ClipRecorder> {
  const capture = await startCapture({}, maxMs);
  return {
    async stop() {
      const blob = await capture.stop();
      const buffer = new Uint8Array(await blob.arrayBuffer());
      let binary = "";
      for (let index = 0; index < buffer.length; index += 0x8000) {
        binary += String.fromCharCode(...buffer.subarray(index, index + 0x8000));
      }
      return { data: btoa(binary), mediaType: blob.type };
    },
    cancel: capture.cancel,
  };
}
