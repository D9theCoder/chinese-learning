"use client";
import { createContext, memo, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { CloseIcon, SpeakerIcon, StopIcon } from "@/components/icons";
import { usePathname, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ChoiceTile } from "@/components/ui/choice-tile";
import { StudyAlert } from "@/components/ui/study-alert";
import { createDeviceSpeech, type SpeechState } from "@/lib/express/speech";
import { readVoiceSettings, subscribeVoiceSettings } from "@/lib/express/voice-settings";
import { createRecordedAudio, type RecordingState } from "@/lib/phonetics/recorded-audio";
import type { PhoneticSample } from "@/lib/phonetics/samples";
import { PinyinText } from "@/components/ui/pinyin-text";
import { T } from "@/components/ui/T";
import { useT } from "@/lib/i18n/LanguageProvider";

const SpeechContext = createContext<{
  state: SpeechState;
  recording: RecordingState;
  speak: (id: string, value: string) => void;
  stop: () => void;
  playRecording: (id: string, src: string | readonly string[]) => void;
  recheck: () => void;
} | null>(null);
/** Device speech for controls that are not a plain sound button (Listen and pick). */
export function usePronunciation() {
  return useContext(SpeechContext);
}
export function PronunciationProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const query = useSearchParams().toString();
  return <DevicePronunciationProvider scope={`${path}?${query}`}>{children}</DevicePronunciationProvider>;
}

/** A feature-scoped provider also usable on pages without search-param hooks. */
export function DevicePronunciationProvider({ children, scope }: { children: ReactNode; scope: string }) {
  const t = useT();
  const [state, setState] = useState<SpeechState>({
    status: "loading_voices",
    available: false,
    active: null,
    message: t("Checking device pronunciation…"),
  });
  const adapter = useRef<ReturnType<typeof createDeviceSpeech> | null>(null);
  const [recording, setRecording] = useState<RecordingState>({ active: null, error: "" });
  const recordings = useRef<ReturnType<typeof createRecordedAudio> | null>(null);
  useEffect(() => {
    recordings.current = createRecordedAudio((src) => new Audio(src), setRecording);
    adapter.current = createDeviceSpeech(
      "speechSynthesis" in window ? window.speechSynthesis : undefined,
      (value) => new SpeechSynthesisUtterance(value),
      setState,
      readVoiceSettings,
    );
    // A voice chosen in Settings (possibly in another tab) can change availability.
    const unsubscribe = subscribeVoiceSettings(() => adapter.current?.discover());
    const stop = () => {
      adapter.current?.stop();
      recordings.current?.stop();
    };
    window.addEventListener("pagehide", stop);
    return () => {
      adapter.current?.dispose();
      adapter.current = null;
      recordings.current?.dispose();
      recordings.current = null;
      window.removeEventListener("pagehide", stop);
      unsubscribe();
    };
  }, [scope]);
  // The controls only touch refs, so they are made once; the value changes only
  // with what a listener can see.
  const [controls] = useState(() => ({
    speak: (id: string, value: string) => {
      recordings.current?.stop();
      adapter.current?.speak(id, value);
    },
    stop: () => {
      adapter.current?.stop();
      recordings.current?.stop();
    },
    playRecording: (id: string, src: string | readonly string[]) => {
      adapter.current?.stop();
      recordings.current?.play(id, src);
    },
    recheck: () => adapter.current?.discover(),
  }));
  const value = useMemo(() => ({ state, recording, ...controls }), [state, recording, controls]);
  return <SpeechContext.Provider value={value}>{children}</SpeechContext.Provider>;
}

/**
 * One Initials or Finals cell: a pressable tile (the shared ChoiceTile edge)
 * that plays its bundled recording. The printed label is split for display
 * only ("b [p]" shows "b" large and "[p]" small); a label that does not match
 * that shape is printed verbatim.
 */
export function PhoneticPronunciation({ printed, sample }: { printed: string; sample: PhoneticSample }) {
  const t = useT();
  const id = useId();
  const speech = useContext(SpeechContext);
  const active = speech?.recording.active === id;
  const parts = /^(.+?)\s+(\[[^\]]+\])$/u.exec(printed);
  const label = `${parts ? parts[1] : printed}, ${t("example")} ${sample.pinyin}, ${active ? t("stop") : t("play")}`;
  return (
    <ChoiceTile
      variant="tile"
      state={active ? "selected" : "default"}
      className="phonetic-tile"
      disabled={!speech}
      aria-label={label}
      onClick={() => speech?.playRecording(id, sample.src)}
    >
      <span className="phonetic-tile-letter">{parts ? parts[1] : printed}</span>
      {parts ? <span className="phonetic-tile-ipa">{parts[2]}</span> : null}
      <span className="phonetic-tile-example">
        <span><PinyinText>{sample.pinyin}</PinyinText></span>
        {active ? <StopIcon aria-hidden="true" size={14} /> : <SpeakerIcon aria-hidden="true" size={14} />}
      </span>
    </ChoiceTile>
  );
}

export function PhoneticPronunciationNotice() {
  const speech = useContext(SpeechContext);
  return speech?.recording.error ? (
    <StudyAlert variant="error" className="mb-4">
      {speech.recording.error}
    </StudyAlert>
  ) : null;
}

/** Stable identity for source text without a canonical item ID of its own. */
export function SourcePronunciation({ hanzi, children }: { hanzi: string; children?: ReactNode }) {
  const id = useId();
  if (children === undefined) return <SoundButton id={`source:${id}`} hanzi={hanzi} />;
  return (
    <span className="inline-flex max-w-full align-middle items-center gap-2 min-w-0">
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
      <SoundButton id={`source:${id}`} hanzi={hanzi} />
    </span>
  );
}
const shortStatus: Record<SpeechState["status"], string> = {
  unsupported: "Unavailable",
  loading_voices: "Checking…",
  ready: "Available",
  speaking: "Speaking…",
  unavailable: "Unavailable",
  error: "Failed",
};
export function PronunciationNotice({ required = false }: { required?: boolean }) {
  const t = useT();
  const speech = useContext(SpeechContext);
  const [dismissed, setDismissed] = useState(false);
  const status = speech?.state.status ?? "loading_voices";
  if (dismissed) return null;
  if (status !== "error" && (!required || (status !== "unsupported" && status !== "unavailable"))) {
    return null;
  }
  const unavailable = !speech?.state.available;
  const failed = status === "error";
  return (
    <div className="express-audio-note">
      <SpeakerIcon size={16} aria-hidden="true" className="shrink-0" />
      <p className="m-0 min-w-0 flex-1 text-(length:--type-label) leading-snug">
        <strong><T>Device pronunciation</T></strong>
        <span className="small muted"> · <T>{shortStatus[status]}</T></span>
      </p>
      {(unavailable || failed) && (
        <details className="express-audio-setup">
          <summary><T>Voice setup</T></summary>
          {failed ? (
            <StudyAlert variant="error">{speech?.state.message}</StudyAlert>
          ) : (
            <p className="small muted m-0" role="status">
              {speech?.state.message}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="link" onClick={() => speech?.recheck()}>
              <T>Recheck voices</T>
            </Button>
            <Button asChild variant="link">
              <Link href="/settings#sound"><T>Voice settings</T></Link>
            </Button>
          </div>
        </details>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("Dismiss pronunciation notice")}
        onClick={() => setDismissed(true)}
      >
        <CloseIcon aria-hidden="true" />
      </Button>
    </div>
  );
}
export function SoundButton({ id, hanzi }: { id: string; hanzi: string }) {
  const speech = useContext(SpeechContext);
  return (
    <SoundControl
      id={id}
      hanzi={hanzi}
      active={speech?.state.active === id}
      available={Boolean(speech?.state.available)}
      speak={speech?.speak}
    />
  );
}

// A word list holds hundreds of these: only the one whose state changed redraws.
const SoundControl = memo(function SoundControl({
  id,
  hanzi,
  active,
  available,
  speak,
}: {
  id: string;
  hanzi: string;
  active: boolean;
  available: boolean;
  speak: ((id: string, value: string) => void) | undefined;
}) {
  const t = useT();
  return (
    <Button
      variant={active ? "default" : "ghost"}
      size="icon"
      className="express-sound"
      disabled={!available}
      onClick={() => speak?.(id, hanzi)}
      aria-label={active ? t("Stop pronunciation of {word}", { word: hanzi }) : t("Device pronunciation: {word}", { word: hanzi })}
      aria-pressed={active}
      title={available ? t("Device pronunciation") : t("Pronunciation unavailable")}
    >
      {active ? <StopIcon aria-hidden="true" /> : <SpeakerIcon aria-hidden="true" />}
    </Button>
  );
});
