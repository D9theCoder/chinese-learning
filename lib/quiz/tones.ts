/** Tone patterns read from printed pinyin, for the Tone Lantern game. Tones come
 * only from the diacritics the textbook printed; nothing is looked up or guessed. */
export type Tone = 1 | 2 | 3 | 4 | 5;

const marks: Record<string, Tone> = {
  ā: 1, ē: 1, ī: 1, ō: 1, ū: 1, ǖ: 1,
  á: 2, é: 2, í: 2, ó: 2, ú: 2, ǘ: 2,
  ǎ: 3, ě: 3, ǐ: 3, ǒ: 3, ǔ: 3, ǚ: 3,
  à: 4, è: 4, ì: 4, ò: 4, ù: 4, ǜ: 4,
};
const vowels = "aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ";
const syllable = new RegExp(
  `(?:[zcs]h|[bpmfdtnlgkhjqxrwy])?[${vowels}]+(?:ng|n|r)?(?![${vowels}])`,
  "uy",
);

/** One tone per syllable, or null when the pinyin cannot be split with
 * certainty. Syllables with no mark are the neutral tone (5). */
export function toneSequence(pinyin: string): Tone[] | null {
  const segments = pinyin.normalize("NFC").toLowerCase().split(/[\s'’\-]+/u).filter(Boolean);
  const tones: Tone[] = [];
  for (const segment of segments) {
    syllable.lastIndex = 0;
    let at = 0;
    while (at < segment.length) {
      syllable.lastIndex = at;
      const match = syllable.exec(segment);
      if (!match) return null;
      at += match[0].length;
      const marked = [...match[0]].find((character) => marks[character]);
      tones.push(marked ? marks[marked] : 5);
    }
  }
  return tones.length ? tones : null;
}

const hanCount = (value: string) => (value.match(/\p{Script=Han}/gu) ?? []).length;
const maxSyllables = 4;

/** The tone pattern a word can be quizzed on, or null when hearing it would be
 * ambiguous: erhua or unsplittable pinyin, tone-changing 一 and 不, a lone
 * neutral syllable, or two third tones in a row (spoken as 2nd + 3rd). */
export function quizTones(hanzi: string, pinyin: string): Tone[] | null {
  if (/[一不…]/u.test(hanzi) || /[^\p{L}\s'’\-]/u.test(pinyin)) return null;
  const tones = toneSequence(pinyin);
  if (!tones || tones.length !== hanCount(hanzi) || tones.length > maxSyllables) return null;
  if (tones[0] === 5) return null;
  if (tones.some((tone, index) => tone === 3 && tones[index + 1] === 3)) return null;
  return tones;
}

export const toneNames: Record<Tone, string> = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "neutral" };
export const toneKey = "Tone key: 1st high and flat · 2nd rising · 3rd dipping · 4th falling · neutral light and short.";
export const toneLabel = (tones: readonly Tone[]) => tones.map((tone) => toneNames[tone]).join(" + ");

/** Every pattern of the same length that could be heard instead. */
export function tonePatterns(length: number): Tone[][] {
  let patterns: Tone[][] = [[]];
  for (let index = 0; index < length; index++)
    patterns = patterns.flatMap((pattern) =>
      ([1, 2, 3, 4, 5] as Tone[])
        .filter((tone) => (index === 0 ? tone !== 5 : true) && !(tone === 3 && pattern[index - 1] === 3))
        .map((tone) => [...pattern, tone]),
    );
  return patterns;
}
export function toneDistance(a: readonly Tone[], b: readonly Tone[]) {
  return a.reduce((total, tone, index) => total + Number(tone !== b[index]), 0);
}
