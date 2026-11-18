"use client";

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
import { GeChanSprite } from "../art/ge-chan/GeChanSprite";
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
        <div className="grid justify-items-center gap-3 text-center" data-step-kind="word">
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

    case "dialogue":
      return (
        <div className="grid gap-5" data-step-kind="dialogue">
          {step.lines.map((line, index) => {
            const speaker = castById.get(line.castId);
            const audioId = `dialogue:${step.id}:${index}`;
            const playing = speech?.state.active === audioId;
            const available = Boolean(speech?.state.available);
            return (
              <div key={`${step.id}-${index}`} className="grid gap-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-(length:--type-label) font-semibold text-success-text">
                    {speaker?.name ?? line.castId}
                  </span>
                  {available ? (
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-pressed={playing}
                      aria-label={playing ? t("Stop the word") : t("Play line {number}", { number: index + 1 })}
                      onClick={() => {
                        if (!speech) return;
                        if (playing) speech.stop();
                        else speech.speak(audioId, line.hanzi);
                      }}
                    >
                      <SpeakerIcon size={15} aria-hidden="true" />
                    </Button>
                  ) : null}
                </div>
                <p lang="zh-Hans" className="m-0 font-hanzi text-(length:--type-chinese-compact) leading-snug">
                  {line.hanzi}
                </p>
                <p className="pinyin m-0 text-(length:--type-label) text-pinyin">
                  <PinyinText>{line.pinyin}</PinyinText>
                </p>
                <p className="meaning m-0 text-(length:--type-label) text-muted-foreground">{line.english}</p>
              </div>
            );
          })}
        </div>
      );

    case "note":
    case "funFact": {
      const cast = step.castId ? castById.get(step.castId) : undefined;
      const geChan = !step.castId || step.castId === "ge-chan";
      const heading = step.kind === "funFact" ? t("Did you know?") : step.title;
      return (
        <div className="flex items-end gap-1" data-step-kind={step.kind}>
          {geChan ? <GeChanSprite ground="night" mood="neutral" className="-mb-1 aspect-[2/3] h-28 w-auto shrink-0" /> : null}
          <div className="relative grid min-w-0 flex-1 gap-1.5 rounded-2xl bg-on-night px-4 py-3.5 text-night before:absolute before:bottom-5 before:-left-1.5 before:size-3 before:rotate-45 before:bg-on-night before:content-['']">
            {cast && !geChan ? <p className="m-0 text-(length:--type-label) font-semibold">{cast.name}</p> : null}
            <h2 className="m-0 text-(length:--type-section) font-semibold leading-snug">{heading}</h2>
            <p className="m-0 text-(length:--type-body) leading-relaxed">{step.text}</p>
          </div>
        </div>
      );
    }

    case "grammar":
      return (
        <div className="grid gap-2.5" data-step-kind="grammar">
          <h2 className="m-0 text-(length:--type-section) font-semibold leading-snug">{step.title}</h2>
          <p className="m-0 text-(length:--type-body) leading-relaxed">{step.text}</p>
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
      );

    case "practice": {
      const item = poolById.get(step.itemId);
      if (!item) return null;
      return (
        <div className="grid gap-2" data-step-kind="practice" data-item-type={item.type}>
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
