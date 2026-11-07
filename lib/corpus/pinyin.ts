import { normalizePinyin } from "./content";

const VOWELS = "aeiouüêāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ";
const SYLLABLE = new RegExp(
  `(?:[zcs]h|[bpmfdtnlgkhjqxrzcsyw])?[${VOWELS}]+(?:ng|n|r)?(?![${VOWELS}])`,
  "gu",
);
const IGNORED = /[\s'’‵\-.…·,;:!?"“”()（）、，。！？]+/gu;

/** Pinyin with case, marks-vs-digits and separators removed, for loose matching. */
/** True when the text carries pinyin tone marks (first, second, third or fourth). */
export function hasToneMarks(value: string): boolean {
  return /[\u0300\u0301\u0304\u030c]/u.test(value.normalize("NFD"));
}

export function compactPinyin(value: string): string {
  return normalizePinyin(value).replace(IGNORED, "");
}

/** A typed pinyin query as compact letters: `zhe4 me` becomes `zheme`.
 * Returns undefined for queries that cannot be pinyin (Chinese, no letters). */
export function compactPinyinQuery(query: string): string | undefined {
  if (/\p{Script=Han}/u.test(query)) return undefined;
  const compact = compactPinyin(query.replace(/(?<=[a-zü])[1-5]/giu, ""));
  return /^[a-züêāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/u.test(compact) ? compact : undefined;
}

function syllables(pinyin: string): string[] | undefined {
  const compact = compactPinyin(pinyin);
  const found = [...pinyin.toLocaleLowerCase().replace(IGNORED, "").matchAll(SYLLABLE)].map(
    (match) => match[0],
  );
  return found.length > 0 && found.join("") === pinyin.toLocaleLowerCase().replace(IGNORED, "") &&
    compact.length > 0
    ? found
    : undefined;
}

export type PinyinLexicon = {
  words: ReadonlyMap<string, string>;
  characters: ReadonlyMap<string, string>;
  longest: number;
};

/** Words and single characters with printed pinyin, from source vocabulary. */
export function buildPinyinLexicon(
  entries: readonly object[],
): PinyinLexicon {
  const words = new Map<string, string>();
  const characters = new Map<string, string>();
  let longest = 1;
  for (const raw of entries) {
    const entry = raw as { hanzi?: unknown; pinyin?: unknown };
    if (typeof entry.hanzi !== "string" || typeof entry.pinyin !== "string") continue;
    const hanzi = Array.from(entry.hanzi).filter((char) => /\p{Script=Han}/u.test(char));
    const printed = entry.pinyin.toLocaleLowerCase().replace(IGNORED, "");
    if (hanzi.length === 0 || printed.length === 0) continue;
    const word = hanzi.join("");
    if (!words.has(word)) words.set(word, printed);
    longest = Math.max(longest, hanzi.length);
    const split = syllables(entry.pinyin);
    if (split?.length === hanzi.length)
      hanzi.forEach((char, index) => {
        if (!characters.has(char)) characters.set(char, split[index]);
      });
  }
  return { words, characters, longest };
}

/** Pinyin for Chinese text built from the lexicon; unknown characters are
 * skipped and Latin text is kept. Returns undefined when nothing resolves. */
export function derivePinyin(chinese: string, lexicon: PinyinLexicon): string | undefined {
  const chars = Array.from(chinese);
  const parts: string[] = [];
  let resolved = false;
  for (let index = 0; index < chars.length; ) {
    const char = chars[index];
    if (!/\p{Script=Han}/u.test(char)) {
      if (/[A-Za-z]/u.test(char)) {
        let end = index;
        while (end < chars.length && /[A-Za-z]/u.test(chars[end])) end++;
        parts.push(chars.slice(index, end).join(""));
        index = end;
      } else index++;
      continue;
    }
    let matched = false;
    for (let length = Math.min(lexicon.longest, chars.length - index); length >= 1; length--) {
      const slice = chars.slice(index, index + length);
      if (!slice.every((item) => /\p{Script=Han}/u.test(item))) continue;
      const pinyin =
        length === 1
          ? (lexicon.characters.get(slice[0]) ?? lexicon.words.get(slice[0]))
          : lexicon.words.get(slice.join(""));
      if (pinyin) {
        parts.push(pinyin);
        index += length;
        matched = resolved = true;
        break;
      }
    }
    if (!matched) index++;
  }
  return resolved ? parts.join(" ") : undefined;
}
