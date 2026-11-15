import { syllableClips } from "@/lib/phonetics/syllables.generated";
/** App-added complete-syllable examples; never replacements for printed IPA. */
const initials: Record<string, readonly [string, string]> = {
  b: ["bo1", "bō"], p: ["po1", "pō"], m: ["mo1", "mō"], f: ["fa1", "fā"],
  d: ["da1", "dā"], t: ["ta1", "tā"], n: ["na1", "nā"], l: ["la1", "lā"],
  g: ["ga1", "gā"], k: ["ka1", "kā"], h: ["ha1", "hā"],
  zh: ["zhi1", "zhī"], ch: ["chi1", "chī"], sh: ["shi1", "shī"], r: ["ri4", "rì"],
  z: ["zi1", "zī"], c: ["ci1", "cī"], s: ["si1", "sī"],
  j: ["ji1", "jī"], q: ["qi1", "qī"], x: ["xi1", "xī"],
};
const finals: Record<string, readonly [string, string]> = {
  a: ["a1", "ā"], o: ["bo1", "bō"], e: ["e1", "ē"], i: ["yi1", "yī"],
  u: ["wu1", "wū"], ü: ["yu1", "yū"], er: ["er2", "ér"],
  ai: ["ai1", "āi"], ei: ["ei1", "ēi"], ao: ["ao1", "āo"], ou: ["ou1", "ōu"],
  an: ["an1", "ān"], en: ["en1", "ēn"], ang: ["ang1", "āng"],
  eng: ["deng1", "dēng"], ing: ["ying1", "yīng"], ong: ["gong1", "gōng"],
  ua: ["wa1", "wā"], uo: ["wo1", "wō"], uai: ["wai1", "wāi"], uei: ["wei1", "wēi"],
  uan: ["wan1", "wān"], uen: ["wen1", "wēn"], uang: ["wang1", "wāng"], ueng: ["weng1", "wēng"],
  ia: ["ya1", "yā"], ie: ["ye1", "yē"], iao: ["yao1", "yāo"], iou: ["you1", "yōu"],
  ian: ["yan1", "yān"], iang: ["yang1", "yāng"], iong: ["yong1", "yōng"],
  üe: ["yue1", "yuē"], üan: ["yuan1", "yuān"], ün: ["yun1", "yūn"],
};

export type PhoneticSample = { kind: "initials" | "finals"; token: string; clip: string; pinyin: string; src: string };
export function phoneticSample(field: string | undefined, printed: string): PhoneticSample | undefined {
  if (field !== "initials" && field !== "finals") return;
  const match = /^([a-zü]+)(?:\([a-zü]+\))?\s+\[[^\]]+\]$/u.exec(printed);
  if (!match) return;
  const token = match[1];
  const samples = field === "initials" ? initials : finals;
  const sample = Object.hasOwn(samples, token) ? samples[token] : undefined;
  if (!sample) return;
  const [clip, pinyin] = sample;
  return { kind: field, token, clip, pinyin, src: `/phonetics/${clip}.mp3` };
}

/** Recorded whole-syllable clip for a printed contrast syllable; undefined when upstream has none. */
export function syllableSample(printed: string): { clip: string; src: string } | undefined {
  const clip = Object.hasOwn(syllableClips, printed) ? syllableClips[printed] : undefined;
  return clip ? { clip, src: `/phonetics/syllables/${clip}.mp3` } : undefined;
}
