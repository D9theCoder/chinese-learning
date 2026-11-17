import { describe, expect, it, vi } from "vitest";
import {
  createWorldSoundPlayer,
  type AudioContextLike,
  type GainLike,
  type OscillatorLike,
  type WorldSoundEffect,
} from "@/lib/express/world/sound";
import { resolvePreferences } from "@/lib/storage/preferences";

function mockAudioContext(overrides?: Partial<AudioContextLike>) {
  const oscillators: { type: OscillatorType; starts: number[]; stops: number[]; freqValues: number[] }[] = [];
  const gains: { values: number[]; ramps: number[] }[] = [];
  let resumed = false;

  const ctx: AudioContextLike = {
    currentTime: 10,
    state: "running",
    destination: {},
    resume: () => {
      resumed = true;
    },
    createOscillator(): OscillatorLike {
      const record = { type: "sine" as OscillatorType, starts: [] as number[], stops: [] as number[], freqValues: [] as number[] };
      oscillators.push(record);
      return {
        get type() {
          return record.type;
        },
        set type(value: OscillatorType) {
          record.type = value;
        },
        frequency: {
          setValueAtTime(value: number) {
            record.freqValues.push(value);
          },
          exponentialRampToValueAtTime(value: number) {
            record.freqValues.push(value);
          },
        },
        connect() {
          return this;
        },
        start(when = 0) {
          record.starts.push(when);
        },
        stop(when = 0) {
          record.stops.push(when);
        },
      };
    },
    createGain(): GainLike {
      const record = { values: [] as number[], ramps: [] as number[] };
      gains.push(record);
      return {
        gain: {
          setValueAtTime(value: number) {
            record.values.push(value);
          },
          linearRampToValueAtTime(value: number) {
            record.ramps.push(value);
          },
          exponentialRampToValueAtTime(value: number) {
            record.ramps.push(value);
          },
        },
        connect() {
          return this;
        },
      };
    },
    ...overrides,
  };

  return { ctx, oscillators, gains, wasResumed: () => resumed };
}

describe("Express world sound synthesiser", () => {
  const effects: WorldSoundEffect[] = ["correct", "wrong", "levelClear", "bossHit", "bossDefeated", "shieldCrack", "hitPartial", "whiff", "bossSurvives"];

  it("synthesises oscillators and gain envelopes for every cue", () => {
    const mock = mockAudioContext();
    const player = createWorldSoundPlayer({ enabled: true, createContext: () => mock.ctx });
    for (const effect of effects) {
      expect(player.play(effect)).toBe(true);
    }
    expect(mock.oscillators.length).toBeGreaterThanOrEqual(effects.length * 2);
    expect(mock.gains.length).toBe(mock.oscillators.length);
    for (const osc of mock.oscillators) {
      expect(osc.starts).toHaveLength(1);
      expect(osc.stops).toHaveLength(1);
      expect(osc.stops[0]).toBeGreaterThan(osc.starts[0]);
    }
  });

  it("resumes suspended audio context on user interaction", () => {
    const mock = mockAudioContext({ state: "suspended" });
    const player = createWorldSoundPlayer({ enabled: true, createContext: () => mock.ctx });
    expect(player.play("correct")).toBe(true);
    expect(mock.wasResumed()).toBe(true);
  });

  it("is a silent no-op when toggled off and does not create an AudioContext", () => {
    const factory = vi.fn(() => mockAudioContext().ctx);
    const player = createWorldSoundPlayer({ enabled: false, createContext: factory });
    expect(player.play("bossDefeated")).toBe(false);
    expect(factory).not.toHaveBeenCalled();

    player.setEnabled(true);
    expect(player.play("bossDefeated")).toBe(true);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it("does not crash when AudioContext is unavailable or throws", () => {
    const missing = createWorldSoundPlayer({ enabled: true, createContext: () => null });
    expect(missing.play("correct")).toBe(false);

    const broken = createWorldSoundPlayer({
      enabled: true,
      createContext: () => ({
        currentTime: 0,
        destination: {},
        createOscillator() {
          throw new Error("Audio blocked");
        },
        createGain() {
          throw new Error("Audio blocked");
        },
      }),
    });
    expect(broken.play("wrong")).toBe(false);
  });

  it("still plays when reduced motion is active unless soundEffects is toggled off", () => {
    // Sound preferences resolve independently of reduced-motion; default is true.
    expect(resolvePreferences(() => undefined).soundEffects).toBe(true);
    expect(resolvePreferences((id) => (id === "soundEffects" ? false : undefined)).soundEffects).toBe(false);
  });
});
