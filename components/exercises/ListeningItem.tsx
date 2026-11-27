"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { SpeakerIcon } from "@/components/icons";
import { PronunciationNotice, usePronunciation } from "@/components/pronunciation/Pronunciation";
import { Button } from "@/components/ui/button";
import { ChoiceTile } from "@/components/ui/choice-tile";
import { ResultBand } from "@/components/ui/result-band";
import { listeningPoints, type ListeningAudio, type ListeningOption } from "@/lib/exercises/listening";
import { useT } from "@/lib/i18n/LanguageProvider";

export type ListeningResult = {
  chosenId: string;
  correct: boolean;
  /** One point for a correct pick, none otherwise. */
  points: 0 | 1;
};

export type ListeningItemOption = Omit<ListeningOption, "label"> & {
  label: ReactNode;
};

export type ListeningItemProps = {
  /** Stable per question; the item resets whenever it changes. */
  id: string;
  audio: ListeningAudio;
  /** The question, for example "Which word do you hear?". The heard text stays hidden until answered. */
  prompt: ReactNode;
  /** Three or four options, already shuffled (see `listeningChoices`). */
  options: readonly ListeningItemOption[];
  answerId: string;
  /** Shown in the result band once answered, for example the word that was played. */
  reveal?: ReactNode;
  /** `"instant"` (default) locks and shows ResultBand on first pick; `"deferred"` lets the learner pick/change without revealing until the end. */
  mode?: "instant" | "deferred";
  /** Controlled chosen option id (primarily for `"deferred"` mode). */
  value?: string | null;
  /** Called whenever a tile is chosen in `"deferred"` (or `"instant"`) mode. */
  onSelect?: (chosenId: string) => void;
  /** Tighter spacing for compact mobile player viewports. */
  compact?: boolean;
  onResult?: (result: ListeningResult) => void;
  /** Shown as the result band's Continue action; omit to leave the band without one. */
  onContinue?: () => void;
};

/** One listening item: play the audio, choose among 3-4 tiles, get instant
 * feedback (or defer reveal in `"deferred"` mode) and score 1 point. Presentational:
 * the caller builds the options and keeps the score. Render it under a
 * `PronunciationProvider`. Playback is always the learner's tap; nothing autoplays. */
export function ListeningItem(props: ListeningItemProps) {
  return <ListeningItemBody key={props.id} {...props} />;
}

function ListeningItemBody({
  id,
  audio,
  prompt,
  options,
  answerId,
  reveal,
  mode = "instant",
  value,
  onSelect,
  compact = false,
  onResult,
  onContinue,
}: ListeningItemProps) {
  const t = useT();
  const speech = usePronunciation();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const deferred = mode === "deferred";
  const activeChoice = value !== undefined ? value : chosenId;
  const audioId = `listening:${id}`;
  const recording = audio.kind === "recording";
  const playing = recording ? speech?.recording.active === audioId : speech?.state.active === audioId;
  const available = recording ? Boolean(speech) : Boolean(speech?.state.available);
  const answered = !deferred && activeChoice !== null;
  const correct = activeChoice === answerId;

  function play() {
    if (!speech) return;
    if (playing) speech.stop();
    else if (audio.kind === "recording") speech.playRecording(audioId, audio.src);
    else speech.speak(audioId, audio.hanzi);
  }

  function choose(option: ListeningItemOption) {
    if (answered) return;
    setChosenId(option.id);
    onSelect?.(option.id);
    if (!deferred) {
      const isRight = option.id === answerId;
      onResult?.({ chosenId: option.id, correct: isRight, points: listeningPoints(isRight) });
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const index = Number(event.key) - 1;
    if (Number.isInteger(index) && index >= 0 && index < options.length) {
      event.preventDefault();
      choose(options[index]);
    } else if (event.key === " " && !(event.target as HTMLElement).closest("button")) {
      event.preventDefault();
      play();
    }
  }

  return (
    <div className={compact ? "grid gap-3" : "grid gap-4"} data-slot="listening-item" data-playing={playing || undefined} onKeyDown={onKeyDown}>
      <div className={compact ? "grid justify-items-center gap-2 text-center" : "grid justify-items-center gap-3 text-center"}>
        <h2 className="m-0 text-(length:--type-title) leading-snug">{prompt}</h2>
        <Button
          className="listening-play"
          disabled={!available}
          aria-pressed={playing}
          aria-label={playing ? t("Stop the word") : t("Play the word")}
          onClick={play}
        >
          {playing ? (
            <span className="listening-bars" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          ) : (
            <SpeakerIcon aria-hidden="true" />
          )}
        </Button>
        {available ? (
          <p className="m-0 text-(length:--type-label) text-muted-foreground">
            {playing ? t("Listening…") : t("Tap to hear the word, as often as you like.")}
          </p>
        ) : speech?.state.status === "loading_voices" ? (
          <p className="m-0 text-(length:--type-label) text-muted-foreground" role="status">
            {t("Checking device pronunciation…")}
          </p>
        ) : (
          <PronunciationNotice required />
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5" role="group" aria-label={t("Answers")}>
        {options.map((option, index) => (
          <ChoiceTile
            key={option.id}
            className={`${compact ? "min-h-12" : "min-h-14"}${options.length === 5 && index === 4 ? " col-span-2" : ""}`}
            keyHint={index + 1}
            lang={option.lang}
            aria-disabled={answered || undefined}
            state={
              deferred
                ? activeChoice === option.id
                  ? "selected"
                  : "default"
                : !answered
                  ? "default"
                  : option.id === answerId
                    ? "correct"
                    : option.id === activeChoice
                      ? "incorrect"
                      : "default"
            }
            onClick={() => choose(option)}
          >
            {option.label}
          </ChoiceTile>
        ))}
      </div>
      {answered ? (
        <ResultBand
          outcome={correct ? "correct" : "incorrect"}
          message={reveal}
          action={
            onContinue ? (
              <Button onClick={onContinue} autoFocus>
                {t("Continue")}
              </Button>
            ) : null
          }
        />
      ) : null}
    </div>
  );
}
