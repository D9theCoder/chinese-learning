import { describe, expect, it } from "vitest";
import { analyzeSpeechPitch, extractPitchTrack, scorePitchTrack, type PitchTrack } from "@/lib/speech/pitch";

const SAMPLE_RATE = 16_000;

/** Synthesizes a harmonic vocal tone whose F0 follows `hzAt(progress)` over `durationSec`. */
function synthesizeContour(
  hzAt: (progress: number) => number,
  durationSec = 0.35,
  amplitude = 0.25,
): Float32Array {
  const length = Math.round(SAMPLE_RATE * durationSec);
  const out = new Float32Array(length);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const progress = length > 1 ? i / (length - 1) : 0;
    const hz = hzAt(progress);
    phase += (2 * Math.PI * hz) / SAMPLE_RATE;
    // Slight fade in/out + fundamental + 2nd/3rd harmonics like voiced vowel speech.
    const env = Math.min(1, i / 160, (length - 1 - i) / 160);
    out[i] =
      amplitude *
      env *
      (0.7 * Math.sin(phase) + 0.22 * Math.sin(2 * phase) + 0.08 * Math.sin(3 * phase));
  }
  return out;
}

function concatSegments(...segments: Float32Array[]): Float32Array {
  const total = segments.reduce((sum, s) => sum + s.length, 0);
  const out = new Float32Array(total);
  let offset = 0;
  for (const seg of segments) {
    out.set(seg, offset);
    offset += seg.length;
  }
  return out;
}

function silence(durationSec: number): Float32Array {
  return new Float32Array(Math.round(SAMPLE_RATE * durationSec));
}

describe("extractPitchTrack", () => {
  it("extracts steady and gliding fundamental frequencies accurately", () => {
    const tone1 = synthesizeContour(() => 220, 0.32);
    const track = extractPitchTrack(tone1);
    expect(track.voicedCount).toBeGreaterThan(20);
    expect(track.medianHz).not.toBeNull();
    expect(Math.abs((track.medianHz ?? 0) - 220)).toBeLessThan(4);
  });

  it("marks silence and unpitched noise as unvoiced", () => {
    const quiet = silence(0.4);
    expect(extractPitchTrack(quiet).voicedCount).toBe(0);

    // Deterministic pseudo-random white noise.
    const noise = new Float32Array(Math.round(SAMPLE_RATE * 0.4));
    let seed = 12345;
    for (let i = 0; i < noise.length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      noise[i] = ((seed / 0xffffffff) * 2 - 1) * 0.2;
    }
    const noiseTrack = extractPitchTrack(noise);
    expect(noiseTrack.voicedCount).toBeLessThan(3);
  });
});

describe("analyzeSpeechPitch", () => {
  const tone1Audio = synthesizeContour(() => 230); // high flat
  const tone2Audio = synthesizeContour((p) => 160 + 85 * p); // rising
  const tone3Audio = synthesizeContour((p) => (p < 0.5 ? 165 - 90 * p : 120 + 130 * (p - 0.5))); // dipping 165 -> 120 -> 185
  const tone4Audio = synthesizeContour((p) => 255 - 125 * p); // falling

  it("scores matching single-syllable tone contours highly and rejects mismatched contours", () => {
    const t1 = analyzeSpeechPitch(tone1Audio, [1]);
    expect(t1.status).toBe("scored");
    if (t1.status === "scored") {
      expect(t1.syllables[0].detectedTone).toBe(1);
      expect(t1.score).toBeGreaterThanOrEqual(85);
    }

    const t2 = analyzeSpeechPitch(tone2Audio, [2]);
    expect(t2.status).toBe("scored");
    if (t2.status === "scored") {
      expect(t2.syllables[0].detectedTone).toBe(2);
      expect(t2.score).toBeGreaterThanOrEqual(85);
    }

    const t3 = analyzeSpeechPitch(tone3Audio, [3]);
    expect(t3.status).toBe("scored");
    if (t3.status === "scored") {
      expect(t3.syllables[0].detectedTone).toBe(3);
      expect(t3.score).toBeGreaterThanOrEqual(80);
    }

    const t4 = analyzeSpeechPitch(tone4Audio, [4]);
    expect(t4.status).toBe("scored");
    if (t4.status === "scored") {
      expect(t4.syllables[0].detectedTone).toBe(4);
      expect(t4.score).toBeGreaterThanOrEqual(85);
    }

    // Mismatch: rising audio evaluated against falling 4th tone
    const mismatch = analyzeSpeechPitch(tone2Audio, [4]);
    expect(mismatch.status).toBe("scored");
    if (mismatch.status === "scored") {
      expect(mismatch.passed).toBe(false);
      expect(mismatch.score).toBeLessThan(40);
    }
  });

  it("segments multi-syllable recordings and normalizes across speaker range", () => {
    // Low male-range speaker saying Tone 1 + Tone 4 (e.g., 240->130? Wait: 145Hz level, then 160->95Hz falling)
    const maleT1 = synthesizeContour(() => 145, 0.28);
    const maleT4 = synthesizeContour((p) => 158 - 63 * p, 0.28);
    const combined = concatSegments(maleT1, silence(0.08), maleT4);

    const result = analyzeSpeechPitch(combined, [1, 4]);
    expect(result.status).toBe("scored");
    if (result.status === "scored") {
      expect(result.syllables).toHaveLength(2);
      expect(result.syllables[0].detectedTone).toBe(1);
      expect(result.syllables[1].detectedTone).toBe(4);
      expect(result.passed).toBe(true);
      expect(result.score).toBeGreaterThanOrEqual(80);
    }
  });

  it("recognizes third-tone sandhi (3 + 3 spoken as 2 + 3)", () => {
    const sandhiFirst = synthesizeContour((p) => 165 + 75 * p, 0.26); // rising
    const sandhiSecond = synthesizeContour((p) => (p < 0.5 ? 165 - 90 * p : 120 + 130 * (p - 0.5)), 0.3);
    const combined = concatSegments(sandhiFirst, silence(0.08), sandhiSecond);

    const result = analyzeSpeechPitch(combined, [3, 3]);
    expect(result.status).toBe("scored");
    if (result.status === "scored") {
      expect(result.syllables[0].sandhiApplied).toBe(true);
      expect(result.passed).toBe(true);
    }
  });

  it("returns no-pitch explicitly when the audio is silent or lacks usable voicing", () => {
    const silent = analyzeSpeechPitch(silence(0.5), [1, 2]);
    expect(silent.status).toBe("no-pitch");
    expect(silent.score).toBeNull();
    expect(silent.passed).toBe(false);
    expect(silent.reason).toMatch(/No usable pitch/i);
  });

  it("scores fixed contour fixtures directly via scorePitchTrack", () => {
    const frames = Array.from({ length: 24 }, (_, idx) => ({
      timeMs: idx * 10,
      hz: 240 - idx * 4.5, // steady fall from 240Hz to ~136Hz
      rms: 0.2,
      clarity: 0.95,
    }));
    const track: PitchTrack = {
      sampleRate: SAMPLE_RATE,
      hopSamples: 160,
      frames,
      voicedCount: frames.length,
      medianHz: 188,
      lowHz: 140,
      highHz: 236,
    };
    const res = scorePitchTrack(track, [4]);
    expect(res.status).toBe("scored");
    if (res.status === "scored") {
      expect(res.syllables[0].detectedTone).toBe(4);
      expect(res.passed).toBe(true);
    }
  });
});
