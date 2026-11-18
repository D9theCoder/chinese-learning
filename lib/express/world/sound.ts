/** Synthesised Web Audio cues for the Express world player. No external audio files. */

export type WorldSoundEffect =
  | "correct"
  | "wrong"
  | "levelClear"
  | "bossHit"
  | "bossDefeated"
  | "shieldCrack"
  | "hitPartial"
  | "whiff"
  | "bossSurvives";

export type AudioNodeLike = {
  connect(destination: unknown): unknown;
};

export type OscillatorLike = AudioNodeLike & {
  type: OscillatorType;
  frequency: {
    setValueAtTime(value: number, startTime: number): void;
    exponentialRampToValueAtTime?(value: number, endTime: number): void;
  };
  start(when?: number): void;
  stop(when?: number): void;
};

export type GainLike = AudioNodeLike & {
  gain: {
    setValueAtTime(value: number, startTime: number): void;
    exponentialRampToValueAtTime(value: number, endTime: number): void;
    linearRampToValueAtTime?(value: number, endTime: number): void;
  };
};

export type AudioContextLike = {
  currentTime: number;
  state?: string;
  destination: unknown;
  resume?: () => Promise<void> | void;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
};

type ToneStep = {
  type: OscillatorType;
  freqStart: number;
  freqEnd?: number;
  delay: number;
  duration: number;
  gain: number;
};

const SOUND_PATTERNS: Record<WorldSoundEffect, readonly ToneStep[]> = {
  correct: [
    { type: "sine", freqStart: 523.25, delay: 0, duration: 0.1, gain: 0.14 },
    { type: "sine", freqStart: 659.25, delay: 0.06, duration: 0.16, gain: 0.16 },
  ],
  wrong: [
    { type: "triangle", freqStart: 220, freqEnd: 165, delay: 0, duration: 0.18, gain: 0.13 },
    { type: "triangle", freqStart: 174.61, freqEnd: 146.83, delay: 0.08, duration: 0.18, gain: 0.1 },
  ],
  levelClear: [
    { type: "sine", freqStart: 523.25, delay: 0, duration: 0.12, gain: 0.14 },
    { type: "sine", freqStart: 659.25, delay: 0.08, duration: 0.12, gain: 0.14 },
    { type: "sine", freqStart: 783.99, delay: 0.16, duration: 0.14, gain: 0.15 },
    { type: "triangle", freqStart: 1046.5, delay: 0.24, duration: 0.28, gain: 0.17 },
  ],
  bossHit: [
    { type: "sawtooth", freqStart: 180, freqEnd: 72, delay: 0, duration: 0.15, gain: 0.12 },
    { type: "triangle", freqStart: 440, freqEnd: 293.66, delay: 0.03, duration: 0.12, gain: 0.11 },
  ],
  // One cue for every answered question, right or wrong, so the fight never leaks.
  shieldCrack: [
    { type: "square", freqStart: 1180, freqEnd: 420, delay: 0, duration: 0.06, gain: 0.07 },
    { type: "triangle", freqStart: 660, freqEnd: 220, delay: 0.03, duration: 0.12, gain: 0.1 },
  ],
  hitPartial: [
    { type: "triangle", freqStart: 392, freqEnd: 262, delay: 0, duration: 0.12, gain: 0.09 },
  ],
  whiff: [
    { type: "sine", freqStart: 640, freqEnd: 300, delay: 0, duration: 0.16, gain: 0.06 },
    { type: "triangle", freqStart: 300, freqEnd: 200, delay: 0.05, duration: 0.12, gain: 0.05 },
  ],
  bossSurvives: [
    { type: "triangle", freqStart: 196, freqEnd: 146.83, delay: 0, duration: 0.25, gain: 0.12 },
    { type: "triangle", freqStart: 164.81, freqEnd: 110, delay: 0.18, duration: 0.32, gain: 0.12 },
  ],
  bossDefeated: [
    { type: "triangle", freqStart: 523.25, delay: 0, duration: 0.12, gain: 0.15 },
    { type: "triangle", freqStart: 659.25, delay: 0.09, duration: 0.12, gain: 0.15 },
    { type: "triangle", freqStart: 783.99, delay: 0.18, duration: 0.14, gain: 0.16 },
    { type: "sine", freqStart: 1046.5, delay: 0.27, duration: 0.36, gain: 0.18 },
    { type: "sine", freqStart: 1318.51, delay: 0.31, duration: 0.32, gain: 0.1 },
  ],
};

function defaultContextFactory(): AudioContextLike | null {
  if (typeof window === "undefined") return null;
  const ctor =
    (window as unknown as { AudioContext?: new () => AudioContextLike; webkitAudioContext?: new () => AudioContextLike })
      .AudioContext ??
    (window as unknown as { webkitAudioContext?: new () => AudioContextLike }).webkitAudioContext;
  if (!ctor) return null;
  try {
    return new ctor();
  } catch {
    return null;
  }
}

export type WorldSoundPlayer = {
  play(effect: WorldSoundEffect): boolean;
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
};

/** Creates a stateful sound player reusing one AudioContext when supported. */
export function createWorldSoundPlayer(options?: {
  enabled?: boolean;
  createContext?: () => AudioContextLike | null;
}): WorldSoundPlayer {
  let enabled = options?.enabled ?? true;
  const createContext = options?.createContext ?? defaultContextFactory;
  let sharedContext: AudioContextLike | null = null;

  function ensureContext(): AudioContextLike | null {
    if (sharedContext && sharedContext.state !== "closed") return sharedContext;
    sharedContext = createContext();
    return sharedContext;
  }

  return {
    setEnabled(next: boolean) {
      enabled = next;
    },
    isEnabled() {
      return enabled;
    },
    play(effect: WorldSoundEffect): boolean {
      if (!enabled) return false;
      const context = ensureContext();
      if (!context) return false;
      try {
        if (context.state === "suspended" && typeof context.resume === "function") {
          void Promise.resolve(context.resume()).catch(() => {});
        }
        const now = context.currentTime || 0;
        const steps = SOUND_PATTERNS[effect];
        for (const step of steps) {
          const osc = context.createOscillator();
          const amp = context.createGain();
          const start = now + step.delay;
          const end = start + step.duration;
          osc.type = step.type;
          osc.frequency.setValueAtTime(step.freqStart, start);
          if (step.freqEnd && typeof osc.frequency.exponentialRampToValueAtTime === "function") {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, step.freqEnd), end);
          }
          amp.gain.setValueAtTime(0.0001, start);
          if (typeof amp.gain.linearRampToValueAtTime === "function") {
            amp.gain.linearRampToValueAtTime(step.gain, start + Math.min(0.015, step.duration * 0.25));
          } else {
            amp.gain.setValueAtTime(step.gain, start);
          }
          amp.gain.exponentialRampToValueAtTime(0.0001, end);
          osc.connect(amp);
          amp.connect(context.destination);
          osc.start(start);
          osc.stop(end + 0.01);
        }
        return true;
      } catch {
        return false;
      }
    },
  };
}

const defaultPlayer = createWorldSoundPlayer();

/** Plays one synthesised Express world cue when `enabled` is true and audio is available. */
export function playWorldSound(effect: WorldSoundEffect, enabled = true): boolean {
  defaultPlayer.setEnabled(enabled);
  return defaultPlayer.play(effect);
}
