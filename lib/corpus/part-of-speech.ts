/**
 * Full names for the part-of-speech abbreviations printed in the corpus.
 *
 * Built from an inventory of every `part_of_speech` value in `books/`
 * (2026-11-16; "mod." and "num.-m." came with the HSK 2 and 3 books on 2026-12-29,
 * named as those books print them): n. 155, v. 81, adj. 31, prop. 28, adv. 26, pron. 24, m. 22,
 * phrase 17, num. 16, part. 6, conj. 6, prep. 5, aux. 5, suf. 2, int. 2.
 * The corpus is not edited; a value missing here is shown as printed.
 * Names are English source strings for the i18n catalogue.
 */
export const partOfSpeechNames: Readonly<Record<string, string>> = {
  "n.": "noun",
  "v.": "verb",
  "adj.": "adjective",
  "prop.": "proper noun",
  "adv.": "adverb",
  "pron.": "pronoun",
  "m.": "measure word",
  phrase: "phrase",
  "num.": "numeral",
  "part.": "particle",
  "conj.": "conjunction",
  "prep.": "preposition",
  "aux.": "auxiliary verb",
  "suf.": "suffix",
  "int.": "interjection",
  "mod.": "modal verb",
  "num.-m.": "numeral-measure word",
};

/** The full name for a printed abbreviation, or the value as printed. */
export function partOfSpeechName(value: string, translate: (text: string) => string = (text) => text) {
  const key = value.trim();
  return Object.hasOwn(partOfSpeechNames, key) ? translate(partOfSpeechNames[key]) : value;
}
