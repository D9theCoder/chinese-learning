/** Local voices only: no recordings, remote fallback, microphone, or autoplay. */
export type SpeechState = { status: "unsupported" | "loading_voices" | "ready" | "speaking" | "unavailable" | "error"; available: boolean; active: string | null; message: string };
export function mandarinVoice(voices: SpeechSynthesisVoice[]) {
  return voices.filter((voice) => voice.localService && /^(?:cmn(?:-[a-z0-9]+)*|zh-(?:CN|SG|TW|Hans(?:-(?:CN|SG))?|Hant-TW))$/i.test(voice.lang))
    .sort((a, b) => Number(/^zh-CN$/i.test(b.lang)) - Number(/^zh-CN$/i.test(a.lang)))[0];
}

export function createDeviceSpeech(engine: SpeechSynthesis | undefined, utterance: (value: string) => SpeechSynthesisUtterance,
  notify: (state: SpeechState) => void) {
  let generation = 0;
  let state: SpeechState = { status: engine ? "loading_voices" : "unsupported", available: false, active: null, message: "" };
  let discoveryTimer: ReturnType<typeof setTimeout> | undefined;
  const update = (patch: Partial<SpeechState>) => { state = { ...state, ...patch }; notify(state); };
  function stop() {
    generation++;
    engine?.cancel();
    update({ active: null, status: state.available ? "ready" : engine ? "unavailable" : "unsupported" });
  }
  function discover() {
    const available = Boolean(engine && mandarinVoice(engine.getVoices()));
    clearTimeout(discoveryTimer);
    if (!available && state.active) stop();
    update({ available, status: state.active && available ? "speaking" : available ? "ready" : engine ? "unavailable" : "unsupported",
      message: available ? "" : engine ? "Pronunciation unavailable. Install or enable a local Mandarin voice in your device settings, then recheck." : "Pronunciation unavailable. This browser does not support device speech. Reading remains available." });
  }
  function speak(id: string, value: string) {
    if (state.active === id) { stop(); return; }
    stop();
    const voice = engine && mandarinVoice(engine.getVoices());
    if (!engine || !voice) { discover(); return; }
    const token = generation;
    try {
      const request = utterance(value);
      request.voice = voice;
      request.lang = voice.lang;
      request.rate = 0.7;
      request.onend = () => { if (generation === token) update({ active: null, status: "ready" }); };
      request.onerror = () => { if (generation === token) update({ active: null, status: "error", message: "Device pronunciation failed. Try again or recheck your local Mandarin voice." }); };
      update({ active: id, status: "speaking", message: "" });
      engine.speak(request);
    } catch { update({ active: null, status: "error", message: "Device pronunciation failed. Recheck your local Mandarin voice and try again." }); }
  }
  engine?.addEventListener("voiceschanged", discover);
  if (engine && engine.getVoices().length === 0) {
    update({ status: "loading_voices", message: "Checking device pronunciation…" });
    discoveryTimer = setTimeout(discover, 1200);
  } else discover();
  return { speak, stop, discover, dispose() { clearTimeout(discoveryTimer); stop(); engine?.removeEventListener("voiceschanged", discover); } };
}
