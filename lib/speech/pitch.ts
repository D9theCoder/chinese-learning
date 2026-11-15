import type { Tone } from "@/lib/quiz/tones";
import { transcriptionRate } from "./pcm";

export type PitchFrame = {
  timeMs: number;
  hz: number | null;
  rms: number;
  clarity: number;
};

export type PitchTrack = {
  sampleRate: number;
  hopSamples: number;
  frames: PitchFrame[];
  voicedCount: number;
  medianHz: number | null;
  lowHz: number | null;
  highHz: number | null;
};

export type PitchExtractOptions = {
  sampleRate?: number;
  frameSamples?: number;
  hopSamples?: number;
  minHz?: number;
  maxHz?: number;
  minRms?: number;
  yinThreshold?: number;
};

export type ToneShapeMatch = "match" | "close" | "mismatch" | "unvoiced";

export type SyllableToneScore = {
  index: number;
  expectedTone: Tone;
  detectedTone: Tone | null;
  shapeMatch: ToneShapeMatch;
  score: number | null;
  /** Semitone shift from start third to final third of the syllable. */
  deltaSemitones: number | null;
  /** How far the middle dips below the endpoints, in semitones. */
  dipSemitones: number | null;
  /** Mean pitch in semitones relative to the speaker's median F0. */
  meanSemitones: number | null;
  voicedFrames: number;
  sandhiApplied: boolean;
};

export type PitchAnalysisResult =
  | {
      signal: "pitch";
      label: "Tone pitch contour";
      status: "no-pitch";
      reason: string;
      score: null;
      passed: false;
      expectedTones: Tone[];
      syllables: [];
      track: PitchTrack;
    }
  | {
      signal: "pitch";
      label: "Tone pitch contour";
      status: "scored";
      reason: string | null;
      score: number;
      passed: boolean;
      expectedTones: Tone[];
      syllables: SyllableToneScore[];
      track: PitchTrack;
    };

const DEFAULT_MIN_VOICED_FRAMES = 5;
const DEFAULT_PITCH_PASS_SCORE = 60;

function median(values: readonly number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function quantile(sorted: readonly number[], q: number): number {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const lower = Math.floor(pos);
  const upper = Math.min(sorted.length - 1, lower + 1);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (pos - lower);
}

/**
 * Extracts a fundamental-frequency (F0) contour from mono PCM audio using the YIN
 * cumulative mean normalized difference algorithm, returning `null` for silent or unvoiced frames.
 */
export function extractPitchTrack(
  samples: Float32Array,
  options: PitchExtractOptions = {},
): PitchTrack {
  const sampleRate = options.sampleRate ?? transcriptionRate;
  const frameSamples = options.frameSamples ?? Math.round(sampleRate * 0.04); // 40ms
  const hopSamples = options.hopSamples ?? Math.round(sampleRate * 0.01); // 10ms
  const minHz = options.minHz ?? 70;
  const maxHz = options.maxHz ?? 450;
  const minRms = options.minRms ?? 0.008;
  const yinThreshold = options.yinThreshold ?? 0.2;

  const maxLag = Math.min(Math.floor(frameSamples / 2), Math.ceil(sampleRate / minHz));
  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  const windowSize = frameSamples - maxLag;

  if (samples.length < frameSamples || windowSize <= 0 || minLag >= maxLag) {
    return {
      sampleRate,
      hopSamples,
      frames: [],
      voicedCount: 0,
      medianHz: null,
      lowHz: null,
      highHz: null,
    };
  }

  const rawFrames: PitchFrame[] = [];
  const diff = new Float32Array(maxLag + 1);
  const cmndf = new Float32Array(maxLag + 1);

  for (let start = 0; start + frameSamples <= samples.length; start += hopSamples) {
    let energy = 0;
    for (let i = 0; i < frameSamples; i++) {
      const sample = samples[start + i];
      energy += sample * sample;
    }
    const rms = Math.sqrt(energy / frameSamples);
    const timeMs = (start / sampleRate) * 1000;

    if (rms < minRms) {
      rawFrames.push({ timeMs, hz: null, rms, clarity: 0 });
      continue;
    }

    diff[0] = 0;
    for (let tau = 1; tau <= maxLag; tau++) {
      let sum = 0;
      for (let j = 0; j < windowSize; j++) {
        const delta = samples[start + j] - samples[start + j + tau];
        sum += delta * delta;
      }
      diff[tau] = sum;
    }

    cmndf[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau <= maxLag; tau++) {
      runningSum += diff[tau];
      cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
    }

    let chosenTau = -1;
    for (let tau = minLag; tau <= maxLag; tau++) {
      if (cmndf[tau] < yinThreshold) {
        while (tau + 1 <= maxLag && cmndf[tau + 1] < cmndf[tau]) {
          tau += 1;
        }
        chosenTau = tau;
        break;
      }
    }

    if (chosenTau === -1) {
      rawFrames.push({ timeMs, hz: null, rms, clarity: 0 });
      continue;
    }

    // Parabolic interpolation around the chosen lag for sub-sample precision.
    let betterTau = chosenTau;
    if (chosenTau > 1 && chosenTau < maxLag) {
      const s0 = cmndf[chosenTau - 1];
      const s1 = cmndf[chosenTau];
      const s2 = cmndf[chosenTau + 1];
      const denom = 2 * (2 * s1 - s2 - s0);
      if (Math.abs(denom) > 1e-9) {
        betterTau = chosenTau + (s2 - s0) / denom;
      }
    }

    const hz = sampleRate / betterTau;
    const clarity = Math.max(0, Math.min(1, 1 - cmndf[chosenTau]));
    if (hz >= minHz && hz <= maxHz) {
      rawFrames.push({ timeMs, hz, rms, clarity });
    } else {
      rawFrames.push({ timeMs, hz: null, rms, clarity: 0 });
    }
  }

  // 3-point median smoothing across neighboring voiced frames suppresses single-frame octave glitches.
  const frames = rawFrames.map((frame, index) => {
    if (frame.hz === null) return frame;
    const window: number[] = [];
    for (let offset = -1; offset <= 1; offset++) {
      const neighbor = rawFrames[index + offset];
      if (neighbor?.hz !== null && neighbor?.hz !== undefined) {
        window.push(neighbor.hz);
      }
    }
    return window.length === 3 ? { ...frame, hz: median(window) } : frame;
  });

  const voicedHz = frames
    .map((f) => f.hz)
    .filter((hz): hz is number => hz !== null)
    .sort((a, b) => a - b);

  return {
    sampleRate,
    hopSamples,
    frames,
    voicedCount: voicedHz.length,
    medianHz: voicedHz.length ? median(voicedHz) : null,
    lowHz: voicedHz.length ? quantile(voicedHz, 0.05) : null,
    highHz: voicedHz.length ? quantile(voicedHz, 0.95) : null,
  };
}

/** Splits voiced frame indices into syllable buckets using silence gaps when they match count, else equal voiced buckets. */
function segmentSyllableFrames(frames: readonly PitchFrame[], count: number): PitchFrame[][] {
  const voiced = frames.filter((f) => f.hz !== null);
  if (count <= 1) return [voiced];

  // Look for voiced islands separated by >= 3 unvoiced frames (~30ms).
  const islands: PitchFrame[][] = [];
  let current: PitchFrame[] = [];
  let gap = 0;

  for (const frame of frames) {
    if (frame.hz !== null) {
      if (gap >= 3 && current.length > 0) {
        islands.push(current);
        current = [];
      }
      gap = 0;
      current.push(frame);
    } else if (current.length > 0) {
      gap += 1;
    }
  }
  if (current.length > 0) islands.push(current);

  const nonTrivialIslands = islands.filter((island) => island.length >= 3);
  if (nonTrivialIslands.length === count) {
    return nonTrivialIslands;
  }

  // Fallback: partition voiced frames evenly in sequence across expected syllables.
  const buckets: PitchFrame[][] = [];
  for (let idx = 0; idx < count; idx++) {
    const from = Math.floor((idx * voiced.length) / count);
    const to = Math.floor(((idx + 1) * voiced.length) / count);
    buckets.push(voiced.slice(from, to));
  }
  return buckets;
}

type ContourStats = {
  delta: number;
  dip: number;
  meanSt: number;
  rangeSt: number;
  s1: number;
  s2: number;
  s3: number;
};

function measureContour(semitones: readonly number[]): ContourStats {
  const n = semitones.length;
  const third = Math.max(1, Math.floor(n / 3));
  const startSlice = semitones.slice(0, third);
  const midSlice = semitones.slice(third, Math.max(third + 1, n - third));
  const endSlice = semitones.slice(Math.max(1, n - third));

  const s1 = median(startSlice);
  const s2 = median(midSlice);
  const s3 = median(endSlice);
  const minMid = Math.min(...midSlice);
  const delta = s3 - s1;
  const dip = Math.min(s1, s3) - minMid;
  const meanSt = semitones.reduce((sum, v) => sum + v, 0) / n;
  const rangeSt = Math.max(...semitones) - Math.min(...semitones);

  return { delta, dip, meanSt, rangeSt, s1, s2, s3 };
}

function classifyContour(stats: ContourStats, multiSyllable: boolean): Tone {
  if (stats.dip >= 1.5) return 3;
  if (stats.delta >= 2.0 && stats.dip < 1.8) return 2;
  if (stats.delta <= -2.0) return 4;
  if (multiSyllable && stats.meanSt <= -1.8 && Math.abs(stats.delta) < 2.0) return 3;
  if (multiSyllable && stats.meanSt < -0.7 && stats.rangeSt < 2.2) return 5;
  return 1;
}

function scoreExpectedTone(
  expected: Tone,
  stats: ContourStats,
  multiSyllable: boolean,
  nextExpected?: Tone,
): { score: number; sandhiApplied: boolean } {
  const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

  // Third-tone sandhi: two 3rd tones in a row are spoken as 2nd + 3rd.
  if (expected === 3 && nextExpected === 3 && stats.delta >= 2.0) {
    const risingScore = 100 - Math.max(0, 3.5 - stats.delta) * 14 - Math.max(0, stats.dip - 1.5) * 10;
    return { score: clamp(risingScore), sandhiApplied: true };
  }

  switch (expected) {
    case 1: {
      // High and level: penalize large pitch movement, dips, and sitting far below speaker median.
      const slopePenalty = Math.max(0, Math.abs(stats.delta) - 1.0) * 15;
      const spreadPenalty = Math.max(0, stats.rangeSt - 2.2) * 10;
      const lowPenalty = multiSyllable ? Math.max(0, -0.5 - stats.meanSt) * 14 : 0;
      return { score: clamp(100 - slopePenalty - spreadPenalty - lowPenalty), sandhiApplied: false };
    }
    case 2: {
      // Rising contour: reward positive delta >= 2.5 st, penalize flat or falling contours.
      if (stats.delta <= 0) {
        return { score: clamp(30 + stats.delta * 8), sandhiApplied: false };
      }
      const riseScore = Math.min(100, 50 + stats.delta * 12);
      const dipPenalty = Math.max(0, stats.dip - 1.5) * 12;
      return { score: clamp(riseScore - dipPenalty), sandhiApplied: false };
    }
    case 3: {
      // Dipping full 3rd tone, or low half-3rd tone in multi-syllable words.
      const fullDipScore = stats.dip >= 1.2 ? Math.min(100, 62 + stats.dip * 14) : 0;
      const lowHalfThirdScore =
        multiSyllable && stats.delta < 2.0
          ? clamp(82 - Math.max(0, stats.meanSt + 0.5) * 18 - Math.max(0, Math.abs(stats.delta) - 1.8) * 10)
          : 0;
      const raw = Math.max(fullDipScore, lowHalfThirdScore);
      if (raw > 0) return { score: clamp(raw), sandhiApplied: false };
      // Slight penalty if purely rising or strongly falling without dipping.
      return { score: clamp(45 - Math.abs(stats.delta) * 5), sandhiApplied: false };
    }
    case 4: {
      // High falling contour: reward negative delta <= -2.5 st, penalize rising or flat.
      if (stats.delta >= 0) {
        return { score: clamp(30 - stats.delta * 8), sandhiApplied: false };
      }
      const drop = -stats.delta;
      const fallScore = Math.min(100, 50 + drop * 12);
      return { score: clamp(fallScore), sandhiApplied: false };
    }
    case 5: {
      // Neutral tone: light, short, and not strongly rising or dipping.
      const slopePenalty = Math.max(0, Math.abs(stats.delta) - 2.0) * 12;
      const highPenalty = multiSyllable ? Math.max(0, stats.meanSt - 0.5) * 14 : 0;
      return { score: clamp(92 - slopePenalty - highPenalty), sandhiApplied: false };
    }
  }
}

/**
 * Scores a precomputed pitch track against expected Mandarin tones, normalizing F0 to the speaker's range.
 */
export function scorePitchTrack(
  track: PitchTrack,
  expectedTones: readonly Tone[],
  options: { minVoicedFrames?: number; passThreshold?: number } = {},
): PitchAnalysisResult {
  const minVoicedFrames = options.minVoicedFrames ?? DEFAULT_MIN_VOICED_FRAMES;
  const passThreshold = options.passThreshold ?? DEFAULT_PITCH_PASS_SCORE;

  if (!expectedTones.length || track.voicedCount < minVoicedFrames || track.medianHz === null) {
    return {
      signal: "pitch",
      label: "Tone pitch contour",
      status: "no-pitch",
      reason: "No usable pitch signal was detected in the recording.",
      score: null,
      passed: false,
      expectedTones: [...expectedTones],
      syllables: [],
      track,
    };
  }

  const refHz = track.medianHz;
  const buckets = segmentSyllableFrames(track.frames, expectedTones.length);
  const multiSyllable = expectedTones.length > 1;

  const syllables: SyllableToneScore[] = expectedTones.map((expectedTone, index) => {
    const bucket = buckets[index] ?? [];
    const hzValues = bucket.map((f) => f.hz).filter((hz): hz is number => hz !== null);
    if (hzValues.length < 3) {
      return {
        index,
        expectedTone,
        detectedTone: null,
        shapeMatch: "unvoiced",
        score: null,
        deltaSemitones: null,
        dipSemitones: null,
        meanSemitones: null,
        voicedFrames: hzValues.length,
        sandhiApplied: false,
      };
    }

    const semitones = hzValues.map((hz) => 12 * Math.log2(hz / refHz));
    const stats = measureContour(semitones);
    const detectedTone = classifyContour(stats, multiSyllable);
    const { score, sandhiApplied } = scoreExpectedTone(
      expectedTone,
      stats,
      multiSyllable,
      expectedTones[index + 1],
    );
    const shapeMatch: ToneShapeMatch =
      score >= 70 ? "match" : score >= 45 ? "close" : "mismatch";

    return {
      index,
      expectedTone,
      detectedTone,
      shapeMatch,
      score,
      deltaSemitones: Math.round(stats.delta * 10) / 10,
      dipSemitones: Math.round(stats.dip * 10) / 10,
      meanSemitones: Math.round(stats.meanSt * 10) / 10,
      voicedFrames: hzValues.length,
      sandhiApplied,
    };
  });

  const scored = syllables.filter((s): s is SyllableToneScore & { score: number } => s.score !== null);
  if (!scored.length) {
    return {
      signal: "pitch",
      label: "Tone pitch contour",
      status: "no-pitch",
      reason: "No usable pitch signal was detected in the recording.",
      score: null,
      passed: false,
      expectedTones: [...expectedTones],
      syllables: [],
      track,
    };
  }

  const score = Math.round(scored.reduce((sum, s) => sum + s.score, 0) / scored.length);
  return {
    signal: "pitch",
    label: "Tone pitch contour",
    status: "scored",
    reason: null,
    score,
    passed: score >= passThreshold,
    expectedTones: [...expectedTones],
    syllables,
    track,
  };
}

/**
 * Extracts pitch from mono PCM samples and scores tone contours against `expectedTones`.
 * Always returns `"no-pitch"` rather than guessing when audio lacks usable voicing.
 */
export function analyzeSpeechPitch(
  samples: Float32Array,
  expectedTones: readonly Tone[],
  options: PitchExtractOptions & { minVoicedFrames?: number; passThreshold?: number } = {},
): PitchAnalysisResult {
  const track = extractPitchTrack(samples, options);
  return scorePitchTrack(track, expectedTones, options);
}
