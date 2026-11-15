import { normalizePinyin } from "@/lib/corpus/content";
import { buildPinyinLexicon, type PinyinLexicon } from "@/lib/corpus/pinyin";
import { toneSequence, type Tone } from "@/lib/quiz/tones";

const VOWELS = "aeiouüêāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ";
const SYLLABLE_RE = new RegExp(
  `(?:[zcs]h|[bpmfdtnlgkhjqxrwy])?[${VOWELS}]+(?:ng|n|r)?(?![${VOWELS}])`,
  "gu",
);

const TONE_MARKS: Record<string, Tone> = {
  ā: 1, ē: 1, ī: 1, ō: 1, ū: 1, ǖ: 1,
  á: 2, é: 2, í: 2, ó: 2, ú: 2, ǘ: 2,
  ǎ: 3, ě: 3, ǐ: 3, ǒ: 3, ǔ: 3, ǚ: 3,
  à: 4, è: 4, ì: 4, ò: 4, ù: 4, ǜ: 4,
};

const HAN_CHAR_RE = /^\p{Script=Han}$/u;
const PUNCTUATION_RE = /[\s'’‵\-.…·,;:!?"“”()（）【】《》、，。！？；：]+/gu;

export type PinyinSyllable = {
  /** Toned syllable when known (for example `nǐ`), or raw token for unknown text. */
  pinyin: string;
  /** Toneless normalized base (for example `ni` or `lü`). */
  toneless: string;
  /** Tone 1–5 when known, or null if unknown (for example unmapped Hanzi). */
  tone: Tone | null;
  /** Source Hanzi character if aligned to a single character. */
  hanzi: string | null;
};

export type SyllableMatchStatus = "heard" | "missed" | "substituted";

export type MatchedSyllable = {
  index: number;
  targetHanzi: string | null;
  targetPinyin: string;
  targetToneless: string;
  targetTone: Tone | null;
  heardText: string | null;
  heardPinyin: string | null;
  heardToneless: string | null;
  heardTone: Tone | null;
  status: SyllableMatchStatus;
  /** Present when the recognizer output shares the syllable base but differs in tone. */
  toneMismatch: boolean;
};

export type RecognitionMatchResult = {
  signal: "recognition";
  label: "What the recognizer heard";
  transcript: string;
  targetPinyin: string;
  heardPinyin: string;
  targetToneless: string;
  heardToneless: string;
  syllables: MatchedSyllable[];
  extraSyllables: string[];
  matchedCount: number;
  missedCount: number;
  substitutedCount: number;
  extraCount: number;
  totalCount: number;
  editDistance: number;
  score: number;
  passed: boolean;
  empty: boolean;
};

export type MatchSpeechInput = {
  targetHanzi: string;
  targetPinyin?: string | null;
  transcript: string;
  lexicon?: PinyinLexicon;
  /** Minimum score (0-100) considered a recognition pass. Default 65. */
  passThreshold?: number;
};

export const DEFAULT_MATCH_PASS_SCORE = 65;

const TONE_VOWEL_ORDER = ["a", "e", "o", "i", "u", "ü"] as const;
const MARKED_BY_TONE: Record<string, Record<1 | 2 | 3 | 4, string>> = {
  a: { 1: "ā", 2: "á", 3: "ǎ", 4: "à" },
  e: { 1: "ē", 2: "é", 3: "ě", 4: "è" },
  o: { 1: "ō", 2: "ó", 3: "ǒ", 4: "ò" },
  i: { 1: "ī", 2: "í", 3: "ǐ", 4: "ì" },
  u: { 1: "ū", 2: "ú", 3: "ǔ", 4: "ù" },
  ü: { 1: "ǖ", 2: "ǘ", 3: "ǚ", 4: "ǜ" },
};

function applyToneNumber(base: string, tone: Tone): string {
  if (tone === 5) return base;
  if (base.includes("a")) return base.replace("a", MARKED_BY_TONE.a[tone]);
  if (base.includes("e")) return base.replace("e", MARKED_BY_TONE.e[tone]);
  if (base.includes("ou")) return base.replace("o", MARKED_BY_TONE.o[tone]);
  for (let index = base.length - 1; index >= 0; index--) {
    const ch = base[index];
    if (ch in MARKED_BY_TONE) {
      return base.slice(0, index) + MARKED_BY_TONE[ch][tone] + base.slice(index + 1);
    }
  }
  for (const vowel of TONE_VOWEL_ORDER) {
    if (base.includes(vowel)) return base.replace(vowel, MARKED_BY_TONE[vowel][tone]);
  }
  return base;
}

/** Splits a pinyin string (tone marks or tone numbers 1–5) into syllables. */
export function splitPinyinSyllables(pinyin: string): PinyinSyllable[] {
  const cleaned = pinyin
    .normalize("NFC")
    .toLocaleLowerCase()
    .replace(/v/gu, "ü")
    .replace(/([a-züêāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])([1-5])/gu, "$1$2 ")
    .trim();
  if (!cleaned) return [];

  const result: PinyinSyllable[] = [];
  for (const chunk of cleaned.split(/[\s'’‵\-]+/u).filter(Boolean)) {
    const numberMatch = /^([a-züê]+)([1-5])$/u.exec(chunk);
    if (numberMatch) {
      const [, rawBase, digit] = numberMatch;
      const tone = Number(digit) as Tone;
      const matches = [...rawBase.matchAll(SYLLABLE_RE)].map((m) => m[0]);
      if (matches.length === 1 && matches[0] === rawBase) {
        result.push({
          pinyin: applyToneNumber(rawBase, tone),
          toneless: normalizePinyin(rawBase),
          tone,
          hanzi: null,
        });
        continue;
      }
    }

    const stripped = chunk.replace(PUNCTUATION_RE, "");
    if (!stripped) continue;
    SYLLABLE_RE.lastIndex = 0;
    const found: string[] = [];
    let cursor = 0;
    while (cursor < stripped.length) {
      const slice = stripped.slice(cursor);
      const numMatch = new RegExp(`^((?:[zcs]h|[bpmfdtnlgkhjqxrwy])?[${VOWELS}]+(?:ng|n|r)?)([1-5])`, "u").exec(slice);
      if (numMatch) {
        const tone = Number(numMatch[2]) as Tone;
        const base = normalizePinyin(numMatch[1]);
        result.push({
          pinyin: applyToneNumber(base, tone),
          toneless: base,
          tone,
          hanzi: null,
        });
        cursor += numMatch[0].length;
        continue;
      }
      SYLLABLE_RE.lastIndex = cursor;
      const match = SYLLABLE_RE.exec(stripped);
      if (match && match.index === cursor) {
        found.push(match[0]);
        const marked = [...match[0]].find((c) => TONE_MARKS[c]);
        const tone: Tone = marked ? TONE_MARKS[marked] : 5;
        result.push({
          pinyin: match[0],
          toneless: normalizePinyin(match[0]),
          tone,
          hanzi: null,
        });
        cursor += match[0].length;
      } else {
        // Unparsed fragment: keep as opaque token so alignment tracks mismatch honestly.
        const nextChar = stripped[cursor];
        if (!/[1-5]/u.test(nextChar)) {
          result.push({
            pinyin: nextChar,
            toneless: nextChar,
            tone: null,
            hanzi: null,
          });
        }
        cursor += 1;
      }
    }
  }
  return result;
}

function hanziChars(value: string): string[] {
  return Array.from(value).filter((char) => HAN_CHAR_RE.test(char));
}

function buildTargetCharFallback(targetHanzi: string, targetSyllables: readonly PinyinSyllable[]): Map<string, PinyinSyllable> {
  const map = new Map<string, PinyinSyllable>();
  const chars = hanziChars(targetHanzi);
  if (chars.length === targetSyllables.length) {
    chars.forEach((char, index) => {
      if (!map.has(char)) {
        map.set(char, { ...targetSyllables[index], hanzi: char });
      }
    });
  }
  return map;
}

/** Converts Chinese text or pinyin transcript into aligned pinyin syllables. */
export function textToPinyinSyllables(
  text: string,
  lexicon?: PinyinLexicon,
  fallbackChars?: ReadonlyMap<string, PinyinSyllable>,
): PinyinSyllable[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (!/\p{Script=Han}/u.test(trimmed)) {
    return splitPinyinSyllables(trimmed);
  }

  const chars = Array.from(trimmed);
  const syllables: PinyinSyllable[] = [];
  const activeLexicon = lexicon ?? buildPinyinLexicon([]);

  for (let index = 0; index < chars.length; ) {
    const ch = chars[index];
    if (!HAN_CHAR_RE.test(ch)) {
      if (/[A-Za-züêāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/u.test(ch)) {
        let end = index;
        while (end < chars.length && /[A-Za-züêāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ1-5'’\-]/u.test(chars[end])) {
          end += 1;
        }
        syllables.push(...splitPinyinSyllables(chars.slice(index, end).join("")));
        index = end;
      } else {
        index += 1;
      }
      continue;
    }

    let matched = false;
    for (let length = Math.min(activeLexicon.longest, chars.length - index); length >= 1; length--) {
      const slice = chars.slice(index, index + length);
      if (!slice.every((item) => HAN_CHAR_RE.test(item))) continue;
      const word = slice.join("");
      const lookedUp =
        length === 1
          ? (activeLexicon.characters.get(slice[0]) ?? activeLexicon.words.get(slice[0]))
          : activeLexicon.words.get(word);
      if (lookedUp) {
        const split = splitPinyinSyllables(lookedUp);
        if (split.length === slice.length) {
          split.forEach((syl, offset) => {
            syllables.push({ ...syl, hanzi: slice[offset] });
          });
          index += length;
          matched = true;
          break;
        } else if (length === 1 && split.length > 0) {
          syllables.push({ ...split[0], hanzi: slice[0] });
          index += 1;
          matched = true;
          break;
        }
      }
    }

    if (!matched) {
      const fallback = fallbackChars?.get(ch);
      if (fallback) {
        syllables.push({ ...fallback, hanzi: ch });
      } else {
        // Unknown character still occupies one syllable slot so edit distance counts it as a substitution.
        syllables.push({
          pinyin: ch,
          toneless: `han:${ch}`,
          tone: null,
          hanzi: ch,
        });
      }
      index += 1;
    }
  }

  return syllables;
}

type Op =
  | { type: "match"; targetIdx: number; heardIdx: number }
  | { type: "sub"; targetIdx: number; heardIdx: number }
  | { type: "del"; targetIdx: number }
  | { type: "ins"; heardIdx: number };

/** Wagner-Fischer alignment prioritizing toneless match, with small tone preference for tie-breaks. */
function alignSyllables(target: readonly PinyinSyllable[], heard: readonly PinyinSyllable[]): { ops: Op[]; distance: number } {
  const m = target.length;
  const n = heard.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  const rawDistance: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    dp[i][0] = i;
    rawDistance[i][0] = i;
  }
  for (let j = 1; j <= n; j++) {
    dp[0][j] = j;
    rawDistance[0][j] = j;
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const t = target[i - 1];
      const h = heard[j - 1];
      const sameToneless = t.toneless === h.toneless;
      const sameHanzi = t.hanzi !== null && h.hanzi !== null && t.hanzi === h.hanzi;
      const isMatch = sameToneless || sameHanzi;
      // Tiny tie-breaker (0.01) when tone differs so exact tone alignments win over off-tone duplicates.
      const subCost = isMatch
        ? (t.tone !== null && h.tone !== null && t.tone !== h.tone ? 0.01 : 0)
        : 1;
      const rawSubCost = isMatch ? 0 : 1;

      const matchScore = dp[i - 1][j - 1] + subCost;
      const delScore = dp[i - 1][j] + 1;
      const insScore = dp[i][j - 1] + 1;

      const best = Math.min(matchScore, delScore, insScore);
      dp[i][j] = best;
      if (best === matchScore) {
        rawDistance[i][j] = rawDistance[i - 1][j - 1] + rawSubCost;
      } else if (best === delScore) {
        rawDistance[i][j] = rawDistance[i - 1][j] + 1;
      } else {
        rawDistance[i][j] = rawDistance[i][j - 1] + 1;
      }
    }
  }

  const ops: Op[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const t = target[i - 1];
      const h = heard[j - 1];
      const sameToneless = t.toneless === h.toneless;
      const sameHanzi = t.hanzi !== null && h.hanzi !== null && t.hanzi === h.hanzi;
      const isMatch = sameToneless || sameHanzi;
      const subCost = isMatch
        ? (t.tone !== null && h.tone !== null && t.tone !== h.tone ? 0.01 : 0)
        : 1;
      if (Math.abs(dp[i][j] - (dp[i - 1][j - 1] + subCost)) < 1e-6) {
        ops.push({ type: isMatch ? "match" : "sub", targetIdx: i - 1, heardIdx: j - 1 });
        i -= 1;
        j -= 1;
        continue;
      }
    }
    if (i > 0 && Math.abs(dp[i][j] - (dp[i - 1][j] + 1)) < 1e-6) {
      ops.push({ type: "del", targetIdx: i - 1 });
      i -= 1;
    } else {
      ops.push({ type: "ins", heardIdx: j - 1 });
      j -= 1;
    }
  }

  ops.reverse();
  return { ops, distance: rawDistance[m][n] };
}

/**
 * Matches on-device Mandarin recognition transcript against a target word/phrase
 * by converting both to toned and toneless pinyin and aligning syllables via edit distance.
 */
export function matchSpeech(input: MatchSpeechInput): RecognitionMatchResult {
  const transcript = input.transcript.trim();
  const passThreshold = input.passThreshold ?? DEFAULT_MATCH_PASS_SCORE;
  const targetChars = hanziChars(input.targetHanzi);

  let targetSyllables: PinyinSyllable[];
  if (input.targetPinyin && input.targetPinyin.trim()) {
    targetSyllables = splitPinyinSyllables(input.targetPinyin);
    if (targetSyllables.length === targetChars.length) {
      targetSyllables = targetSyllables.map((syl, idx) => ({ ...syl, hanzi: targetChars[idx] }));
    }
  } else {
    targetSyllables = textToPinyinSyllables(input.targetHanzi, input.lexicon);
  }

  const targetFallback = buildTargetCharFallback(input.targetHanzi, targetSyllables);
  const heardSyllables = transcript
    ? textToPinyinSyllables(transcript, input.lexicon, targetFallback)
    : [];

  const { ops, distance } = alignSyllables(targetSyllables, heardSyllables);

  const matchedSyllables: MatchedSyllable[] = [];
  const extraSyllables: string[] = [];

  for (const op of ops) {
    if (op.type === "match" || op.type === "sub") {
      const t = targetSyllables[op.targetIdx];
      const h = heardSyllables[op.heardIdx];
      const toneMismatch =
        op.type === "match" &&
        t.tone !== null &&
        h.tone !== null &&
        t.tone !== h.tone;
      matchedSyllables.push({
        index: op.targetIdx,
        targetHanzi: t.hanzi,
        targetPinyin: t.pinyin,
        targetToneless: t.toneless,
        targetTone: t.tone,
        heardText: h.hanzi ?? h.pinyin,
        heardPinyin: h.pinyin,
        heardToneless: h.toneless,
        heardTone: h.tone,
        status: op.type === "match" ? "heard" : "substituted",
        toneMismatch,
      });
    } else if (op.type === "del") {
      const t = targetSyllables[op.targetIdx];
      matchedSyllables.push({
        index: op.targetIdx,
        targetHanzi: t.hanzi,
        targetPinyin: t.pinyin,
        targetToneless: t.toneless,
        targetTone: t.tone,
        heardText: null,
        heardPinyin: null,
        heardToneless: null,
        heardTone: null,
        status: "missed",
        toneMismatch: false,
      });
    } else {
      const h = heardSyllables[op.heardIdx];
      extraSyllables.push(h.pinyin);
    }
  }

  const totalCount = targetSyllables.length;
  const matchedCount = matchedSyllables.filter((s) => s.status === "heard").length;
  const missedCount = matchedSyllables.filter((s) => s.status === "missed").length;
  const substitutedCount = matchedSyllables.filter((s) => s.status === "substituted").length;
  const extraCount = extraSyllables.length;

  const denom = Math.max(totalCount, heardSyllables.length);
  const score =
    totalCount === 0 || heardSyllables.length === 0
      ? 0
      : Math.max(0, Math.round((1 - distance / denom) * 100));

  return {
    signal: "recognition",
    label: "What the recognizer heard",
    transcript,
    targetPinyin: targetSyllables.map((s) => s.pinyin).join(" "),
    heardPinyin: heardSyllables.map((s) => s.pinyin).join(" "),
    targetToneless: targetSyllables.map((s) => s.toneless).join(" "),
    heardToneless: heardSyllables.map((s) => s.toneless).join(" "),
    syllables: matchedSyllables,
    extraSyllables,
    matchedCount,
    missedCount,
    substitutedCount,
    extraCount,
    totalCount,
    editDistance: distance,
    score,
    passed: heardSyllables.length > 0 && matchedCount > 0 && score >= passThreshold,
    empty: heardSyllables.length === 0,
  };
}

/** Extracts expected tones from printed pinyin when available, falling back to lexicon-derived pinyin. */
export function expectedTonesForTarget(
  targetHanzi: string,
  targetPinyin?: string | null,
  lexicon?: PinyinLexicon,
): Tone[] | null {
  if (targetPinyin && targetPinyin.trim()) {
    const direct = toneSequence(targetPinyin);
    if (direct) return direct;
    const split = splitPinyinSyllables(targetPinyin);
    if (split.length && split.every((s) => s.tone !== null)) {
      return split.map((s) => s.tone as Tone);
    }
  }
  const derived = textToPinyinSyllables(targetHanzi, lexicon);
  if (derived.length && derived.every((s) => s.tone !== null)) {
    return derived.map((s) => s.tone as Tone);
  }
  return null;
}
