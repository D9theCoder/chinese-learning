import { describe, expect, it } from "vitest";

import { encodeWav, isSilent, resample, transcriptionRate } from "@/lib/speech/pcm";

describe("resample", () => {
  it("returns the input when the rate already matches", () => {
    const samples = new Float32Array([0, 0.5, -0.5]);
    expect(resample(samples, transcriptionRate)).toBe(samples);
  });

  it("converts 48 kHz to 16 kHz keeping duration and a steady tone's level", () => {
    const from = 48_000;
    const tone = Float32Array.from({ length: from }, (_, index) => 0.5 * Math.sin((2 * Math.PI * 440 * index) / from));
    const out = resample(tone, from);
    expect(out.length).toBe(transcriptionRate);
    expect(Math.max(...out)).toBeGreaterThan(0.45);
    expect(Math.max(...out)).toBeLessThanOrEqual(0.5);
  });

  it("upsamples without producing NaN", () => {
    const out = resample(new Float32Array([0, 1, 0, -1]), 8_000);
    expect(out.length).toBe(8);
    expect(out.every(Number.isFinite)).toBe(true);
  });
});

describe("isSilent", () => {
  it("treats empty and near-zero audio as silence", () => {
    expect(isSilent(new Float32Array())).toBe(true);
    expect(isSilent(new Float32Array(1000).fill(0.001))).toBe(true);
  });

  it("detects speech-level audio", () => {
    expect(isSilent(new Float32Array(1000).fill(0.1))).toBe(false);
  });
});

describe("encodeWav", () => {
  it("writes a mono 16-bit PCM header and clamped samples", () => {
    const wav = encodeWav(new Float32Array([0, 1, -1, 2]));
    const view = new DataView(wav.buffer);
    const tag = (offset: number) => String.fromCharCode(...wav.subarray(offset, offset + 4));
    expect([tag(0), tag(8), tag(12), tag(36)]).toEqual(["RIFF", "WAVE", "fmt ", "data"]);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(transcriptionRate);
    expect(view.getUint32(40, true)).toBe(8);
    expect(wav.length).toBe(52);
    expect([44, 46, 48, 50].map((offset) => view.getInt16(offset, true))).toEqual([0, 32767, -32768, 32767]);
  });
});
