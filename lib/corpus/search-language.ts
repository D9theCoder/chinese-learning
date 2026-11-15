import type { SearchLanguage } from "@/lib/corpus/search-options";

const han = /\p{Script=Han}/u;
const toneMarked = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/iu;
const toneDigit = /[a-zü][1-5]/iu;

/**
 * The language a term is searched in when the learner has not chosen one:
 * Han characters search Hanzi; Latin with tone marks or tone digits searches
 * pinyin; plain Latin searches every field, which for Latin text means pinyin
 * and English.
 */
export function detectSearchLanguage(term: string): SearchLanguage {
  const value = term.trim();
  if (han.test(value)) return "hanzi";
  if (toneMarked.test(value) || toneDigit.test(value)) return "pinyin";
  return "all";
}

/** Searching as you type starts at one Han character or two Latin letters. */
export function searchableAsYouType(term: string) {
  const value = term.trim();
  if (han.test(value)) return true;
  return (value.match(/\p{Letter}/gu) ?? []).length >= 2;
}
