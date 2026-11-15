"use client";
import { Card } from "@/components/ui/card";
import { T } from "@/components/ui/T";

/** CC BY-SA attribution for the bundled syllable clips. */
export function AudioCredits() {
  return (
    <Card className="mb-[26px] block gap-0 rounded-(--radius) bg-surface p-6">
      <h2><T>Audio credits</T></h2>
      <p className="m-0 text-(length:--type-label) text-muted-foreground">
        <T>Syllable recordings in the phonetic contrasts are by Chen Wang (audio-cmn), licensed CC BY-SA. Syllables are played in the first tone unless the lesson prints a tone mark.</T>{" "}
        <a href="https://github.com/hugolpz/audio-cmn" className="underline" rel="noreferrer">audio-cmn</a>
      </p>
    </Card>
  );
}
