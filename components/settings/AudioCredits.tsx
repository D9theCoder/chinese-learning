"use client";
import { T } from "@/components/ui/T";

/** CC BY-SA attribution for the bundled syllable clips. */
export function AudioCredits() {
  return (
    <p className="setting-row-note">
      <strong><T>Audio credits</T>:</strong>{" "}
      <T>Syllable recordings in the phonetic contrasts are by Chen Wang (audio-cmn), licensed CC BY-SA. Syllables are played in the first tone unless the lesson prints a tone mark.</T>{" "}
      <a href="https://github.com/hugolpz/audio-cmn" className="underline" rel="noreferrer">audio-cmn</a>
    </p>
  );
}
