/** Microphone capture shared by speaking practice and tutor dictation. */
export type CaptureDeps = {
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  Recorder?: typeof MediaRecorder;
};

export type Capture = {
  /** Ends the recording and resolves with the audio. */
  stop(): Promise<Blob>;
  /** Ends the recording and drops the audio. */
  cancel(): void;
};

const preferredTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];

export function canCaptureAudio() {
  return typeof MediaRecorder !== "undefined" && typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

/** Starts recording; stops by itself after `maxMs` when given. Rejects with the browser's
 * own error (for example NotAllowedError) when the microphone cannot start. */
export async function startCapture(deps: CaptureDeps = {}, maxMs?: number): Promise<Capture> {
  const getUserMedia = deps.getUserMedia ?? navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  const Recorder = deps.Recorder ?? MediaRecorder;
  const stream = await getUserMedia({ audio: true });
  const type = preferredTypes.find((candidate) => Recorder.isTypeSupported?.(candidate));
  const recorder = new Recorder(stream, type ? { mimeType: type } : undefined);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  const release = () => stream.getTracks().forEach((track) => track.stop());
  const finished = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      release();
      resolve(new Blob(chunks, { type: recorder.mimeType || type || "audio/webm" }));
    };
  });
  recorder.start();
  const timer = maxMs ? setTimeout(() => recorder.state === "recording" && recorder.stop(), maxMs) : undefined;
  return {
    async stop() {
      clearTimeout(timer);
      if (recorder.state !== "inactive") recorder.stop();
      return finished;
    },
    cancel() {
      clearTimeout(timer);
      recorder.onstop = release;
      try {
        if (recorder.state !== "inactive") recorder.stop();
        else release();
      } catch {
        release();
      }
    },
  };
}
