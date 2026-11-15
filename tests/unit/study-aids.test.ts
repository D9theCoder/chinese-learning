import { beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { createRepository } from "@/lib/corpus/repository";
import { loadCatalog } from "@/lib/express/catalog.server";
import { buildSentenceChallenge, extractGrammarExamples } from "@/lib/express/grammar-examples";
import { createExpressService } from "@/lib/express/projection.server";
import { parseExpressResource, expressUrl } from "@/lib/express/routes";
import {
  collectStepStudyAids,
  getDailyFunFact,
  localDateKey,
  matchGrammarRuleBubbles,
  reviewedFunFacts,
  reviewedStudyTips,
  reviewedToneNotes,
} from "@/lib/express/study-aids";
import { detectToneChanges, parsePinyinSyllables } from "@/lib/express/tone-rules";
import rawFunFacts from "@/lib/express/curation/study-aids/fun-facts.json";
import rawStudyTips from "@/lib/express/curation/study-aids/study-tips.json";
import rawToneNotes from "@/lib/express/curation/study-aids/tone-notes.json";

describe("tone-change rules (W4)", () => {
  it("parses printed pinyin syllables without mutating the raw strings", () => {
    const syllables = parsePinyinSyllables("Nǐ hǎo, Xī'ān!");
    expect(syllables.map((s) => ({ raw: s.raw, tone: s.tone, clause: s.clause }))).toEqual([
      { raw: "Nǐ", tone: 3, clause: 0 },
      { raw: "hǎo", tone: 3, clause: 0 },
      { raw: "Xī", tone: 1, clause: 1 },
      { raw: "ān", tone: 1, clause: 1 },
    ]);
  });

  it("detects third-tone sandhi (3 + 3) within a clause but not across commas", () => {
    expect(detectToneChanges({ hanzi: "你好", pinyin: "nǐ hǎo" })).toContainEqual({
      rule: "third-tone-sandhi",
      trigger: "nǐ hǎo",
    });
    expect(detectToneChanges({ hanzi: "你，好", pinyin: "nǐ, hǎo" })).toEqual([]);
  });

  it("detects 不 tone sandhi before a 4th-tone syllable", () => {
    expect(detectToneChanges({ hanzi: "不是", pinyin: "bù shì" })).toContainEqual({
      rule: "bu-tone-sandhi",
      trigger: "bù shì",
    });
    expect(detectToneChanges({ hanzi: "不好", pinyin: "bù hǎo" }).some((m) => m.rule === "bu-tone-sandhi")).toBe(
      false,
    );
  });

  it("detects 一 tone sandhi in phrases while excluding ordinals and calendar dates", () => {
    expect(detectToneChanges({ hanzi: "一共", pinyin: "yí gòng" })).toContainEqual({
      rule: "yi-tone-sandhi",
      trigger: "yí gòng",
    });
    expect(detectToneChanges({ hanzi: "第一课", pinyin: "dì yī kè" }).some((m) => m.rule === "yi-tone-sandhi")).toBe(
      false,
    );
    expect(detectToneChanges({ hanzi: "一月", pinyin: "yī yuè" }).some((m) => m.rule === "yi-tone-sandhi")).toBe(
      false,
    );
    expect(detectToneChanges({ hanzi: "星期一", pinyin: "xīngqīyī" }).some((m) => m.rule === "yi-tone-sandhi")).toBe(
      false,
    );
  });

  it("detects neutral-tone syllables after a toned syllable and standalone particles", () => {
    expect(detectToneChanges({ hanzi: "妈妈", pinyin: "māma" })).toContainEqual({
      rule: "neutral-tone",
      trigger: "mā ma",
    });
    expect(detectToneChanges({ hanzi: "吗", pinyin: "ma" })).toContainEqual({
      rule: "neutral-tone",
      trigger: "ma",
    });
  });
});

describe("curated study aids & grammar rule bubbles (W4)", () => {
  it("ships only reviewed entries with non-empty source or rationale", () => {
    expect(reviewedToneNotes.length).toBe(rawToneNotes.length);
    expect(reviewedStudyTips.length).toBe(rawStudyTips.length);
    expect(reviewedFunFacts.length).toBe(rawFunFacts.length);
    for (const entry of [...reviewedToneNotes, ...reviewedStudyTips, ...reviewedFunFacts]) {
      expect(entry.status).toBe("reviewed");
      expect(Boolean(entry.source?.trim() || entry.rationale?.trim())).toBe(true);
    }
  });

  it("collects tone notes, curated study tips, and deep-linked grammar bubbles for a step", () => {
    const aids = collectStepStudyAids({
      hanzi: "你们好吗？",
      pinyin: "Nǐmen hǎo ma?",
      bookId: "dc2-ec1",
    });
    expect(aids.some((a) => a.kind === "tone" && a.rule === "neutral-tone")).toBe(true);
    const grammarAid = aids.find((a) => a.kind === "grammar" && a.pointId === "dc2-ec1-l04-g03");
    expect(grammarAid).toBeDefined();
    if (grammarAid?.kind === "grammar") {
      expect(grammarAid.href).toBe("/express/grammar/sentence/dc2-ec1-l04-g03?book=dc2-ec1");
    }

    const tipAids = collectStepStudyAids({ hanzi: "口", pinyin: "kǒu" });
    expect(tipAids.some((a) => a.kind === "tip")).toBe(true);
  });

  it("skips self-referential grammar bubble when excludePointId matches", () => {
    const excluded = matchGrammarRuleBubbles({
      hanzi: "你学习汉语吗？",
      excludePointId: "dc2-ec1-l04-g03",
    });
    expect(excluded.some((b) => b.pointId === "dc2-ec1-l04-g03")).toBe(false);
  });

  it("selects a stable daily fun fact per calendar date without runtime AI", () => {
    const date = new Date(2026, 10, 15);
    expect(localDateKey(date)).toBe("2026-11-15");
    expect(getDailyFunFact(date)).toEqual(getDailyFunFact(new Date(2026, 10, 15)));
  });
});

describe("grammar example extraction & word-bank builder", () => {
  it("extracts examples from record.examples, record.table, explanation_zh, or topic_zh", () => {
    expect(
      extractGrammarExamples({
        examples: [{ id: "e1", hanzi: "我学习汉语。", pinyin: "Wǒ xuéxí Hànyǔ.", translation: "I study Chinese." }],
      }),
    ).toEqual([
      {
        id: "e1",
        hanzi: "我学习汉语。",
        pinyin: "Wǒ xuéxí Hànyǔ.",
        translation: "I study Chinese.",
        isAid: false,
        extra: undefined,
      },
    ]);

    expect(
      extractGrammarExamples({
        table: [{ statement: "你学习汉语。", question: "你学习汉语吗？" }],
      })[0],
    ).toMatchObject({
      hanzi: "你学习汉语吗？",
      context: "你学习汉语。 →",
    });

    expect(
      extractGrammarExamples({
        explanation_zh: "表示询问。例如：你去哪儿？注意语气。",
      }).map((e) => e.hanzi),
    ).toEqual(["你去哪儿？"]);

    expect(
      extractGrammarExamples({
        topic_zh: "欢迎您到北京来！",
      }).map((e) => e.hanzi),
    ).toEqual(["欢迎您到北京来！"]);
  });

  it("builds a deterministic word-order challenge using only tokens from the source example", () => {
    const examples = extractGrammarExamples({
      examples: [{ id: "ex1", hanzi: "我学习汉语。", pinyin: null, translation: "I study Chinese." }],
    });
    const challenge = buildSentenceChallenge(examples, "dc2-ec1-l04-g01");
    expect(challenge).not.toBeNull();
    expect(challenge!.answerTokens.join("")).toBe("我学习汉语");
    expect([...challenge!.bankTokens].sort()).toEqual([...challenge!.answerTokens].sort());
  });
});

describe("Express lessons & grammar index routes + projection", () => {
  let service: Awaited<ReturnType<typeof createExpressService>>;

  beforeAll(async () => {
    const catalog = await loadCatalog(process.cwd(), process.cwd(), "generated/express-catalog.json");
    service = await createExpressService({
      catalog,
      curation: async () => ({}),
      repository: (bookId) => createRepository(process.cwd(), catalog.corpus_revision, bookId),
    });
  });

  it("parses and builds routes for lessons, lessonDetail, and grammarIndex", () => {
    expect(expressUrl({ kind: "lessons" })).toBe("/api/corpus/express/lessons");
    expect(expressUrl({ kind: "lessonDetail", lessonNumber: 4 })).toBe("/api/corpus/express/lessons/4");
    expect(expressUrl({ kind: "grammarIndex" })).toBe("/api/corpus/express/grammar-index");

    expect(parseExpressResource(["lessons"])).toEqual({ kind: "lessons" });
    expect(parseExpressResource(["lessons", "4"])).toEqual({ kind: "lessonDetail", lessonNumber: 4 });
    expect(parseExpressResource(["lessons", "0"])).toBeNull();
    expect(parseExpressResource(["grammar-index"])).toEqual({ kind: "grammarIndex" });
  });

  it("returns numerically ordered lessons with canonical sourceLinks on lessonDetail", async () => {
    const list = await service.lessons();
    expect(list.lessons.length).toBeGreaterThanOrEqual(15);
    expect(list.lessons.map((l) => l.lessonNumber)).toEqual(
      [...list.lessons.map((l) => l.lessonNumber)].sort((a, b) => a - b),
    );

    const detail = await service.lessonDetail(4);
    expect(detail.lesson.lesson_number).toBe(4);
    expect(detail.sourceLinks["dc2-ec1-l04-v003"]).toBe("/lessons/4?view=source#source-dc2-ec1-l04-v003");
  });

  it("groups all 54 classified grammar points into Word, Phrase, and Sentence grammar", async () => {
    const index = await service.grammarIndex();
    expect(index.groups.map((g) => g.id)).toEqual(["word", "phrase", "sentence"]);
    expect(index.groups.reduce((sum, g) => sum + g.points.length, 0)).toBe(54);
  });
});
