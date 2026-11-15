import { canCapturePcm } from "./pcm";

export type SpeechCapability = {
  available: boolean;
  canRecordAudio: boolean;
  hasRecognitionApi: boolean;
  reason: string | null;
};

/**
 * Passive capability check for speaking tests ("Say it").
 * Never invokes `SpeechRecognition.available()` or `getUserMedia()` on page load,
 * preventing Chromium renderer crashes and avoiding unprompted microphone prompts.
 */
export function checkSpeechCapability(): SpeechCapability {
  const canRecordAudio = canCapturePcm();
  const scope: unknown = typeof globalThis !== "undefined" ? globalThis : null;
  const candidate =
    scope !== null && typeof scope === "object"
      ? "SpeechRecognition" in scope
        ? (scope as { SpeechRecognition?: unknown }).SpeechRecognition
        : "webkitSpeechRecognition" in scope
          ? (scope as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
          : undefined
      : undefined;

  const hasRecognitionApi =
    typeof candidate === "function" &&
    typeof (candidate as { available?: unknown }).available === "function";

  const secure = typeof window === "undefined" || window.isSecureContext !== false;

  if (!secure) {
    return {
      available: false,
      canRecordAudio: false,
      hasRecognitionApi,
      reason: "Microphone access requires a secure (HTTPS) connection.",
    };
  }
  if (!canRecordAudio && !hasRecognitionApi) {
    return {
      available: false,
      canRecordAudio,
      hasRecognitionApi,
      reason: "Microphone recording and on-device speech recognition are not available in this browser.",
    };
  }
  if (!canRecordAudio) {
    return {
      available: false,
      canRecordAudio,
      hasRecognitionApi,
      reason: "Microphone recording is not available in this browser.",
    };
  }
  if (!hasRecognitionApi) {
    return {
      available: false,
      canRecordAudio,
      hasRecognitionApi,
      reason: "On-device Mandarin speech recognition is not available in this browser.",
    };
  }

  return {
    available: true,
    canRecordAudio: true,
    hasRecognitionApi: true,
    reason: null,
  };
}
