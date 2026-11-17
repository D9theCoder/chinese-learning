import { tonePatterns, toneDistance, toneLabel, type Tone } from "@/lib/quiz/tones";

/** How a listening item is heard: a bundled recording (bare pinyin syllables)
 * or the device voice reading Hanzi. Bare pinyin never goes to the device voice. */
export type ListeningAudio =
  | { kind: "recording"; src: string | readonly string[] }
  | { kind: "voice"; hanzi: string };

export type ListeningOption = {
  id: string;
  /** What the tile shows. */
  label: string;
  /** Set to "zh-Hans" for Hanzi labels. */
  lang?: "zh-Hans";
};

export type ListeningChoices = { options: ListeningOption[]; answerId: string };

/** A correct listening item is worth one point; a miss is worth none. */
export const listeningPoints = (correct: boolean) => (correct ? 1 : 0);

const minOptions = 3;
const maxOptions = 4;

function shuffled<T>(values: readonly T[], random: () => number): T[] {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

/** Shuffled options from a target and a pool of candidates, with duplicates
 * (by label) removed so two tiles never read the same. Returns null when fewer
 * than three distinct options can be offered. Pass a seeded `random` so the
 * order is stable across server and client renders. */
export function listeningChoices(
  target: { label: string; lang?: "zh-Hans" },
  pool: readonly { label: string; lang?: "zh-Hans" }[],
  random: () => number,
  size = maxOptions,
): ListeningChoices | null {
  const seen = new Set([target.label]);
  const distractors: { label: string; lang?: "zh-Hans" }[] = [];
  for (const candidate of shuffled(pool, random)) {
    if (seen.has(candidate.label)) continue;
    seen.add(candidate.label);
    distractors.push(candidate);
    if (distractors.length >= Math.min(size, maxOptions) - 1) break;
  }
  if (distractors.length + 1 < minOptions) return null;
  const options = shuffled([target, ...distractors], random).map((entry, index) => ({
    id: String(index),
    label: entry.label,
    lang: entry.lang,
  }));
  const answer = options.find((option) => option.label === target.label);
  return answer ? { options, answerId: answer.id } : null;
}

/** Tone listening: hear a syllable or word, pick its tones. Distractors are
 * other tone patterns of the same length, nearest first, so length never gives
 * the answer away. */
export function toneListeningChoices(
  tones: readonly Tone[],
  random: () => number,
  size = maxOptions,
): ListeningChoices | null {
  const distractors = tonePatterns(tones.length)
    .filter((pattern) => toneDistance(pattern, tones) > 0)
    .map((pattern) => ({ pattern, key: toneDistance(pattern, tones) + random() * 0.9 }))
    .sort((a, b) => a.key - b.key)
    .slice(0, Math.min(size, maxOptions) - 1)
    .map(({ pattern }) => ({ label: toneLabel(pattern) }));
  return listeningChoices({ label: toneLabel(tones) }, distractors, random, size);
}
