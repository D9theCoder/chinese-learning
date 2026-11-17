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

export type ListeningItemProps = {
  /** Stable per question; the item resets whenever it changes. */
  id: string;
  audio: ListeningAudio;
  /** The question, for example "Which word do you hear?". The heard text stays hidden until answered. */
  prompt: ReactNode;
  /** Three or four options, already shuffled (see `listeningChoices`). */
  options: readonly ListeningOption[];
  answerId: string;
  /** Shown in the result band once answered, for example the word that was played. */
  reveal?: ReactNode;
  onResult?: (result: ListeningResult) => void;
  /** Shown as the result band's Continue action; omit to leave the band without one. */
  onContinue?: () => void;
};

/** One listening item: play the audio, choose among 3-4 tiles, get instant
 * feedback and score 1 point. Presentational: the caller builds the options
 * and keeps the score. Render it under a `PronunciationProvider`. Playback is
 * always the learner's tap; nothing autoplays. The first pick locks the item. */
export function ListeningItem(props: ListeningItemProps) {
  return <ListeningItemBody key={props.id} {...props} />;
}

function ListeningItemBody({ id, audio, prompt, options, answerId, reveal, onResult, onContinue }: ListeningItemProps) {
  const t = useT();
  const speech = usePronunciation();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const audioId = `listening:${id}`;
  const recording = audio.kind === "recording";
  const playing = recording ? speech?.recording.active === audioId : speech?.state.active === audioId;
  const available = recording ? Boolean(speech) : Boolean(speech?.state.available);
  const answered = chosenId !== null;
  const correct = chosenId === answerId;

  function play() {
    if (!speech) return;
    if (playing) speech.stop();
    else if (audio.kind === "recording") speech.playRecording(audioId, audio.src);
    else speech.speak(audioId, audio.hanzi);
  }

  function choose(option: ListeningOption) {
    if (answered) return;
    setChosenId(option.id);
    const isRight = option.id === answerId;
    onResult?.({ chosenId: option.id, correct: isRight, points: listeningPoints(isRight) });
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
    <div className="grid gap-4" data-slot="listening-item" data-playing={playing || undefined} onKeyDown={onKeyDown}>
      <div className="grid justify-items-center gap-3 text-center">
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
          <PronunciationNotice />
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5" role="group" aria-label={t("Answers")}>
        {options.map((option, index) => (
          <ChoiceTile
            key={option.id}
            className="min-h-14"
            keyHint={index + 1}
            lang={option.lang}
            aria-disabled={answered || undefined}
            state={
              !answered
                ? "default"
                : option.id === answerId
                  ? "correct"
                  : option.id === chosenId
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
