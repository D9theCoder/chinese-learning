import { normalizePinyinAnswer } from "@/lib/exercises/scoring";
import { seededRandom, shuffle } from "@/lib/random";
import type { RegionWord } from "./types";

export type PinyinChoiceInput = {
  id: string;
  hanzi: string;
  answer: string;
};

type Tone = 0 | 1 | 2 | 3 | 4;

type ParsedSyllable = {
  raw: string;
  base: string;
  initial: string;
  final: string;
  tone: Tone;
  capitalized: boolean;
  sepAfter: string;
};

const TONE_MARKS: Record<string, 1 | 2 | 3 | 4> = {
  "\u0304": 1,
  "\u0301": 2,
  "\u030C": 3,
  "\u0300": 4,
};

const MARKED_VOWELS: Record<string, readonly [string, string, string, string, string]> = {
  a: ["a", "ā", "á", "ǎ", "à"],
  e: ["e", "ē", "é", "ě", "è"],
  i: ["i", "ī", "í", "ǐ", "ì"],
  o: ["o", "ō", "ó", "ǒ", "ò"],
  u: ["u", "ū", "ú", "ǔ", "ù"],
  ü: ["ü", "ǖ", "ǘ", "ǚ", "ǜ"],
};

const INITIALS = [
  "zh", "ch", "sh",
  "b", "p", "m", "f", "d", "t", "n", "l",
  "g", "k", "h", "j", "q", "x",
  "r", "z", "c", "s", "y", "w",
] as const;

/** Standard Hanyu Pinyin base syllables (without tone marks, using `ü` for nü/lü/nüe/lüe). */
export const VALID_MANDARIN_SYLLABLES: ReadonlySet<string> = new Set([
  "a", "ai", "an", "ang", "ao",
  "ba", "bai", "ban", "bang", "bao", "bei", "ben", "beng", "bi", "bian", "biao", "bie", "bin", "bing", "bo", "bu",
  "ca", "cai", "can", "cang", "cao", "ce", "cen", "ceng", "cha", "chai", "chan", "chang", "chao", "che", "chen", "cheng", "chi", "chong", "chou", "chu", "chua", "chuai", "chuan", "chuang", "chui", "chun", "chuo", "ci", "cong", "cou", "cu", "cuan", "cui", "cun", "cuo",
  "da", "dai", "dan", "dang", "dao", "de", "dei", "den", "deng", "di", "dia", "dian", "diao", "die", "ding", "diu", "dong", "dou", "du", "duan", "dui", "dun", "duo",
  "e", "ei", "en", "eng", "er",
  "fa", "fan", "fang", "fei", "fen", "feng", "fo", "fou", "fu",
  "ga", "gai", "gan", "gang", "gao", "ge", "gei", "gen", "geng", "gong", "gou", "gu", "gua", "guai", "guan", "guang", "gui", "gun", "guo",
  "ha", "hai", "han", "hang", "hao", "he", "hei", "hen", "heng", "hong", "hou", "hu", "hua", "huai", "huan", "huang", "hui", "hun", "huo",
  "ji", "jia", "jian", "jiang", "jiao", "jie", "jin", "jing", "jiong", "jiu", "ju", "juan", "jue", "jun",
  "ka", "kai", "kan", "kang", "kao", "ke", "kei", "ken", "keng", "kong", "kou", "ku", "kua", "kuai", "kuan", "kuang", "kui", "kun", "kuo",
  "la", "lai", "lan", "lang", "lao", "le", "lei", "leng", "li", "lia", "lian", "liang", "liao", "lie", "lin", "ling", "liu", "lo", "long", "lou", "lu", "luan", "lun", "luo", "lü", "lüe",
  "ma", "mai", "man", "mang", "mao", "me", "mei", "men", "meng", "mi", "mian", "miao", "mie", "min", "ming", "miu", "mo", "mou", "mu",
  "na", "nai", "nan", "nang", "nao", "ne", "nei", "nen", "neng", "ni", "nian", "niang", "niao", "nie", "nin", "ning", "niu", "nong", "nou", "nu", "nuan", "nuo", "nü", "nüe",
  "o", "ou",
  "pa", "pai", "pan", "pang", "pao", "pei", "pen", "peng", "pi", "pian", "piao", "pie", "pin", "ping", "po", "pou", "pu",
  "qi", "qia", "qian", "qiang", "qiao", "qie", "qin", "qing", "qiong", "qiu", "qu", "quan", "que", "qun",
  "ran", "rang", "rao", "re", "ren", "reng", "ri", "rong", "rou", "ru", "rua", "ruan", "rui", "run", "ruo",
  "sa", "sai", "san", "sang", "sao", "se", "sen", "seng", "sha", "shai", "shan", "shang", "shao", "she", "shei", "shen", "sheng", "shi", "shou", "shu", "shua", "shuai", "shuan", "shuang", "shui", "shun", "shuo", "si", "song", "sou", "su", "suan", "sui", "sun", "suo",
  "ta", "tai", "tan", "tang", "tao", "te", "teng", "ti", "tian", "tiao", "tie", "ting", "tong", "tou", "tu", "tuan", "tui", "tun", "tuo",
  "wa", "wai", "wan", "wang", "wei", "wen", "weng", "wo", "wu",
  "xi", "xia", "xian", "xiang", "xiao", "xie", "xin", "xing", "xiong", "xiu", "xu", "xuan", "xue", "xun",
  "ya", "yan", "yang", "yao", "ye", "yi", "yin", "ying", "yo", "yong", "you", "yu", "yuan", "yue", "yun",
  "za", "zai", "zan", "zang", "zao", "ze", "zei", "zen", "zeng", "zha", "zhai", "zhan", "zhang", "zhao", "zhe", "zhei", "zhen", "zheng", "zhi", "zhong", "zhou", "zhu", "zhua", "zhuai", "zhuan", "zhuang", "zhui", "zhun", "zhuo", "zi", "zong", "zou", "zu", "zuan", "zui", "zun", "zuo",
]);

/**
 * Polyphonic (多音字) and citation-vs-neutral readings across the HSK corpus and
 * standard Mandarin. Merged with any per-region `words` readings at runtime so
 * no legitimately valid reading of a character can ever be offered as a wrong option.
 */
export const POLYPHONIC_READINGS: Readonly<Record<string, readonly string[]>> = {
  "一": ["yī", "yí", "yì", "yi"],
  "不": ["bù", "bú", "bu"],
  "好": ["hǎo", "hào"],
  "乐": ["lè", "yuè"],
  "便": ["biàn", "pián"],
  "行": ["xíng", "háng"],
  "觉": ["jué", "jiào"],
  "和": ["hé", "hè", "huó", "huò", "huo"],
  "还": ["hái", "huán"],
  "都": ["dōu", "dū"],
  "为": ["wèi", "wéi"],
  "长": ["cháng", "zhǎng"],
  "重": ["zhòng", "chóng"],
  "了": ["le", "liǎo"],
  "得": ["de", "dé", "děi"],
  "地": ["dì", "de"],
  "的": ["de", "dí", "dì"],
  "着": ["zhe", "zháo", "zhuó", "zhāo"],
  "教": ["jiāo", "jiào"],
  "哪": ["nǎ", "něi", "na"],
  "那": ["nà", "nèi"],
  "这": ["zhè", "zhèi"],
  "谁": ["shéi", "shuí"],
  "什": ["shén", "shí"],
  "干": ["gān", "gàn"],
  "只": ["zhǐ", "zhī"],
  "会": ["huì", "kuài"],
  "要": ["yào", "yāo"],
  "分": ["fēn", "fèn"],
  "少": ["shǎo", "shào"],
  "发": ["fā", "fà"],
  "漂": ["piào", "piāo", "piǎo"],
  "看": ["kàn", "kān"],
  "间": ["jiān", "jiàn"],
  "没": ["méi", "mò"],
  "几": ["jǐ", "jī"],
  "差": ["chà", "chā", "chāi", "cī"],
  "更": ["gèng", "gēng"],
  "假": ["jiǎ", "jià"],
  "大": ["dà", "dài"],
  "给": ["gěi", "jǐ"],
  "过": ["guò", "guo"],
  "校": ["xiào", "jiào"],
  "数": ["shù", "shǔ"],
  "种": ["zhǒng", "zhòng"],
  "难": ["nán", "nàn"],
  "应": ["yīng", "yìng"],
  "空": ["kōng", "kòng"],
  "倒": ["dǎo", "dào"],
  "处": ["chù", "chǔ"],
  "相": ["xiāng", "xiàng"],
  "兴": ["xìng", "xīng"],
  "落": ["luò", "là", "lào"],
  "切": ["qiē", "qiè"],
  "背": ["bèi", "bēi"],
  "转": ["zhuǎn", "zhuàn"],
  "量": ["liàng", "liáng"],
  "省": ["shěng", "xǐng"],
  "率": ["lǜ", "shuài"],
  "传": ["chuán", "zhuàn"],
  "系": ["xì", "jì", "xi"],
  "角": ["jiǎo", "jué"],
  "中": ["zhōng", "zhòng"],
  "正": ["zhèng", "zhēng"],
  "作": ["zuò", "zuō"],
  "呢": ["ne", "ní"],
  "吗": ["ma", "má", "mǎ"],
  "吧": ["ba", "bā"],
  "啊": ["a", "ā", "á", "ǎ", "à"],
  "呀": ["ya", "yā"],
  // Common characters that appear in both neutral-tone compounds and citation tone
  "上": ["shàng", "shang"],
  "下": ["xià", "xia"],
  "里": ["lǐ", "li"],
  "边": ["biān", "bian"],
  "子": ["zǐ", "zi"],
  "字": ["zì", "zi"],
  "气": ["qì", "qi"],
  "服": ["fú", "fu"],
  "生": ["shēng", "sheng"],
  "西": ["xī", "xi"],
  "谢": ["xiè", "xie"],
  "快": ["kuài", "kuai"],
  "方": ["fāng", "fang"],
  "是": ["shì", "shi"],
  "爸": ["bà", "ba"],
  "妈": ["mā", "ma"],
  "哥": ["gē", "ge"],
  "姐": ["jiě", "jie"],
  "弟": ["dì", "di"],
  "妹": ["mèi", "mei"],
  "们": ["men", "mén"],
  "么": ["me", "mó", "yāo"],
  "欢": ["huān", "huan"],
  "思": ["sī", "si"],
  "候": ["hòu", "hou"],
  "亮": ["liàng", "liang"],
  "识": ["shí", "shi"],
  "友": ["yǒu", "you"],
  "诉": ["sù", "su"],
  "道": ["dào", "dao"],
  "事": ["shì", "shi"],
  "宜": ["yí", "yi"],
  "夫": ["fū", "fu"],
  "头": ["tóu", "tou"],
  "天": ["tiān", "tian"],
};

const CONFUSABLE_INITIALS: Readonly<Record<string, readonly string[]>> = {
  zh: ["z", "ch", "j", "sh"],
  z: ["zh", "c", "s", "j"],
  ch: ["c", "zh", "q", "sh"],
  c: ["ch", "z", "s", "q"],
  sh: ["s", "ch", "x", "zh"],
  s: ["sh", "c", "z", "x"],
  j: ["q", "x", "z", "zh"],
  q: ["j", "x", "c", "ch"],
  x: ["j", "q", "s", "sh"],
  b: ["p", "m", "d", "f"],
  p: ["b", "m", "t", "f"],
  m: ["n", "b", "p", "l"],
  f: ["h", "b", "p", "w"],
  d: ["t", "n", "l", "b"],
  t: ["d", "n", "l", "p"],
  n: ["l", "m", "d", "t"],
  l: ["n", "r", "d", "t"],
  g: ["k", "h", "d", "b"],
  k: ["g", "h", "t", "p"],
  h: ["f", "k", "g", "x"],
  r: ["l", "zh", "sh", "n"],
  y: ["l", "n", "j", "x", "w"],
  w: ["h", "f", "b", "m", "y"],
  "": ["h", "y", "w", "n", "l"],
};

const CONFUSABLE_FINALS: Readonly<Record<string, readonly string[]>> = {
  in: ["ing", "en", "ian", "iu", "i"],
  ing: ["in", "eng", "iang", "ong", "i"],
  en: ["eng", "in", "an", "un", "e"],
  eng: ["en", "ing", "ang", "ong", "e"],
  an: ["ang", "en", "ian", "ai", "ao"],
  ang: ["an", "eng", "iang", "ong", "ao"],
  ian: ["iang", "in", "an", "iao", "ie"],
  iang: ["ian", "ing", "ang", "iong", "iao"],
  uan: ["uang", "un", "an", "ui", "uo"],
  uang: ["uan", "ang", "ong", "uo"],
  u: ["ü", "ou", "uo", "o", "i"],
  ü: ["u", "i", "üe", "iu"],
  üe: ["ue", "uo", "ie", "ü"],
  ue: ["uo", "ie", "u", "ui"],
  ao: ["ou", "an", "ai", "iao", "a"],
  ou: ["ao", "uo", "u", "o", "ong"],
  ai: ["ei", "an", "ao", "a", "ie"],
  ei: ["ai", "ie", "en", "i", "ui"],
  ie: ["ei", "ia", "ue", "i", "e"],
  ia: ["ie", "iao", "ian", "a", "i"],
  iao: ["iu", "ao", "ian", "ia"],
  iu: ["ui", "iao", "ou", "in", "u"],
  ui: ["iu", "ei", "un", "uo", "u"],
  uo: ["ou", "u", "o", "ua", "ui"],
  ua: ["uo", "a", "u", "uai"],
  uai: ["ui", "ai", "ua", "uan"],
  ong: ["eng", "ang", "un", "ou", "ing"],
  iong: ["ong", "ing", "iang", "iu"],
  un: ["ong", "en", "ui", "uan", "u"],
  a: ["e", "o", "ai", "ao", "an"],
  e: ["o", "a", "ei", "en", "ie"],
  o: ["e", "uo", "ou", "a", "u"],
  i: ["u", "ü", "ei", "in", "ie"],
  er: ["e", "en", "a", "o", "ai"],
};

const HANZI_CHAR = /\p{Script=Han}/u;

function stripTone(raw: string): { base: string; tone: Tone } {
  const nfd = raw.toLocaleLowerCase().normalize("NFD");
  let tone: Tone = 0;
  const kept: string[] = [];
  for (const ch of nfd) {
    const mark = TONE_MARKS[ch];
    if (mark !== undefined) {
      tone = mark;
      continue;
    }
    kept.push(ch);
  }
  return { base: kept.join("").normalize("NFC").replace(/v/gu, "ü"), tone };
}

function splitInitialFinal(base: string): { initial: string; final: string } {
  for (const initial of INITIALS) {
    if (base.startsWith(initial) && base.length > initial.length) {
      return { initial, final: base.slice(initial.length) };
    }
  }
  return { initial: "", final: base };
}

/** Places a Mandarin tone mark on a base syllable following standard Hanyu Pinyin rules. */
export function applyToneToSyllable(base: string, tone: Tone, capitalized = false): string {
  const lower = base.toLocaleLowerCase().replace(/v/gu, "ü");
  let marked = lower;
  if (tone >= 1 && tone <= 4) {
    let targetIndex = -1;
    const aIdx = lower.indexOf("a");
    const eIdx = lower.indexOf("e");
    const ouIdx = lower.indexOf("ou");
    if (aIdx !== -1) targetIndex = aIdx;
    else if (eIdx !== -1) targetIndex = eIdx;
    else if (ouIdx !== -1) targetIndex = ouIdx;
    else {
      for (let i = lower.length - 1; i >= 0; i--) {
        if (MARKED_VOWELS[lower[i]]) {
          targetIndex = i;
          break;
        }
      }
    }
    if (targetIndex !== -1) {
      const vowel = lower[targetIndex];
      const replacement = MARKED_VOWELS[vowel]?.[tone] ?? vowel;
      marked = lower.slice(0, targetIndex) + replacement + lower.slice(targetIndex + 1);
    }
  }
  if (capitalized && marked.length > 0) {
    const [first, ...rest] = Array.from(marked);
    return first.toLocaleUpperCase() + rest.join("");
  }
  return marked;
}

/** Splits an unbroken pinyin chunk (no spaces or apostrophes) into valid Mandarin syllables via DP. */
function segmentChunk(chunk: string): { raw: string; base: string; tone: Tone }[] | null {
  const chars = Array.from(chunk);
  const n = chars.length;
  // Map each character index in `chars` to its base letter(s) and tone mark (if any).
  const strippedChars = chars.map((ch) => stripTone(ch));
  const memo = new Map<number, { raw: string; base: string; tone: Tone }[] | null>();

  function solve(start: number): { raw: string; base: string; tone: Tone }[] | null {
    if (start === n) return [];
    if (memo.has(start)) return memo.get(start)!;

    let best: { raw: string; base: string; tone: Tone }[] | null = null;
    // Try longest valid syllable first so e.g. `zhōng` isn't split into `z` + ...
    const maxLen = Math.min(7, n - start);
    for (let len = maxLen; len >= 1; len--) {
      let base = "";
      let toneCount = 0;
      let tone: Tone = 0;
      for (let k = start; k < start + len; k++) {
        base += strippedChars[k].base;
        if (strippedChars[k].tone !== 0) {
          toneCount += 1;
          tone = strippedChars[k].tone;
        }
      }
      if (toneCount > 1) continue;
      if (!VALID_MANDARIN_SYLLABLES.has(base)) continue;
      const tail = solve(start + len);
      if (tail !== null) {
        const raw = chars.slice(start, start + len).join("");
        const candidate = [{ raw, base, tone }, ...tail];
        if (!best || candidate.length < best.length) {
          best = candidate;
        }
      }
    }
    memo.set(start, best);
    return best;
  }

  return solve(0);
}

function parseAnswerSyllables(answer: string): ParsedSyllable[] {
  const trimmed = answer.trim();
  if (!trimmed) return [];
  const tokens = trimmed.split(/(\s+|['’\-])/u).filter((part) => part.length > 0);
  const parsed: ParsedSyllable[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (/^\s+$|^['’\-]$/u.test(token)) {
      if (parsed.length > 0) {
        parsed[parsed.length - 1].sepAfter += token;
      }
      continue;
    }
    const segs = segmentChunk(token);
    if (!segs) {
      // Fallback: keep unparsed token intact
      const { base, tone } = stripTone(token);
      const { initial, final } = splitInitialFinal(base);
      const [first] = Array.from(token);
      parsed.push({
        raw: token,
        base,
        initial,
        final,
        tone,
        capitalized: Boolean(first && first !== first.toLocaleLowerCase()),
        sepAfter: "",
      });
      continue;
    }
    for (const seg of segs) {
      const { initial, final } = splitInitialFinal(seg.base);
      const [first] = Array.from(seg.raw);
      parsed.push({
        raw: seg.raw,
        base: seg.base,
        initial,
        final,
        tone: seg.tone,
        capitalized: Boolean(first && first !== first.toLocaleLowerCase()),
        sepAfter: "",
      });
    }
  }
  return parsed;
}

function formatSyllables(syllables: readonly { base: string; tone: Tone; capitalized: boolean; sepAfter: string }[]): string {
  let out = "";
  for (let i = 0; i < syllables.length; i++) {
    const syl = syllables[i];
    const text = applyToneToSyllable(syl.base, syl.tone, syl.capitalized);
    out += text;
    if (i < syllables.length - 1) {
      const next = syllables[i + 1];
      if (syl.sepAfter) {
        out += syl.sepAfter;
      } else if (/^[aoe]/u.test(next.base)) {
        // Insert pinyin syllable-dividing apostrophe when a vowel-initial syllable follows directly.
        out += "'";
      }
    }
  }
  return out;
}

function buildDynamicPolyphoneMap(
  words?: Readonly<Record<string, Pick<RegionWord, "hanzi" | "pinyin">>>,
): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const [ch, readings] of Object.entries(POLYPHONIC_READINGS)) {
    const set = new Set<string>();
    for (const reading of readings) {
      set.add(normalizePinyinAnswer(reading, "strict"));
      set.add(normalizePinyinAnswer(stripTone(reading).base, "strict"));
    }
    map.set(ch, set);
  }
  if (words) {
    for (const word of Object.values(words)) {
      if (!word?.hanzi || !word.pinyin) continue;
      const hanChars = Array.from(word.hanzi).filter((ch) => HANZI_CHAR.test(ch));
      const syls = parseAnswerSyllables(word.pinyin);
      if (hanChars.length > 0 && hanChars.length === syls.length) {
        for (let i = 0; i < hanChars.length; i++) {
          const ch = hanChars[i];
          let set = map.get(ch);
          if (!set) {
            set = new Set<string>();
            map.set(ch, set);
          }
          set.add(normalizePinyinAnswer(syls[i].raw, "strict"));
          set.add(normalizePinyinAnswer(syls[i].base, "strict"));
        }
      }
    }
  }
  return map;
}

type ExclusionContext = {
  answerNorm: string;
  answerSyllables: readonly ParsedSyllable[];
  hanChars: readonly string[];
  allowedAt: readonly ReadonlySet<string>[];
  wholeWordExcluded: ReadonlySet<string>;
};

function buildExclusionContext(
  input: PinyinChoiceInput,
  words?: Readonly<Record<string, Pick<RegionWord, "hanzi" | "pinyin">>>,
): ExclusionContext {
  const answerSyllables = parseAnswerSyllables(input.answer);
  const hanChars = Array.from(input.hanzi).filter((ch) => HANZI_CHAR.test(ch));
  const aligned = hanChars.length > 0 && hanChars.length === answerSyllables.length;
  const polyphones = buildDynamicPolyphoneMap(words);

  const wholeWordExcluded = new Set<string>([
    normalizePinyinAnswer(input.answer, "strict"),
  ]);
  if (words) {
    const cleanHan = hanChars.join("");
    for (const word of Object.values(words)) {
      if (!word?.hanzi || !word.pinyin) continue;
      const wordHan = Array.from(word.hanzi).filter((ch) => HANZI_CHAR.test(ch)).join("");
      if (wordHan === cleanHan) {
        wholeWordExcluded.add(normalizePinyinAnswer(word.pinyin, "strict"));
      }
    }
  }

  const allowedAt: Set<string>[] = answerSyllables.map((syl, index) => {
    const allowed = new Set<string>();
    const answerMarked = applyToneToSyllable(syl.base, syl.tone);
    allowed.add(normalizePinyinAnswer(answerMarked, "strict"));
    // Neutral-tone variant of this syllable is always excluded as a distractor
    allowed.add(normalizePinyinAnswer(syl.base, "strict"));

    // Third-tone sandhi: any 3rd-tone syllable followed by another 3rd-tone syllable
    // is spoken as 2nd tone (e.g. 你好 nǐ hǎo -> ní hǎo).
    if (syl.tone === 3 && answerSyllables[index + 1]?.tone === 3) {
      allowed.add(normalizePinyinAnswer(applyToneToSyllable(syl.base, 2), "strict"));
    }

    // 一 sandhi (yī / yí / yì / yi)
    const isYi = aligned ? hanChars[index] === "一" : (input.hanzi.includes("一") && syl.base === "yi");
    if (isYi) {
      for (const reading of ["yī", "yí", "yì", "yi"]) {
        allowed.add(normalizePinyinAnswer(reading, "strict"));
      }
    }

    // 不 sandhi (bù / bú / bu)
    const isBu = aligned ? hanChars[index] === "不" : (input.hanzi.includes("不") && syl.base === "bu");
    if (isBu) {
      for (const reading of ["bù", "bú", "bu"]) {
        allowed.add(normalizePinyinAnswer(reading, "strict"));
      }
    }

    // Polyphonic readings for aligned Hanzi characters
    if (aligned) {
      const charReadings = polyphones.get(hanChars[index]);
      if (charReadings) {
        for (const reading of charReadings) {
          allowed.add(reading);
        }
      }
    }

    return allowed;
  });

  return {
    answerNorm: normalizePinyinAnswer(input.answer, "strict"),
    answerSyllables,
    hanChars,
    allowedAt,
    wholeWordExcluded,
  };
}

/**
 * Returns true when `candidate` must be excluded as a wrong option for `input`:
 * equal to the answer after Unicode/tone-number/spacing normalization, a neutral-tone
 * variant of the answer, a 3rd-tone / 一 / 不 sandhi reading, or a legitimately
 * valid reading built from polyphonic characters of `input.hanzi`.
 */
export function isForbiddenPinyinOption(
  input: PinyinChoiceInput,
  candidate: string,
  words?: Readonly<Record<string, Pick<RegionWord, "hanzi" | "pinyin">>>,
): boolean {
  const ctx = buildExclusionContext(input, words);
  return isExcludedCandidate(ctx, candidate);
}

function isExcludedCandidate(ctx: ExclusionContext, candidate: string): boolean {
  const norm = normalizePinyinAnswer(candidate, "strict");
  if (!norm || ctx.wholeWordExcluded.has(norm)) return true;

  const candSyllables = parseAnswerSyllables(candidate);
  if (candSyllables.length !== ctx.answerSyllables.length) return false;

  // If every single syllable position is a legitimately valid reading (answer, neutral variant,
  // sandhi form, or polyphonic reading of that Hanzi), the whole reading is excluded.
  const allPositionsAllowed = candSyllables.every((syl, idx) => {
    const sylNorm = normalizePinyinAnswer(applyToneToSyllable(syl.base, syl.tone), "strict");
    return ctx.allowedAt[idx].has(sylNorm);
  });
  return allPositionsAllowed;
}

function combineInitialFinal(initial: string, final: string): string | null {
  // Handle ü spelling rules for j/q/x/y vs n/l
  let f = final;
  if ((initial === "j" || initial === "q" || initial === "x" || initial === "y") && f.startsWith("ü")) {
    f = "u" + f.slice(1);
  }
  const combined = initial + f;
  return VALID_MANDARIN_SYLLABLES.has(combined) ? combined : null;
}

/**
 * Generates 4 deterministic pinyin multiple-choice options (the exact `item.answer`
 * plus 3 valid distractors built from tone variants and near-miss initials/finals)
 * while strictly enforcing the exclusion rules.
 */
export function generatePinyinChoices(
  item: PinyinChoiceInput,
  words?: Readonly<Record<string, Pick<RegionWord, "hanzi" | "pinyin">>>,
): string[] {
  const ctx = buildExclusionContext(item, words);
  const random = seededRandom(`pinyin-choice|${item.id}|${item.hanzi}|${item.answer}`);
  const answerSyllables = ctx.answerSyllables;

  const toneCandidates: string[] = [];
  const initialCandidates: string[] = [];
  const finalCandidates: string[] = [];
  const multiToneCandidates: string[] = [];

  // 1. Single-syllable tone variants (tones 1..4; never introduce neutral tone 0 as a distractor)
  for (let i = 0; i < answerSyllables.length; i++) {
    const syl = answerSyllables[i];
    for (const tone of [1, 2, 3, 4] as const) {
      if (tone === syl.tone) continue;
      const mutated = answerSyllables.map((s, idx) => (idx === i ? { ...s, tone } : s));
      toneCandidates.push(formatSyllables(mutated));
    }
  }

  // 2. Near-miss initial variants (keeping the syllable's tone, or tone 1 if originally neutral)
  for (let i = 0; i < answerSyllables.length; i++) {
    const syl = answerSyllables[i];
    const altInitials = CONFUSABLE_INITIALS[syl.initial] ?? [];
    for (const altInit of altInitials) {
      const base = combineInitialFinal(altInit, syl.final);
      if (!base || base === syl.base) continue;
      const mutated = answerSyllables.map((s, idx) => (idx === i ? { ...s, base } : s));
      initialCandidates.push(formatSyllables(mutated));
    }
  }

  // 3. Near-miss final variants
  for (let i = 0; i < answerSyllables.length; i++) {
    const syl = answerSyllables[i];
    const altFinals = CONFUSABLE_FINALS[syl.final] ?? [];
    for (const altFinal of altFinals) {
      const base = combineInitialFinal(syl.initial, altFinal);
      if (!base || base === syl.base) continue;
      const mutated = answerSyllables.map((s, idx) => (idx === i ? { ...s, base } : s));
      finalCandidates.push(formatSyllables(mutated));
    }
  }

  // 4. Two-syllable tone variants / combined initial+tone fallbacks for edge cases
  if (answerSyllables.length >= 2) {
    for (let i = 0; i < answerSyllables.length; i++) {
      for (let j = i + 1; j < answerSyllables.length; j++) {
        for (const t1 of [1, 2, 3, 4] as const) {
          if (t1 === answerSyllables[i].tone) continue;
          for (const t2 of [1, 2, 3, 4] as const) {
            if (t2 === answerSyllables[j].tone) continue;
            const mutated = answerSyllables.map((s, idx) =>
              idx === i ? { ...s, tone: t1 } : idx === j ? { ...s, tone: t2 } : s,
            );
            multiToneCandidates.push(formatSyllables(mutated));
          }
        }
      }
    }
  }

  const seenNorms = new Set<string>([ctx.answerNorm]);
  const distractors: string[] = [];

  function tryPickFrom(pool: readonly string[], limit: number) {
    const shuffled = shuffle(pool, random);
    let picked = 0;
    for (const cand of shuffled) {
      if (distractors.length >= 3 || picked >= limit) break;
      const norm = normalizePinyinAnswer(cand, "strict");
      if (seenNorms.has(norm)) continue;
      if (isExcludedCandidate(ctx, cand)) continue;
      seenNorms.add(norm);
      distractors.push(cand);
      picked += 1;
    }
  }

  // Balanced pedagogical mix: 1 tone variant + 1 near-miss initial + 1 near-miss final
  tryPickFrom(toneCandidates, 1);
  tryPickFrom(initialCandidates, 1);
  tryPickFrom(finalCandidates, 1);

  // Fill any remaining slots if a bucket had fewer valid options (e.g. monosyllables with few confusable initials)
  tryPickFrom(toneCandidates, 3);
  tryPickFrom(initialCandidates, 3);
  tryPickFrom(finalCandidates, 3);
  tryPickFrom(multiToneCandidates, 3);

  // Ultimate fallback: combine near-miss initial/final with alternate tones
  if (distractors.length < 3 && answerSyllables.length > 0) {
    const fallbackPool: string[] = [];
    const commonBases = ["ma", "ba", "da", "ta", "na", "la", "ga", "ka", "ha", "ji", "qi", "xi", "zhi", "chi", "shi"];
    for (const base of commonBases) {
      for (const tone of [1, 2, 3, 4] as const) {
        const mutated = answerSyllables.map((s, idx) => (idx === 0 ? { ...s, base, tone } : s));
        fallbackPool.push(formatSyllables(mutated));
      }
    }
    tryPickFrom(fallbackPool, 3);
  }

  return shuffle([item.answer, ...distractors.slice(0, 3)], random);
}
