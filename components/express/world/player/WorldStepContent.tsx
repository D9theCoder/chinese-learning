"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { ExternalLinkIcon, SpeakerIcon } from "@/components/icons";
import { usePronunciation } from "@/components/pronunciation/Pronunciation";
import { Button } from "@/components/ui/button";
import { PinyinText } from "@/components/ui/pinyin-text";
import type { RegionItem, RegionStep } from "@/lib/express/world/items";
import type { ItemResponse, ItemResult } from "@/lib/express/world/scoring";
import type { WorldSoundEffect } from "@/lib/express/world/sound";
import type { CastMember, RegionWord } from "@/lib/express/world/types";
import { useT } from "@/lib/i18n/LanguageProvider";
import { cn } from "cn";
import { CastFigure, hasCastFigure } from "../cast/CastFigure";
import { WorldItemRenderer } from "./items/WorldItemRenderer";
import { WordSpeakButton } from "./items/WordSpeakButton";

export function WorldStepContent({
  step,
  poolById,
  words,
  castById,
  lessonHref,
  practiceResponse,
  practiceResult,
  onPracticeChange,
  onPracticeCheck,
  onContinue,
  onSound,
}: {
  step: RegionStep;
  poolById: ReadonlyMap<string, RegionItem>;
  words: Readonly<Record<string, RegionWord>>;
  castById: ReadonlyMap<string, CastMember>;
  lessonHref?: string | null;
  practiceResponse: ItemResponse;
  practiceResult: ItemResult | null;
  onPracticeChange: (response: ItemResponse) => void;
  onPracticeCheck: (response: ItemResponse, result: ItemResult) => void;
  onContinue: () => void;
  onSound?: (effect: WorldSoundEffect) => void;
}) {
  const t = useT();
  const speech = usePronunciation();

  switch (step.kind) {
    case "word": {
      const word = words[step.wordId];
      const hanzi = word?.hanzi ?? step.wordId;
      const href = word?.sourceHref ?? lessonHref;
      return (
        <div className="world-plate grid w-full max-w-sm justify-items-center gap-3 justify-self-center text-center" data-step-kind="word">
          <div className="flex items-center justify-center gap-2.5">
            <span lang="zh-Hans" className="font-hanzi text-(length:--type-review) leading-none">
              {hanzi}
            </span>
            {word?.hanzi ? <WordSpeakButton id={step.id} hanzi={word.hanzi} /> : null}
          </div>
          {word?.pinyin ? (
            <p className="pinyin m-0 text-(length:--type-title-compact) text-pinyin">
              <PinyinText>{word.pinyin}</PinyinText>
            </p>
          ) : null}
          {word?.meaning ? (
            <p className="meaning m-0 text-(length:--type-title-compact) font-medium text-foreground">
              {word.meaning}
            </p>
          ) : null}
          {href ? (
            <Link
              href={href}
              prefetch={false}
              className="inline-flex min-h-11 items-center gap-1 text-(length:--type-label) text-primary underline underline-offset-4"
            >
              <span>{t("See in lesson")}</span>
              <ExternalLinkIcon size={14} aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      );
    }

    case "dialogue": {
      // The first voice speaks from the left, the second from the right, like a chat.
      const order: string[] = [];
      for (const line of step.lines) if (!order.includes(line.castId)) order.push(line.castId);
      const available = Boolean(speech?.state.available);
      return (
        <ol className="world-chat" data-step-kind="dialogue" aria-label={t("Dialogue")}>
          {step.lines.map((line, index) => {
            const speaker = castById.get(line.castId);
            const audioId = `dialogue:${step.id}:${index}`;
            const playing = speech?.state.active === audioId;
            const side = order.indexOf(line.castId) % 2 === 0 ? "start" : "end";
            return (
              <li
                key={`${step.id}-${index}`}
                className="world-chat-line"
                data-side={side}
                style={{ "--line": index } as CSSProperties}
              >
                <span className="world-chat-avatar" aria-hidden="true">
                  {hasCastFigure(line.castId) ? (
                    <CastFigure castId={line.castId} variant="bust" />
                  ) : (
                    <span className="world-chat-initial">{(speaker?.name ?? line.castId).slice(0, 1)}</span>
                  )}
                </span>
                <div className={cn("world-chat-bubble", side === "start" && "world-paper")} data-playing={playing ? "" : undefined}>
                  <p className="world-chat-name">
                    {speaker?.name ?? line.castId}
                    {speaker?.hanzi ? <span lang="zh-Hans">{speaker.hanzi}</span> : null}
                  </p>
                  <p lang="zh-Hans" className="m-0 font-hanzi text-(length:--type-chinese-compact) leading-snug">
                    {line.hanzi}
                  </p>
                  <p className="pinyin m-0 text-(length:--type-label) text-pinyin">
                    <PinyinText>{line.pinyin}</PinyinText>
                  </p>
                  <p className="meaning m-0 text-(length:--type-label) text-muted-foreground">{line.english}</p>
                  {available ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="world-chat-play"
                      aria-pressed={playing}
                      aria-label={playing ? t("Stop the word") : t("Play line {number}", { number: index + 1 })}
                      onClick={() => {
                        if (!speech) return;
                        if (playing) speech.stop();
                        else speech.speak(audioId, line.hanzi);
                      }}
                    >
                      <SpeakerIcon size={18} aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      );
    }

    case "note":
    case "funFact": {
      const castId = step.castId ?? "ge-chan";
      const cast = castById.get(castId);
      const heading = step.kind === "funFact" ? t("Did you know?") : step.title;
      return (
        <figure className="world-tip" data-step-kind={step.kind} data-cast={castId}>
          {hasCastFigure(castId) ? <CastFigure castId={castId} className="world-tip-figure" /> : null}
          <div className="world-tip-card">
            <figcaption className="world-tip-speaker">
              {cast?.name ?? (castId === "ge-chan" ? "Ge-chan" : castId)}
              {cast?.hanzi ? <span lang="zh-Hans">{cast.hanzi}</span> : null}
            </figcaption>
            <h2 className="m-0 text-(length:--type-section) font-semibold leading-snug">{heading}</h2>
            <p className="m-0 text-(length:--type-body) leading-relaxed">
              <SpeakableText id={`tip:${step.id}`} text={step.text} />
            </p>
          </div>
        </figure>
      );
    }

    case "grammar":
      return (
        <div className="world-tip" data-step-kind="grammar">
          <div className="world-tip-card">
          <h2 className="m-0 text-(length:--type-section) font-semibold leading-snug">{step.title}</h2>
          <p className="m-0 text-(length:--type-body) leading-relaxed">
            <SpeakableText id={`grammar:${step.id}`} text={step.text} />
          </p>
          {lessonHref ? (
            <Link
              href={lessonHref}
              prefetch={false}
              className="inline-flex min-h-11 w-fit items-center gap-1 text-(length:--type-label) text-primary underline underline-offset-4"
            >
              <span>{t("See in lesson")}</span>
              <ExternalLinkIcon size={14} aria-hidden="true" />
            </Link>
          ) : null}
          </div>
        </div>
      );

    case "practice": {
      const item = poolById.get(step.itemId);
      if (!item) return null;
      return (
        <div className="world-plate grid gap-2" data-step-kind="practice" data-item-type={item.type}>
          <WorldItemRenderer
            item={item}
            words={words}
            mode="instant"
            value={practiceResponse}
            checkedResult={practiceResult}
            onChange={onPracticeChange}
            onCheck={onPracticeCheck}
            onContinue={onContinue}
            onSound={onSound}
          />
        </div>
      );
    }
  }
}

const hanRun = /(\p{Script=Han}+)/u;

/**
 * Tip text where every run of Chinese characters is a word you can tap to
 * hear (device voice). Without a voice the text stays plain.
 */
function SpeakableText({ id, text }: { id: string; text: string }) {
  const t = useT();
  const speech = usePronunciation();
  if (!speech?.state.available) return <>{text}</>;
  return (
    <>
      {text.split(hanRun).map((part, index) => {
        if (!hanRun.test(part)) return part;
        const audioId = `${id}:${index}`;
        const playing = speech.state.active === audioId;
        return (
          <Button
            key={audioId}
            variant="ghost"
            lang="zh-Hans"
            className="world-tip-word"
            aria-pressed={playing}
            aria-label={t("Play {word}", { word: part })}
            onClick={() => (playing ? speech.stop() : speech.speak(audioId, part))}
          >
            {part}
          </Button>
        );
      })}
    </>
  );
}
