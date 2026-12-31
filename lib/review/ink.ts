import { State } from "ts-fsrs";
import type { ReviewCard } from "@/lib/storage/db.client";

/** 0 to trace, 1 a third, 2 two thirds, 3 full ink. */
export type InkStep = 0 | 1 | 2 | 3;
export type Ink = { step: InkStep; fading: boolean };

export const NO_INK: Ink = { step: 0, fading: false };
const WEEK = 7;
/** The three-week line the app already calls "mature" (insights.ts). */
const MATURE = 21;

/**
 * How dark one word is. Darkness follows how long the memory lasts
 * (stability in days), not the chance of recall right now: FSRS brings a word
 * back at about 90% recall, so a recall scale would look black all the time.
 * A due word drops one step until it is reviewed; a word that has been learned
 * never returns to "to trace".
 */
export function inkOf(card: Pick<ReviewCard, "card" | "due" | "suspended">, now: number): Ink {
  const { state, reps, stability } = card.card;
  if (state === State.New || reps === 0) return NO_INK;
  const held: InkStep =
    state === State.Learning || state === State.Relearning || stability < WEEK ? 1 : stability < MATURE ? 2 : 3;
  const fading = !card.suspended && card.due <= now;
  return { step: fading ? (Math.max(1, held - 1) as InkStep) : held, fading };
}

const isDarker = (a: Ink, b: Ink) => a.step > b.step || (a.step === b.step && b.fading && !a.fading);

/** The darkest ink each word has earned. Only vocabulary recognition cards count: writing and grammar cards test something else. */
export function inkByWord(cards: readonly ReviewCard[], now: number): Map<string, Ink> {
  const words = new Map<string, Ink>();
  for (const card of cards) {
    if (card.kind !== "recognition" || !card.id.startsWith("vocab:")) continue;
    const ink = inkOf(card, now);
    const known = words.get(card.front);
    if (!known || isDarker(ink, known)) words.set(card.front, ink);
  }
  return words;
}

/**
 * How much of each lesson is in ink. A fading character is still in ink, so the
 * total is what the lessons add up to and `fading` is a part of `inked`.
 */
export function countInk(lessons: readonly { id: string; characters: string }[], characters: ReadonlyMap<string, Ink>) {
  const total = { inked: 0, fading: 0, trace: 0 };
  const byLesson = new Map<string, number>();
  for (const lesson of lessons) {
    let inked = 0;
    for (const character of lesson.characters) {
      const { step, fading } = characters.get(character) ?? NO_INK;
      if (step === 0) {
        total.trace += 1;
        continue;
      }
      inked += 1;
      if (fading) total.fading += 1;
    }
    total.inked += inked;
    byLesson.set(lesson.id, inked);
  }
  return { ...total, byLesson };
}

/** A character takes the ink of its best-remembered word. */
export function inkByCharacter(words: ReadonlyMap<string, Ink>): Map<string, Ink> {
  const characters = new Map<string, Ink>();
  for (const [word, ink] of words) {
    for (const character of new Set(word)) {
      const known = characters.get(character);
      if (!known || isDarker(ink, known)) characters.set(character, ink);
    }
  }
  return characters;
}
