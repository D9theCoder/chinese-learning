"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { RestartIcon, SpeakerIcon, StopIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { StudyAlert } from "@/components/ui/study-alert";
import { createDeviceSpeech, mandarinVoice, mandarinVoices, type SpeechState } from "@/lib/express/speech";
import {
  defaultVoiceSettings,
  pitchOptions,
  rateOptions,
  readVoiceSettings,
  saveVoiceSettings,
  serverVoiceSettings,
  subscribeVoiceSettings,
  volumeOptions,
} from "@/lib/express/voice-settings";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

const automatic = "automatic";
// A short, everyday line with all four tones, so a voice can be judged quickly.
const sample = "你好！我们一起学习中文吧。";

function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    const engine = "speechSynthesis" in window ? window.speechSynthesis : undefined;
    if (!engine) return;
    const read = () => setVoices(mandarinVoices(engine.getVoices()));
    read();
    engine.addEventListener("voiceschanged", read);
    return () => engine.removeEventListener("voiceschanged", read);
  }, []);
  return voices;
}

function Choice<T extends number>({
  label,
  id,
  value,
  options,
  onChange,
}: {
  label: string;
  id: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="grid gap-2">
      <span id={id} className="text-(length:--type-label) font-semibold">
        {label}
      </span>
      <SlidingGroup segmented role="group" aria-labelledby={id} className="max-w-full">
        {options.map((option) => (
          <Button
            key={option.value}
            variant="secondary"
            className="min-w-0 px-2.5!"
            aria-pressed={Math.abs(value - option.value) < 0.001}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </SlidingGroup>
    </div>
  );
}

/** One device voice for every pronunciation control: lessons, writing, Express and the quiz. */
export function VoiceSetting() {
  const t = useT();
  const settings = useSyncExternalStore(subscribeVoiceSettings, readVoiceSettings, serverVoiceSettings);
  const voices = useVoices();
  const [test, setTest] = useState<SpeechState | null>(null);
  const speech = useRef<ReturnType<typeof createDeviceSpeech> | null>(null);

  useEffect(() => {
    speech.current = createDeviceSpeech(
      "speechSynthesis" in window ? window.speechSynthesis : undefined,
      (value) => new SpeechSynthesisUtterance(value),
      setTest,
      readVoiceSettings,
    );
    return () => {
      speech.current?.dispose();
      speech.current = null;
    };
  }, []);

  const fallback = mandarinVoice(voices);
  const chosen = settings.voice && voices.some((voice) => voice.voiceURI === settings.voice) ? settings.voice : null;
  const selected = voices.find((voice) => voice.voiceURI === chosen);
  const speaking = test?.active === "voice-test";
  const changed =
    settings.voice !== defaultVoiceSettings.voice ||
    settings.rate !== defaultVoiceSettings.rate ||
    settings.pitch !== defaultVoiceSettings.pitch ||
    settings.volume !== defaultVoiceSettings.volume;
  // A new choice is heard at once, the way it will sound in study.
  const update = (patch: Parameters<typeof saveVoiceSettings>[0]) => {
    saveVoiceSettings(patch);
    if (speaking) {
      speech.current?.stop();
      speech.current?.speak("voice-test", sample);
    }
  };

  return (
    <Card className="mb-[26px] block gap-0 rounded-(--radius) bg-surface p-6">
      <h2 id="voice-title"><T>Pronunciation voice</T></h2>
      <p className="mb-5 max-w-[60ch] text-muted-foreground">
        <T>Used everywhere Chinese can be played: lessons, writing, Express and Listen and pick.</T>
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
        <Field label={t("Voice")} htmlFor="voice-choice">
          <Select
            value={chosen ?? automatic}
            onValueChange={(value) => update({ voice: value === automatic ? null : value })}
            disabled={!voices.length}
          >
            <SelectTrigger id="voice-choice" className="w-full max-w-md min-w-0 *:data-[slot=select-value]:truncate">
              <SelectValue placeholder={t("No Mandarin voice found")} />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              <SelectItem value={automatic}>
                {fallback ? t("Automatic · {name}", { name: fallback.name }) : t("Automatic · no on-device voice")}
              </SelectItem>
              {voices.map((voice) => (
                <SelectItem key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.name} · {voice.localService ? "on device" : "online"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {selected && !selected.localService ? (
          <p className="-mt-3 text-(length:--type-label) text-muted-foreground">
            Online voices send the text to your browser&apos;s speech service and need a connection.
          </p>
        ) : null}
        <div className="grid gap-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <Choice
            label={t("Speed")}
            id="voice-rate"
            value={settings.rate}
            options={rateOptions}
            onChange={(rate) => update({ rate })}
          />
          <Choice
            label={t("Pitch")}
            id="voice-pitch"
            value={settings.pitch}
            options={pitchOptions}
            onChange={(pitch) => update({ pitch })}
          />
          <Choice
            label={t("Volume")}
            id="voice-volume"
            value={settings.volume}
            options={volumeOptions}
            onChange={(volume) => update({ volume })}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            aria-pressed={speaking}
            disabled={!voices.length}
            onClick={() => speech.current?.speak("voice-test", sample)}
          >
            {speaking ? <StopIcon aria-hidden="true" /> : <SpeakerIcon aria-hidden="true" />}
            {speaking ? t("Stop") : t("Play a test sentence")}
          </Button>
          <span className="zh text-(length:--type-chinese-compact)" lang="zh-Hans">
            {sample}
          </span>
          {changed ? (
            <Button variant="ghost" onClick={() => update({ ...defaultVoiceSettings })}>
              <RestartIcon aria-hidden="true" />
              <T>Reset</T>
            </Button>
          ) : null}
        </div>
        {test?.status === "error" || test?.status === "unavailable" || test?.status === "unsupported" ? (
          <StudyAlert variant="error" role="status">
            {test.message}
          </StudyAlert>
        ) : null}
      </div>
    </Card>
  );
}
