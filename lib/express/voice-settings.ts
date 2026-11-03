/**
 * Device-voice preferences shared by every pronunciation control (Lessons,
 * Writing, Express and the quiz). They are a per-device convenience kept in
 * localStorage, like the theme, not a learner record: they are not exported.
 */
export type VoiceSettings = {
  /** A chosen SpeechSynthesisVoice.voiceURI, or null for the best local Mandarin voice. */
  voice: string | null;
  rate: number;
  pitch: number;
  volume: number;
};

export const defaultVoiceSettings: VoiceSettings = { voice: null, rate: 0.7, pitch: 1, volume: 1 };

export const rateOptions = [
  { value: 0.5, label: "Slow" },
  { value: 0.7, label: "Study" },
  { value: 0.85, label: "Relaxed" },
  { value: 1, label: "Natural" },
] as const;
export const pitchOptions = [
  { value: 0.85, label: "Lower" },
  { value: 1, label: "Normal" },
  { value: 1.15, label: "Higher" },
] as const;
export const volumeOptions = [
  { value: 0.4, label: "Quiet" },
  { value: 0.7, label: "Medium" },
  { value: 1, label: "Full" },
] as const;

const key = "voice-settings";
const event = "voice-settings-change";
let cached: VoiceSettings | null = null;

const clamp = (value: unknown, low: number, high: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;

export function readVoiceSettings(): VoiceSettings {
  if (cached) return cached;
  let stored: Partial<VoiceSettings> = {};
  try {
    stored = JSON.parse(window.localStorage.getItem(key) ?? "{}") ?? {};
  } catch {
    stored = {};
  }
  cached = {
    voice: typeof stored.voice === "string" && stored.voice ? stored.voice : null,
    rate: clamp(stored.rate, 0.3, 1.5, defaultVoiceSettings.rate),
    pitch: clamp(stored.pitch, 0.5, 1.5, defaultVoiceSettings.pitch),
    volume: clamp(stored.volume, 0, 1, defaultVoiceSettings.volume),
  };
  return cached;
}

export function serverVoiceSettings() {
  return defaultVoiceSettings;
}

export function saveVoiceSettings(patch: Partial<VoiceSettings>) {
  cached = { ...readVoiceSettings(), ...patch };
  try {
    window.localStorage.setItem(key, JSON.stringify(cached));
  } catch {
    // Private windows may refuse storage; the choice still applies to this visit.
  }
  window.dispatchEvent(new Event(event));
}

export function subscribeVoiceSettings(listener: () => void) {
  const storage = (change: StorageEvent) => {
    if (change.key !== key) return;
    cached = null;
    listener();
  };
  window.addEventListener(event, listener);
  window.addEventListener("storage", storage);
  return () => {
    window.removeEventListener(event, listener);
    window.removeEventListener("storage", storage);
  };
}
