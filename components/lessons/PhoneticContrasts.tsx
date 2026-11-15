"use client";
import { useId } from "react";
import { Volume2, Square } from "lucide-react"; // swap with components/icons when the set lands
import { Button } from "@/components/ui/button";
import { usePronunciation } from "@/components/pronunciation/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { useT } from "@/lib/i18n/LanguageProvider";
import { syllableSample } from "@/lib/phonetics/samples";

export type ContrastGroup = { pair?: unknown; words?: unknown };

const chipClass = "min-h-[44px] min-w-[44px] px-4 text-(length:--type-chinese) font-medium";

/** Groups of printed syllable pairs; each syllable plays its recorded clip, and never falls back to the device voice. */
export function PhoneticContrasts({ groups }: { groups: readonly ContrastGroup[] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-6">
      {groups.map((group, index) => (
        <ContrastGroupColumn key={index} group={group} />
      ))}
    </div>
  );
}

function ContrastGroupColumn({ group }: { group: ContrastGroup }) {
  const pair = typeof group.pair === "string" ? group.pair : "";
  const words = Array.isArray(group.words) ? group.words.filter((word): word is string => typeof word === "string") : [];
  return (
    <div className="grid content-start gap-2">
      {pair ? <h4 className="m-0 text-(length:--type-section)"><PinyinText>{pair.replaceAll(" — ", " · ")}</PinyinText></h4> : null}
      <ul className="m-0 grid list-none gap-2 p-0">
        {words.map((word, index) => (
          <li key={`${word}-${index}`} className="m-0 flex flex-wrap items-center gap-2">
            <ContrastRow word={word} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ContrastRow({ word }: { word: string }) {
  const t = useT();
  const id = useId();
  const speech = usePronunciation();
  const syllables = word.split(" — ");
  if (syllables.length !== 2) return <span className="source-prose"><PinyinText>{word}</PinyinText></span>;
  const [first, second] = syllables;
  const samples = syllables.map(syllableSample);
  const pairActive = speech?.recording.active === `${id}:pair`;
  return (
    <>
      {syllables.map((syllable, position) => {
        const sample = samples[position];
        if (!sample) return <span key={position} className="source-prose px-2"><PinyinText>{syllable}</PinyinText></span>;
        const active = speech?.recording.active === `${id}:${position}`;
        return (
          <Button
            key={position}
            variant={active ? "default" : "secondary"}
            className={chipClass}
            disabled={!speech}
            aria-pressed={active}
            aria-label={t(active ? "Stop {syllable}" : "Play {syllable}", { syllable })}
            onClick={() => speech?.playRecording(`${id}:${position}`, sample.src)}
          >
            <PinyinText>{syllable}</PinyinText>
          </Button>
        );
      })}
      {samples[0] && samples[1] ? (
        <Button
          variant={pairActive ? "default" : "ghost"}
          size="icon"
          className="size-[44px]"
          disabled={!speech}
          aria-pressed={pairActive}
          aria-label={t(pairActive ? "Stop {first} then {second}" : "Play {first} then {second}", { first, second })}
          onClick={() => speech?.playRecording(`${id}:pair`, [samples[0]!.src, samples[1]!.src])}
        >
          {pairActive ? <Square aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
        </Button>
      ) : null}
    </>
  );
}
