/** Raw microphone capture. Reads PCM samples directly, so the result never depends on which
 * container (webm, mp4, ogg) a browser's MediaRecorder happens to produce. */
export const transcriptionRate = 16_000;

export type PcmRecording = {
  /** Mono samples at `transcriptionRate`. */
  samples: Float32Array;
  seconds: number;
};

export type PcmCapture = {
  /** Smoothed input level from 0 to 1, for a level meter. */
  level(): number;
  stop(): Promise<PcmRecording>;
  cancel(): void;
};

export function canCapturePcm() {
  return (
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof AudioContext !== "undefined" &&
    typeof AudioWorkletNode !== "undefined"
  );
}

const workletSource = `
class Tap extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) this.port.postMessage(channel.slice(0));
    return true;
  }
}
registerProcessor("pcm-tap", Tap);
`;

/** Linear-interpolation resampler; speech survives it fine and it avoids a worker round-trip. */
export function resample(samples: Float32Array, from: number, to = transcriptionRate): Float32Array {
  if (from === to) return samples;
  const length = Math.max(1, Math.round((samples.length * to) / from));
  const out = new Float32Array(length);
  const ratio = from / to;
  // Average over the source window when downsampling, so high frequencies do not alias.
  const window = Math.max(1, Math.floor(ratio));
  for (let index = 0; index < length; index++) {
    const position = index * ratio;
    const base = Math.floor(position);
    if (window === 1) {
      const next = Math.min(base + 1, samples.length - 1);
      out[index] = samples[base] + (samples[next] - samples[base]) * (position - base);
    } else {
      let sum = 0;
      let count = 0;
      for (let offset = 0; offset < window && base + offset < samples.length; offset++, count++) sum += samples[base + offset];
      out[index] = count ? sum / count : 0;
    }
  }
  return out;
}

/** Starts recording; rejects with the browser's own error (for example NotAllowedError). Stops by itself after `maxMs`. */
export async function startPcmCapture(maxMs = 120_000): Promise<PcmCapture> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  let context: AudioContext | null = null;
  let url = "";
  try {
    context = new AudioContext();
    url = URL.createObjectURL(new Blob([workletSource], { type: "application/javascript" }));
    await context.audioWorklet.addModule(url);
    // Some browsers start the context suspended until it is resumed from a gesture handler.
    await context.resume();
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    void context?.close();
    throw error;
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
  const audio = context;
  const source = audio.createMediaStreamSource(stream);
  const tap = new AudioWorkletNode(audio, "pcm-tap", { numberOfInputs: 1, numberOfOutputs: 0 });
  const chunks: Float32Array[] = [];
  let level = 0;
  tap.port.onmessage = (event: MessageEvent<Float32Array>) => {
    chunks.push(event.data);
    let peak = 0;
    for (let index = 0; index < event.data.length; index += 8) peak = Math.max(peak, Math.abs(event.data[index]));
    level = Math.max(peak, level * 0.85);
  };
  source.connect(tap);

  let finished = false;
  const release = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    tap.port.onmessage = null;
    source.disconnect();
    stream.getTracks().forEach((track) => track.stop());
    void audio.close();
  };
  const timer = setTimeout(release, maxMs);
  return {
    level: () => level,
    async stop() {
      const rate = audio.sampleRate;
      release();
      const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const merged = new Float32Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.length;
      }
      return { samples: resample(merged, rate), seconds: total / rate };
    },
    cancel: release,
  };
}

/** Mean absolute level over the clip, to reject silence before spending a transcription on it. */
export function isSilent(samples: Float32Array, threshold = 0.004) {
  if (!samples.length) return true;
  let sum = 0;
  for (let index = 0; index < samples.length; index++) sum += Math.abs(samples[index]);
  return sum / samples.length < threshold;
}

/** 16-bit mono WAV, which every transcription API accepts. */
export function encodeWav(samples: Float32Array, rate = transcriptionRate): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let index = 0; index < samples.length; index++) {
    const value = Math.max(-1, Math.min(1, samples[index]));
    view.setInt16(44 + index * 2, value < 0 ? value * 0x8000 : value * 0x7fff, true);
  }
  return bytes;
}
