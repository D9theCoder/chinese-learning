"use client";

import { useState } from "react";
import { hasToneMarks } from "@/lib/corpus/pinyin";
import type { SentenceChallenge } from "@/lib/express/grammar-examples";

/** True when a textbook topic gloss contains tone-marked pinyin rather than English prose. */
export function isPrintedPinyin(value: string | undefined): boolean {
  return value !== undefined && hasToneMarks(value);
}

/** True when a Chinese example string contains speakable Hanzi without ellipsis placeholders. */
export function isSpeakableHanzi(value: string): boolean {
  return /\p{Script=Han}/u.test(value) && !/[.…]/u.test(value);
}

/** Shared word-bank sentence-builder state for grammar detail and world grammar cards. */
export function useSentenceChallenge(challenge: SentenceChallenge | null) {
  const [chosenIndices, setChosenIndices] = useState<number[]>([]);
  const [checkedOutcome, setCheckedOutcome] = useState<"correct" | "incorrect" | null>(null);

  function toggleTile(bankIdx: number) {
    setCheckedOutcome(null);
    setChosenIndices((prev) =>
      prev.includes(bankIdx) ? prev.filter((item) => item !== bankIdx) : [...prev, bankIdx],
    );
  }

  function checkSentence() {
    if (!challenge) return;
    const built = chosenIndices.map((idx) => challenge.bankTokens[idx]).join("");
    const expected = challenge.answerTokens.join("");
    setCheckedOutcome(built === expected ? "correct" : "incorrect");
  }

  function resetSentence() {
    setChosenIndices([]);
    setCheckedOutcome(null);
  }

  const builtSentence = challenge ? chosenIndices.map((idx) => challenge.bankTokens[idx]).join("") : "";

  return {
    chosenIndices,
    checkedOutcome,
    setCheckedOutcome,
    builtSentence,
    toggleTile,
    checkSentence,
    resetSentence,
  };
}
