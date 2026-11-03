import { defaultVoiceSettings, type VoiceSettings } from "@/lib/express/voice-settings";

/** Device voices only: no recordings, silent remote fallback, microphone, or autoplay. */
export type SpeechState = { status: "unsupported" | "loading_voices" | "ready" | "speaking" | "unavailable" | "error"; available: boolean; active: string | null; message: string };
function speechLanguage(lang: string) {
  // Android exposes Java Locale names (zh_CN, zh_CN_#Hans), not only BCP 47 tags.
  const [locale, script] = lang.split("_#");
  const parts = locale.split(/[-_]/).filter(Boolean);
  if (script) parts.splice(1, 0, script);
  return parts.join("-");
}
const mandarinTag = /^(?:cmn(?:-[a-z0-9]+)*|zh-(?:CN|SG|TW|Hans(?:-(?:CN|SG))?|Hant-TW))$/i;

/** Every Mandarin voice the browser offers, on-device first; online ones only when chosen in Settings. */
export function mandarinVoices(voices: SpeechSynthesisVoice[]) {
  return voices
    .filter((voice) => mandarinTag.test(speechLanguage(voice.lang)))
    .sort((a, b) => Number(b.localService) - Number(a.localService));
}

/** The voice Settings chose, while the browser still offers it; otherwise the best local voice. */
export function preferredVoice(voices: SpeechSynthesisVoice[], settings: VoiceSettings) {
  const chosen = settings.voice ? mandarinVoices(voices).find((voice) => voice.voiceURI === settings.voice) : undefined;
  return chosen ?? mandarinVoice(voices);
}

export function mandarinVoice(voices: SpeechSynthesisVoice[]) {
  let selected: SpeechSynthesisVoice | undefined;
  for (const voice of voices) {
    if (!voice.localService) continue;
    const lang = speechLanguage(voice.lang);
    if (!mandarinTag.test(lang)) continue;
    if (/^zh-CN$/i.test(lang)) return voice;
    selected ??= voice;
  }
  return selected;
}
/** Device Mandarin voices do not reliably interpret Latin pinyin as Chinese.
 * Keep source annotations on screen, but synthesize only their Chinese text.
 */
function spokenChinese(value: string) {
  return value
    .replace(/\([^()\p{Script=Han}]*\p{Script=Latin}[^()\p{Script=Han}]*\)|（[^（）\p{Script=Han}]*\p{Script=Latin}[^（）\p{Script=Han}]*）/gu, " ")
    .replace(/[\p{Script=Latin}\p{M}]+(?:['’][\p{Script=Latin}\p{M}]+)*[,.!?]*/gu, " ")
    .replace(/(["“‘])\s*["”’]/gu, " ")
    .replace(/\s+/gu, " ")
    .replace(/\s+([，。！？；：、）)])/gu, "$1")
    .trim();
}

export function createDeviceSpeech(engine: SpeechSynthesis | undefined, utterance: (value: string) => SpeechSynthesisUtterance,
  notify: (state: SpeechState) => void, settings: () => VoiceSettings = () => defaultVoiceSettings) {
  let generation = 0;
  // Chrome can drop an utterance that is only referenced by the engine mid-speech.
  const retained = new Set<SpeechSynthesisUtterance>();
  let pendingStart: ReturnType<typeof setTimeout> | undefined;
  let state: SpeechState = { status: engine ? "loading_voices" : "unsupported", available: false, active: null, message: "" };
  let discoveryTimer: ReturnType<typeof setTimeout> | undefined;
  const update = (patch: Partial<SpeechState>) => { state = { ...state, ...patch }; notify(state); };
  function stop() {
    generation++;
    clearTimeout(pendingStart);
    retained.clear();
    engine?.cancel();
    update({ active: null, status: state.available ? "ready" : engine ? "unavailable" : "unsupported" });
  }
  function discover() {
    const available = Boolean(engine && preferredVoice(engine.getVoices(), settings()));
    clearTimeout(discoveryTimer);
    if (!available && state.active) stop();
    update({ available, status: state.active && available ? "speaking" : available ? "ready" : engine ? "unavailable" : "unsupported",
      message: available ? "" : engine ? "Pronunciation unavailable. Install or enable a local Mandarin voice in your device settings, then recheck." : "Pronunciation unavailable. This browser does not support device speech. Reading remains available." });
  }
  function speak(id: string, value: string) {
    if (state.active === id) { stop(); return; }
    // Chrome clips or garbles the first syllable of an utterance queued in the
    // same task as cancel(), which ruins one-word prompts. Only interrupt when
    // something is actually playing, and then give the engine a beat to settle.
    const busy = Boolean(engine?.speaking || engine?.pending);
    stop();
    const choice = settings();
    const voice = engine && preferredVoice(engine.getVoices(), choice);
    if (!engine || !voice) { discover(); return; }
    const token = generation;
    try {
      const request = utterance(spokenChinese(value));
      request.voice = voice;
      request.lang = speechLanguage(voice.lang);
      request.rate = choice.rate;
      request.pitch = choice.pitch;
      request.volume = choice.volume;
      request.onend = () => { if (generation === token) { retained.delete(request); update({ active: null, status: "ready" }); } };
      request.onerror = (event) => {
        // A cancel() from stop() reports "interrupted"/"canceled"; that is not a failure.
        if (generation !== token || event?.error === "interrupted" || event?.error === "canceled") return;
        retained.delete(request);
        update({ active: null, status: "error", message: "Device pronunciation failed. Try again or recheck your local Mandarin voice." });
      };
      update({ active: id, status: "speaking", message: "" });
      retained.add(request);
      const start = () => {
        if (generation !== token) return;
        if (engine.paused) engine.resume();
        engine.speak(request);
      };
      if (busy) pendingStart = setTimeout(start, 90);
      else start();
    } catch { update({ active: null, status: "error", message: "Device pronunciation failed. Recheck your local Mandarin voice and try again." }); }
  }
  engine?.addEventListener("voiceschanged", discover);
  if (engine && engine.getVoices().length === 0) {
    update({ status: "loading_voices", message: "Checking device pronunciation…" });
    discoveryTimer = setTimeout(discover, 1200);
  } else discover();
  return { speak, stop, discover, dispose() { clearTimeout(discoveryTimer); stop(); engine?.removeEventListener("voiceschanged", discover); } };
}
