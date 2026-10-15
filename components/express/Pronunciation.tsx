"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Volume2, Square } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createDeviceSpeech, type SpeechState } from "@/lib/express/speech";

const SpeechContext = createContext<{ state: SpeechState; speak: (id: string, value: string) => void; recheck: () => void } | null>(null);
export function PronunciationProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const query = useSearchParams().toString();
  const [state, setState] = useState<SpeechState>({ status: "loading_voices", available: false, active: null, message: "Checking device pronunciation…" });
  const adapter = useRef<ReturnType<typeof createDeviceSpeech> | null>(null);
  useEffect(() => {
    adapter.current = createDeviceSpeech("speechSynthesis" in window ? window.speechSynthesis : undefined,
      (value) => new SpeechSynthesisUtterance(value), setState);
    const stop = () => adapter.current?.stop();
    window.addEventListener("pagehide", stop);
    return () => { adapter.current?.dispose(); adapter.current = null; window.removeEventListener("pagehide", stop); };
  }, [path, query]);
  return <SpeechContext.Provider value={{ state, speak: (id, value) => adapter.current?.speak(id, value), recheck: () => adapter.current?.discover() }}>{children}</SpeechContext.Provider>;
}
const shortStatus: Record<SpeechState["status"], string> = {
  unsupported: "Unavailable",
  loading_voices: "Checking…",
  ready: "Available",
  speaking: "Speaking…",
  unavailable: "Unavailable",
  error: "Failed",
};
export function PronunciationNotice() {
  const speech = useContext(SpeechContext);
  const unavailable = !speech?.state.available;
  const failed = speech?.state.status === "error";
  return <div className="express-audio-note">
    <Volume2 size={18} aria-hidden="true" />
    <div>
      <p><strong>Device pronunciation</strong><span className="small muted"> · {shortStatus[speech?.state.status ?? "loading_voices"]}</span></p>
      {failed && <p className="small muted" role="alert">{speech?.state.message}</p>}
      <details className="express-audio-setup">
        <summary>{unavailable ? "Voice setup" : "About device pronunciation"}</summary>
        <p className="small muted">Synthesized from Hanzi; may differ from printed pinyin. This is device speech, not textbook audio.</p>
        <p className="small muted" role="status">{speech?.state.message}</p>
        <Button variant="link" onClick={() => speech?.recheck()}>Recheck voices</Button>
      </details>
    </div>
  </div>;
}
export function SoundButton({ id, hanzi }: { id: string; hanzi: string }) {
  const speech = useContext(SpeechContext);
  const active = speech?.state.active === id;
  return <Button variant={active ? "default" : "ghost"} size="icon" className="express-sound"
    disabled={!speech?.state.available} onClick={() => speech?.speak(id, hanzi)}
    aria-label={active ? `Stop pronunciation of ${hanzi}` : `Device pronunciation: ${hanzi}`}
    aria-pressed={active} title={speech?.state.available ? "Device pronunciation" : "Pronunciation unavailable"}>
    {active ? <Square aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
  </Button>;
}
