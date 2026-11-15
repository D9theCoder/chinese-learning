import { object, records, text, type SourceObject } from "@/lib/corpus/content";

export type GrammarSteppedExample = {
  id: string;
  hanzi: string;
  pinyin: string | null;
  translation: string | null;
  isAid: boolean;
  context?: string;
  extra?: SourceObject;
};

export type SentenceChallenge = {
  exampleId: string;
  targetSentence: string;
  translation: string | null;
  isAid: boolean;
  /** Tokens in canonical order. */
  answerTokens: string[];
  /** Deterministically shuffled tokens for the tap word bank. */
  bankTokens: string[];
};

const TEMPLATE_MARKERS = /[…+~/]|S\+V|V1|O1|Sb\.|Sth\./u;

function cleanTopicExample(topicZh: string): string | null {
  const stripped = topicZh.replace(/\s*\([^)]*\)\s*$/u, "").replace(/\s*（[^）]*）\s*$/u, "").trim();
  if (!stripped || TEMPLATE_MARKERS.test(stripped)) return null;
  const hanCount = Array.from(stripped).filter((ch) => /\p{Script=Han}/u.test(ch)).length;
  if (hanCount < 3) return null;
  if (!/[。？！]$/u.test(stripped) && hanCount < 5) return null;
  return stripped;
}

function extractFromExplanation(explanationZh: string): string[] {
  const idx = explanationZh.indexOf("例如");
  if (idx === -1) return [];
  let slice = explanationZh.slice(idx + 2).replace(/^[:：\s]+/u, "");
  const stop = slice.search(/(?:注意|NOTE|\(=)/u);
  if (stop !== -1) slice = slice.slice(0, stop);
  return slice
    .split(/(?<=[。？！])/u)
    .map((part) => part.trim())
    .filter((part) => /\p{Script=Han}/u.test(part) && Array.from(part).filter((c) => /\p{Script=Han}/u.test(c)).length >= 2);
}

/**
 * Extracts stepped examples directly from a grammar record without inventing sentences.
 */
export function extractGrammarExamples(
  record: SourceObject,
  aids: Record<string, string> = {},
): GrammarSteppedExample[] {
  const out: GrammarSteppedExample[] = [];
  const rawExamples = records(record.examples);
  for (let i = 0; i < rawExamples.length; i++) {
    const ex = rawExamples[i];
    const hanzi = text(ex.hanzi);
    if (!hanzi) continue;
    const supplied = text(ex.translation) ?? text(ex.english);
    const aid = !supplied ? text(aids[hanzi]) : undefined;
    const extraEntries = Object.entries(ex).filter(
      ([key]) => !["id", "hanzi", "pinyin", "translation", "english"].includes(key),
    );
    out.push({
      id: text(ex.id) ?? `example-${i + 1}`,
      hanzi,
      pinyin: text(ex.pinyin) ?? null,
      translation: supplied ?? aid ?? null,
      isAid: Boolean(!supplied && aid),
      extra: extraEntries.length ? Object.fromEntries(extraEntries) : undefined,
    });
  }
  if (out.length) return out;

  // Source table rows (e.g., l04-g03 statement -> question)
  const rawTable = Array.isArray(record.table) ? record.table : [];
  for (let i = 0; i < rawTable.length; i++) {
    const row = object(rawTable[i]);
    const question = text(row.question);
    const statement = text(row.statement);
    if (question) {
      const aid = text(aids[question]);
      out.push({
        id: `table-${i + 1}`,
        hanzi: question,
        pinyin: null,
        translation: aid ?? null,
        isAid: Boolean(aid),
        context: statement ? `${statement} →` : undefined,
      });
    }
  }
  if (out.length) return out;

  // 例如：sentences inside explanation_zh
  const explanationZh = text(record.explanation_zh);
  if (explanationZh) {
    const extracted = extractFromExplanation(explanationZh);
    for (let i = 0; i < extracted.length; i++) {
      const hanzi = extracted[i];
      const aid = text(aids[hanzi]);
      out.push({
        id: `explanation-${i + 1}`,
        hanzi,
        pinyin: null,
        translation: aid ?? null,
        isAid: Boolean(aid),
      });
    }
  }
  if (out.length) return out;

  // Sentence-form topic_zh
  const topicZh = text(record.topic_zh);
  if (topicZh) {
    const topicSentence = cleanTopicExample(topicZh);
    if (topicSentence) {
      const aid = text(aids[topicSentence]) ?? text(aids[topicZh]);
      out.push({
        id: "topic-example",
        hanzi: topicSentence,
        pinyin: null,
        translation: aid ?? null,
        isAid: Boolean(aid),
      });
    }
  }
  return out;
}

function segmentChineseWords(sentence: string): string[] {
  const clean = sentence.replace(/[。？！，、；：.?!,;:"“”‘’'"\s]+/gu, " ").trim();
  if (!clean) return [];
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter("zh-Hans", { granularity: "word" });
    const words = [...segmenter.segment(clean)]
      .filter((seg) => seg.isWordLike && seg.segment.trim().length > 0)
      .map((seg) => seg.segment);
    if (words.length >= 2) return words;
  }
  const chars = Array.from(clean).filter((ch) => ch.trim().length > 0);
  return chars.length >= 2 ? chars : [];
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle(tokens: readonly string[], seedKey: string): string[] {
  const copy = [...tokens];
  if (copy.length <= 1) return copy;
  let state = hashSeed(seedKey) || 1;
  for (let i = copy.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  if (copy.every((tok, idx) => tok === tokens[idx])) {
    const first = copy.shift()!;
    copy.push(first);
  }
  return copy;
}

/**
 * Builds a deterministic word-order challenge from a grammar point's own stepped examples.
 * Returns null if no example segments into at least 2 tokens.
 */
export function buildSentenceChallenge(
  examples: readonly GrammarSteppedExample[],
  pointId: string,
): SentenceChallenge | null {
  for (const ex of examples) {
    const tokens = segmentChineseWords(ex.hanzi);
    if (tokens.length < 2) continue;
    return {
      exampleId: ex.id,
      targetSentence: ex.hanzi,
      translation: ex.translation,
      isAid: ex.isAid,
      answerTokens: tokens,
      bankTokens: deterministicShuffle(tokens, `${pointId}:${ex.id}`),
    };
  }
  return null;
}
