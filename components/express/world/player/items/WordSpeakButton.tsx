"use client";

import type { ReactNode } from "react";
import { SpeakerIcon } from "@/components/icons";
import { usePronunciation } from "@/components/pronunciation/Pronunciation";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/LanguageProvider";

export function WordSpeakButton({
  id,
  hanzi,
  label,
}: {
  id: string;
  hanzi: string;
  label?: ReactNode;
}) {
  const t = useT();
  const speech = usePronunciation();
  const audioId = `world-item:${id}`;
  const playing = speech?.state.active === audioId;
  const available = Boolean(speech?.state.available);

  if (!available) return null;

  return (
    <Button
      variant="secondary"
      size={label ? "sm" : "icon"}
      aria-pressed={playing}
      aria-label={playing ? t("Stop the word") : t("Play the word")}
      onClick={() => {
        if (!speech) return;
        if (playing) speech.stop();
        else speech.speak(audioId, hanzi);
      }}
    >
      <SpeakerIcon aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </Button>
  );
}
