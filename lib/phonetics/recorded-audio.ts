export type RecordingState = { active: string | null; error: string };

/** One lazily loaded recording; stale play promises/events cannot change it. */
export function createRecordedAudio(createAudio: (src: string) => HTMLAudioElement,
  notify: (state: RecordingState) => void) {
  let audio: HTMLAudioElement | null = null;
  let active: string | null = null;
  let generation = 0;
  function stop() {
    generation++;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audio = null;
    }
    active = null;
    notify({ active: null, error: "" });
  }
  function play(id: string, src: string) {
    if (active === id) { stop(); return; }
    stop();
    const token = generation;
    const fail = () => {
      if (token !== generation) return;
      stop();
      notify({ active: null, error: "Could not play the phonetic recording. Check your connection and try again." });
    };
    try {
      audio = createAudio(src);
      audio.preload = "none";
      audio.onended = () => { if (token === generation) stop(); };
      audio.onerror = fail;
      active = id;
      notify({ active, error: "" });
      void audio.play().catch(fail);
    } catch { fail(); }
  }
  return { play, stop, dispose: stop };
}
