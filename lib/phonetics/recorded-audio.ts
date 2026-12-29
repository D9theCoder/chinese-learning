export type RecordingState = { active: string | null; error: string; /** The control whose recording failed. */ failed?: string };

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
  /** Plays one clip, or several in order, each starting after the previous one ends. */
  function play(id: string, source: string | readonly string[]) {
    if (active === id) { stop(); return; }
    stop();
    const queue = typeof source === "string" ? [source] : [...source];
    const token = generation;
    const fail = () => {
      if (token !== generation) return;
      stop();
      notify({ active: null, error: "Could not play the recording. Check your connection and try again.", failed: id });
    };
    const next = () => {
      if (token !== generation) return;
      const src = queue.shift();
      if (src === undefined) { stop(); return; }
      try {
        audio?.pause();
        audio = createAudio(src);
        audio.preload = "none";
        audio.onended = next;
        audio.onerror = fail;
        void audio.play().catch(fail);
      } catch { fail(); }
    };
    active = id;
    notify({ active, error: "" });
    next();
  }
  return { play, stop, dispose: stop };
}
