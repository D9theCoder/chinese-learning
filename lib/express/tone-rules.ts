export type ToneNumber = 0 | 1 | 2 | 3 | 4;

export type ToneRuleId =
  | "third-tone-sandhi"
  | "bu-tone-sandhi"
  | "yi-tone-sandhi"
  | "neutral-tone";

export type PinyinSyllable = {
  /** Exact printed syllable slice; never rewritten. */
  raw: string;
  /** Base lowercase ASCII + ü letters with tone marks stripped. */
  base: string;
  /** Tone derived solely from printed diacritic marks (0 = unmarked/neutral). */
  tone: ToneNumber;
  /** Clause index so sandhi never crosses commas, periods, or slashes. */
  clause: number;
};

export type ToneRuleMatch = {
  rule: ToneRuleId;
  /** Exact syllable(s) in the printed pinyin that triggered this rule. */
  trigger: string;
};

const TONE_MARKS: Record<string, ToneNumber> = {
  "\u0304": 1,
  "\u0301": 2,
  "\u030c": 3,
  "\u0300": 4,
};

const VOWELS = "aeiouüêāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ";
const MANDARIN_SYLLABLE = new RegExp(
  `^(?:[zcs]h|[bpmfdtnlgkhjqxrzcsyw])?[${VOWELS}]+(?:ng|n|r)?$`,
  "u",
);
const SPLIT_SYLLABLES = new RegExp(
  `(?:[zcs]h|[bpmfdtnlgkhjqxrzcsyw])?[${VOWELS}]+(?:ng|n|r)?(?![${VOWELS}])`,
  "gu",
);
const CLAUSE_BREAK = /[,.;:!?。，！？；：、/()（）[\]「」“”"—–]+/u;
const HANZI_CHAR = /\p{Script=Han}/u;

function stripToneMarks(raw: string): { base: string; tone: ToneNumber } {
  const nfd = raw.toLocaleLowerCase().normalize("NFD");
  let tone: ToneNumber = 0;
  const kept: string[] = [];
  for (const ch of nfd) {
    const mark = TONE_MARKS[ch];
    if (mark !== undefined) {
      tone = mark;
      continue;
    }
    kept.push(ch);
  }
  return { base: kept.join("").normalize("NFC"), tone };
}

function tokenizePinyinWord(word: string, clause: number): PinyinSyllable[] {
  const clean = word.replace(/^['’`-]+|['’`-]+$/gu, "");
  if (!clean || !/[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/iu.test(clean)) return [];
  // Ignore English words or parenthetical alternatives like "(shuí)" if mixed with non-pinyin;
  // apostrophes explicitly separate syllables like "Xī'ān".
  const apostropheParts = clean.split(/['’]/u).filter(Boolean);
  const out: PinyinSyllable[] = [];
  for (const part of apostropheParts) {
    const lower = part.toLocaleLowerCase();
    const matches = [...lower.matchAll(SPLIT_SYLLABLES)].map((m) => m[0]);
    if (!matches.length || matches.join("") !== lower) return [];
    let offset = 0;
    for (const m of matches) {
      const rawSlice = part.slice(offset, offset + m.length);
      offset += m.length;
      const { base, tone } = stripToneMarks(rawSlice);
      if (!MANDARIN_SYLLABLE.test(base)) return [];
      out.push({ raw: rawSlice, base, tone, clause });
    }
  }
  return out;
}

/**
 * Splits printed pinyin into Mandarin syllables while preserving exact printed text
 * and tracking clause boundaries. Non-pinyin text yields an empty list or skips
 * non-pinyin tokens cleanly.
 */
export function parsePinyinSyllables(pinyin: string): PinyinSyllable[] {
  if (!pinyin || !pinyin.trim()) return [];
  const pieces = pinyin.split(/(\s+|[,.;:!?。，！？；：、/()（）[\]「」“”"—–]+)/u);
  const syllables: PinyinSyllable[] = [];
  let clause = 0;
  for (const piece of pieces) {
    if (!piece || /^\s+$/u.test(piece)) continue;
    if (CLAUSE_BREAK.test(piece)) {
      clause += 1;
      continue;
    }
    const wordSyllables = tokenizePinyinWord(piece, clause);
    if (wordSyllables.length) {
      syllables.push(...wordSyllables);
    } else {
      // Unrecognized token (e.g. English label) breaks adjacency.
      clause += 1;
    }
  }
  return syllables;
}

/**
 * Extracts consecutive pairs of Hanzi characters (without punctuation between them)
 * to confirm `不` or `一` sandhi context when Hanzi is supplied.
 */
function hasSandhiCharacterPair(hanzi: string | undefined, target: "不" | "一"): boolean {
  if (!hanzi) return true;
  const chars = Array.from(hanzi);
  for (let i = 0; i < chars.length - 1; i++) {
    if (chars[i] !== target) continue;
    const next = chars[i + 1];
    if (!HANZI_CHAR.test(next)) continue;
    if (target === "一") {
      // Ordinal (第一), weekday (星期一), month/date (一月, 一日, 一号), or compound digits (十一, 二十一)
      const prev = i > 0 ? chars[i - 1] : "";
      if (prev === "第" || prev === "十" || prev === "期" || prev === "拜") continue;
      if ("月日号年楼层课班".includes(next)) continue;
    }
    return true;
  }
  return false;
}

/**
 * Detects rule-driven tone-change notes from printed pinyin (never rewriting it).
 * Covers:
 * 1. Third-tone sandhi (two consecutive 3rd-tone syllables in the same clause)
 * 2. 不 sandhi (不 before a 4th-tone syllable, whether printed bù or bú)
 * 3. 一 sandhi (一 before a toned syllable in a connected word/phrase)
 * 4. Neutral tone (unmarked syllable following a toned syllable, or a standalone neutral Hanzi particle)
 */
export function detectToneChanges({
  hanzi,
  pinyin,
}: {
  hanzi?: string;
  pinyin?: string | null;
}): ToneRuleMatch[] {
  if (!pinyin) return [];
  const syllables = parsePinyinSyllables(pinyin);
  if (!syllables.length) return [];

  const seen = new Set<ToneRuleId>();
  const matches: ToneRuleMatch[] = [];

  function add(rule: ToneRuleId, trigger: string) {
    if (seen.has(rule)) return;
    seen.add(rule);
    matches.push({ rule, trigger });
  }

  const hasHanzi = Boolean(hanzi && HANZI_CHAR.test(hanzi));
  const allowsBu = !hasHanzi || hasSandhiCharacterPair(hanzi, "不");
  const allowsYi = !hasHanzi || hasSandhiCharacterPair(hanzi, "一");

  for (let i = 0; i < syllables.length - 1; i++) {
    const current = syllables[i];
    const next = syllables[i + 1];
    if (current.clause !== next.clause) continue;

    if (current.tone === 3 && next.tone === 3) {
      add("third-tone-sandhi", `${current.raw} ${next.raw}`);
    }

    if (
      allowsBu &&
      current.base === "bu" &&
      (current.tone === 4 || current.tone === 2) &&
      next.tone === 4 &&
      (!hasHanzi || hanzi!.includes("不"))
    ) {
      add("bu-tone-sandhi", `${current.raw} ${next.raw}`);
    }

    if (
      allowsYi &&
      current.base === "yi" &&
      (current.tone === 1 || current.tone === 2 || current.tone === 4) &&
      next.tone >= 1 &&
      (!hasHanzi || hanzi!.includes("一"))
    ) {
      add("yi-tone-sandhi", `${current.raw} ${next.raw}`);
    }
  }

  for (let i = 0; i < syllables.length; i++) {
    const current = syllables[i];
    if (current.tone !== 0) continue;
    const prev = i > 0 ? syllables[i - 1] : null;
    if (prev && prev.clause === current.clause && prev.tone > 0) {
      add("neutral-tone", `${prev.raw} ${current.raw}`);
      continue;
    }
    if (
      syllables.length === 1 &&
      hasHanzi &&
      Array.from(hanzi!).filter((ch) => HANZI_CHAR.test(ch)).length === 1 &&
      ["ma", "ne", "ba", "le", "de", "ge", "zi"].includes(current.base)
    ) {
      add("neutral-tone", current.raw);
    }
  }

  return matches;
}
