import grammarAssignments from "./curation/grammar.json";
import rawToneNotes from "./curation/study-aids/tone-notes.json";
import rawStudyTips from "./curation/study-aids/study-tips.json";
import rawFunFacts from "./curation/study-aids/fun-facts.json";
import { detectToneChanges, type ToneRuleId } from "./tone-rules";
import type { GrammarCategory } from "./types";

export type StudyAidStatus = "draft" | "reviewed";

export type ToneNoteEntry = {
  id: string;
  rule: ToneRuleId;
  status: StudyAidStatus;
  title: string;
  body: string;
  example?: string;
  source?: string;
  rationale?: string;
};

export type StudyTipEntry = {
  id: string;
  kind: "measure-word" | "character-component" | "usage-contrast" | "usage-hint";
  status: StudyAidStatus;
  title: string;
  body: string;
  match: {
    hanzi?: string[];
    itemIds?: string[];
    grammarIds?: string[];
  };
  source?: string;
  rationale?: string;
};

export type FunFactEntry = {
  id: string;
  status: StudyAidStatus;
  title: string;
  body: string;
  hanzi?: string;
  pinyin?: string;
  source?: string;
  rationale?: string;
};

export type GrammarRuleBubble = {
  pointId: string;
  category: GrammarCategory;
  pattern: string;
  title: string;
  body: string;
  href: string;
};

export type StepStudyAid =
  | {
      kind: "tone";
      id: string;
      rule: ToneRuleId;
      title: string;
      body: string;
      example?: string;
      trigger: string;
    }
  | {
      kind: "tip";
      id: string;
      title: string;
      body: string;
    }
  | {
      kind: "grammar";
      id: string;
      title: string;
      body: string;
      pointId: string;
      href: string;
    };

function isReviewed<T extends { status: string; source?: string; rationale?: string }>(entry: T): boolean {
  return (
    entry.status === "reviewed" &&
    Boolean((entry.source && entry.source.trim()) || (entry.rationale && entry.rationale.trim()))
  );
}

export const reviewedToneNotes: readonly ToneNoteEntry[] = (rawToneNotes as ToneNoteEntry[]).filter(isReviewed);
export const reviewedStudyTips: readonly StudyTipEntry[] = (rawStudyTips as StudyTipEntry[]).filter(isReviewed);
export const reviewedFunFacts: readonly FunFactEntry[] = (rawFunFacts as FunFactEntry[]).filter(isReviewed);

const grammarCategoryById = new Map<string, GrammarCategory>(
  (grammarAssignments as { pointId: string; category: GrammarCategory }[]).map((item) => [
    item.pointId,
    item.category,
  ]),
);

type GrammarTrigger = {
  pointId: string;
  pattern: string;
  title: string;
  body: string;
  test: (hanzi: string) => boolean;
};

const GRAMMAR_TRIGGERS: readonly GrammarTrigger[] = [
  {
    pointId: "dc2-ec1-l01-g01",
    pattern: "您好！",
    title: "Grammar: polite 您",
    body: "您 (nín) is the polite form of 你 for elders, teachers, and hosts.",
    test: (h) => h.includes("您好") || (h.includes("您") && !h.includes("贵姓")),
  },
  {
    pointId: "dc2-ec1-l03-g01",
    pattern: "您贵姓？",
    title: "Grammar: asking a surname politely",
    body: "贵姓 politely asks someone's surname; reply with 我姓…… without repeating 贵.",
    test: (h) => h.includes("贵姓"),
  },
  {
    pointId: "dc2-ec1-l04-g03",
    pattern: "一般疑问句 (吗)",
    title: "Grammar: yes-no questions with 吗",
    body: "Add 吗 at the end of a statement to turn it into a yes-no question without changing word order.",
    test: (h) => /[？?]/u.test(h) && h.includes("吗") && !h.includes("对吗"),
  },
  {
    pointId: "dc2-ec1-l02-g01",
    pattern: "……呢？",
    title: "Grammar: follow-up questions with 呢",
    body: "呢 at the end of a short question asks “and what about…?” based on context.",
    test: (h) => /[？?]/u.test(h) && /呢[？?]?$/u.test(h) && !h.includes("什么"),
  },
  {
    pointId: "dc2-ec1-l05-g01",
    pattern: "口 (measure word)",
    title: "Grammar: 口 for family size",
    body: "口 is the measure word specifically used when counting people in a family.",
    test: (h) => /口人/u.test(h),
  },
  {
    pointId: "dc2-ec1-l05-g02",
    pattern: "几 / 多少",
    title: "Grammar: 几 vs. 多少",
    body: "Use 几 for small expected numbers (usually under 10) and 多少 for larger or unknown quantities.",
    test: (h) => h.includes("几口") || h.includes("多少"),
  },
  {
    pointId: "dc2-ec1-l06-g04",
    pattern: "……多少钱一……？",
    title: "Grammar: asking prices",
    body: "Ask price per unit with 多少钱一 + measure word (for example 一斤 or 一杯).",
    test: (h) => /多少钱/u.test(h),
  },
  {
    pointId: "dc2-ec1-l07-g05",
    pattern: "……吧。",
    title: "Grammar: suggestions with 吧",
    body: "Adding 吧 at the end softens a statement into a friendly suggestion.",
    test: (h) => /吧[。！!]?$/u.test(h),
  },
  {
    pointId: "dc2-ec1-l08-g03",
    pattern: "……，对吗？",
    title: "Grammar: checking with 对吗",
    body: "Add ……，对吗？ after a statement to confirm whether something is right.",
    test: (h) => h.includes("对吗"),
  },
  {
    pointId: "dc2-ec1-l08-g05",
    pattern: "定语和“的”",
    title: "Grammar: modifiers with 的",
    body: "的 links a modifier (owner or description) to the noun that follows it.",
    test: (h) => /的[\p{Script=Han}]/u.test(h) && h.length >= 4,
  },
  {
    pointId: "dc2-ec1-l09-g01",
    pattern: "先……，然后……",
    title: "Grammar: 先……，然后…… sequence",
    body: "Links two actions in time order: do the first thing (先), then the next (然后).",
    test: (h) => h.includes("先") && h.includes("然后"),
  },
  {
    pointId: "dc2-ec1-l10-g02",
    pattern: "正反疑问句 (A不A)",
    title: "Grammar: A-not-A questions",
    body: "Repeat a verb or adjective with 不 in between (忙不忙, 好不好) to ask a yes-no question without 吗.",
    test: (h) => /([\p{Script=Han}])不\1/u.test(h),
  },
  {
    pointId: "dc2-ec1-l11-g02",
    pattern: "从……到……",
    title: "Grammar: 从……到…… span",
    body: "Marks a range from a starting point (从) to an ending point (到) in time or place.",
    test: (h) => h.includes("从") && h.includes("到"),
  },
  {
    pointId: "dc2-ec1-l12-g01",
    pattern: "对……感兴趣",
    title: "Grammar: 对……感兴趣",
    body: "Place the topic after 对 before 感兴趣 to say what someone is interested in.",
    test: (h) => h.includes("对") && h.includes("感兴趣"),
  },
  {
    pointId: "dc2-ec1-l12-g03",
    pattern: "还是",
    title: "Grammar: 还是 in choice questions",
    body: "Use 还是 between alternatives when asking the listener to pick one.",
    test: (h) => h.includes("还是"),
  },
  {
    pointId: "dc2-ec1-l14-g02",
    pattern: "一……就……",
    title: "Grammar: 一……就…… sequence",
    body: "Shows that the second action happens right after the first (“as soon as…”).",
    test: (h) => /一[\p{Script=Han}]+就/u.test(h),
  },
];

export function matchGrammarRuleBubbles({
  hanzi,
  excludePointId,
  bookId = "dc2-ec1",
}: {
  hanzi?: string;
  excludePointId?: string;
  bookId?: string;
}): GrammarRuleBubble[] {
  if (!hanzi) return [];
  const matches: GrammarRuleBubble[] = [];
  for (const trigger of GRAMMAR_TRIGGERS) {
    if (trigger.pointId === excludePointId) continue;
    if (!trigger.test(hanzi)) continue;
    const category = grammarCategoryById.get(trigger.pointId);
    if (!category) continue;
    matches.push({
      pointId: trigger.pointId,
      category,
      pattern: trigger.pattern,
      title: trigger.title,
      body: trigger.body,
      href: `/express/grammar/${category}/${trigger.pointId}?book=${encodeURIComponent(bookId)}`,
    });
  }
  return matches.slice(0, 2);
}

/**
 * Collects tone-change notes, curated study tips, and grammar-rule bubbles for one step.
 * Never invents missing textbook content and never rewrites printed pinyin.
 */
export function collectStepStudyAids({
  hanzi,
  pinyin,
  itemId,
  grammarId,
  bookId = "dc2-ec1",
}: {
  hanzi?: string;
  pinyin?: string | null;
  itemId?: string;
  grammarId?: string;
  bookId?: string;
}): StepStudyAid[] {
  const aids: StepStudyAid[] = [];
  const cleanHanzi = hanzi?.trim() ?? "";

  // 1. Rule-driven tone notes computed from printed pinyin
  const toneMatches = detectToneChanges({ hanzi: cleanHanzi || undefined, pinyin });
  for (const match of toneMatches) {
    const entry = reviewedToneNotes.find((note) => note.rule === match.rule);
    if (!entry) continue;
    aids.push({
      kind: "tone",
      id: entry.id,
      rule: entry.rule,
      title: entry.title,
      body: entry.body,
      example: entry.example,
      trigger: match.trigger,
    });
  }

  // 2. Authored study tips matched by itemId, grammarId, or exact Hanzi word
  for (const tip of reviewedStudyTips) {
    const byItem = Boolean(itemId && tip.match.itemIds?.includes(itemId));
    const byGrammar = Boolean(grammarId && tip.match.grammarIds?.includes(grammarId));
    const byHanzi = Boolean(
      cleanHanzi &&
        tip.match.hanzi?.some((token) => cleanHanzi === token || (cleanHanzi.length > 1 && cleanHanzi.includes(token))),
    );
    if (byItem || byGrammar || byHanzi) {
      aids.push({
        kind: "tip",
        id: tip.id,
        title: tip.title,
        body: tip.body,
      });
    }
  }

  // 3. Grammar-rule bubbles linking to the corpus grammar point
  for (const grammarBubble of matchGrammarRuleBubbles({
    hanzi: cleanHanzi,
    excludePointId: grammarId,
    bookId,
  })) {
    aids.push({
      kind: "grammar",
      id: `grammar-rule:${grammarBubble.pointId}`,
      title: grammarBubble.title,
      body: grammarBubble.body,
      pointId: grammarBubble.pointId,
      href: grammarBubble.href,
    });
  }

  return aids;
}

/** Formats local calendar date YYYY-MM-DD for deterministic daily fun-fact selection. */
export function localDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Picks one reviewed fun fact deterministically for the given calendar date
 * so it remains stable offline throughout the day.
 */
export function getDailyFunFact(date: Date = new Date()): FunFactEntry | null {
  if (!reviewedFunFacts.length) return null;
  const key = localDateKey(date);
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return reviewedFunFacts[hash % reviewedFunFacts.length] ?? reviewedFunFacts[0];
}

/** Half an hour: how long one fun fact stays current before the next takes its place. */
export const funFactSlotMs = 30 * 60 * 1000;

/**
 * Picks the fun fact for a half-hour slot of the learner's calendar day, so the
 * floating note can come back through the day with a different fact each time
 * while staying stable within a slot and offline.
 */
export function getFunFactAt(date: Date = new Date()): FunFactEntry | null {
  if (!reviewedFunFacts.length) return null;
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const slot = Math.floor((date.getTime() - start) / funFactSlotMs);
  const day = getDailyFunFact(date);
  const base = day ? reviewedFunFacts.indexOf(day) : 0;
  return reviewedFunFacts[(base + slot) % reviewedFunFacts.length] ?? reviewedFunFacts[0];
}
