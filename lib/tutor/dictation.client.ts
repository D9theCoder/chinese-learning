import { encodeWav, canCapturePcm, isSilent, startPcmCapture, type PcmCapture } from "@/lib/speech/pcm";
import type { WhisperReply, WhisperRequest } from "./whisper.worker";

/** Voice input for the tutor composer. One pipeline for every browser: record raw audio,
 * then transcribe it with the provider when it offers transcription, and with Whisper
 * running on this device otherwise. The language is detected, never chosen. */
export type DictationProgress = { phase: "loading"; fraction: number } | { phase: "transcribing" };

export type Transcriber = (wav: Uint8Array) => Promise<string>;

export function canDictate() {
  return canCapturePcm();
}

export class DictationError extends Error {}

let worker: Worker | null = null;
let nextId = 0;
const waiting = new Map<number, { resolve(reply: WhisperReply): void; progress?(fraction: number): void }>();

function whisper() {
  if (worker) return worker;
  worker = new Worker(new URL("./whisper.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (event: MessageEvent<WhisperReply>) => {
    const reply = event.data;
    const entry = waiting.get(reply.id);
    if (!entry) return;
    if (reply.type === "progress") {
      entry.progress?.(reply.total ? reply.loaded / reply.total : 0);
      return;
    }
    waiting.delete(reply.id);
    entry.resolve(reply);
  };
  worker.onerror = () => {
    for (const entry of waiting.values()) entry.resolve({ id: -1, type: "error", message: "The speech model could not start." });
    waiting.clear();
    worker = null;
  };
  return worker;
}

function ask(request: Omit<WhisperRequest, "id">, progress?: (fraction: number) => void) {
  const id = nextId++;
  return new Promise<WhisperReply>((resolve) => {
    waiting.set(id, { resolve, progress });
    whisper().postMessage({ ...request, id });
  });
}

/** Starts fetching the on-device model in the background so the first dictation is quick. */
export function warmUpLocalModel() {
  if (typeof Worker === "undefined") return;
  void ask({ warm: true });
}

export async function transcribeLocally(samples: Float32Array, progress: (fraction: number) => void) {
  const reply = await ask({ samples }, progress);
  if (reply.type === "error") throw new DictationError(reply.message);
  return reply.type === "text" ? reply.text : "";
}

export type Dictation = {
  level(): number;
  /** Ends the recording and resolves with the text, or "" when nothing was said. */
  finish(onProgress: (progress: DictationProgress) => void): Promise<string>;
  cancel(): void;
};

/** `remote` is tried first when given; if it fails, the on-device model takes over. */
export async function startDictation(remote?: Transcriber): Promise<Dictation> {
  const capture: PcmCapture = await startPcmCapture();
  // Begin downloading the model while the learner is still speaking.
  if (!remote) warmUpLocalModel();
  return {
    level: capture.level,
    cancel: capture.cancel,
    async finish(onProgress) {
      const clip = await capture.stop();
      if (clip.seconds < 0.4 || isSilent(clip.samples)) return "";
      onProgress({ phase: "transcribing" });
      if (remote) {
        try {
          return (await remote(encodeWav(clip.samples))).trim();
        } catch {
          // The provider has no transcription endpoint, or is unreachable: use the model on this device.
        }
      }
      // Progress events only arrive while the model downloads, so a cached model goes straight to transcribing.
      return transcribeLocally(clip.samples, (fraction) => onProgress(fraction < 1 ? { phase: "loading", fraction } : { phase: "transcribing" }));
    },
  };
}

export function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(binary);
}
