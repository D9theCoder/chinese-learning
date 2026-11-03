import { describe, expect, it } from "vitest";
import {
  displayExercise,
  readExercise,
  type ExerciseDefinition,
} from "@/lib/exercises/types";
import {
  calculateScore,
  normalizeAnswer,
  normalizePinyinAnswer,
  scoreExercise,
  transcriptSimilarity,
} from "@/lib/exercises/scoring";
import type { SourceObject } from "@/lib/corpus/content";

const blankFixture: SourceObject = {
  id: "dc2-ec1-l04-ex02",
  exercise_type: "fill_in_the_blank",
  prompt_zh: "选择适当的词语填空",
  prompt_en: "Choose the proper words to fill in the blanks.",
  options: ["吗 ma", "呢 ne", "什么 shénme"],
  answer_status: "provided",
  answer_provenance: "owner_authored",
  scoring: { mode: "exact_items" },
  items: [
    {
      id: "dc2-ec1-l04-ex02-i01",
      number: 1,
      prompt_zh: "我学习汉语，你（ ）？",
      answers: ["呢"],
    },
    {
      id: "dc2-ec1-l04-ex02-i02",
      number: 2,
      prompt_zh: "你学习法语（ ）？",
      answers: ["吗", "呢"],
    },
  ],
};

function read(overrides: SourceObject): ExerciseDefinition {
  return readExercise({ ...blankFixture, ...overrides });
}

describe("exercise definitions", () => {
  it("derives stable item IDs and the scoring contract from source records", () => {
    const definition = readExercise({
      ...blankFixture,
      items: [
        { number: 7, prompt_zh: "第七题", answers: ["好"] },
        { number: 8, prompt_zh: "第八题", answers: ["再"] },
      ],
    });
    expect(definition.items.map((item) => item.id)).toEqual([
      "dc2-ec1-l04-ex02-i07",
      "dc2-ec1-l04-ex02-i08",
    ]);
    expect(definition.scoring).toEqual({ mode: "exact_items" });
    expect(definition.scorable).toBe(true);
  });

  it("keeps keys and scoring controls out of rendered source text", () => {
    const definition = readExercise(blankFixture);
    const displayed = displayExercise(blankFixture, definition);
    expect(displayed.items).toBeUndefined();
    expect(displayed.options).toBeUndefined();
    expect(displayed.scoring).toBeUndefined();
    expect(displayed.answer_provenance).toBeUndefined();
    expect(displayed.answer_status).toBe("provided");
  });

  it("keeps item prompts but hides item keys when no answer key exists", () => {
    const source: SourceObject = {
      id: "dc2-ec1-l09-ex03",
      exercise_type: "fill_in_the_blank",
      scoring: { mode: "none" },
      items: [
        {
          id: "dc2-ec1-l09-ex03-i01",
          prompt_zh: "选择适当的词语填空",
          answers: ["好"],
          explanation_en: "An answer key.",
        },
      ],
      answer_status: "not_provided",
    };
    const definition = readExercise(source);
    const displayed = displayExercise(source, definition);
    expect(JSON.stringify(displayed)).toContain("选择适当的词语填空");
    expect(JSON.stringify(displayed)).not.toContain("\"answers\"");
    expect(JSON.stringify(displayed)).not.toContain("An answer key");
  });

  it("returns no scorable mode when keys are absent", () => {
    const source: SourceObject = {
      id: "dc2-ec1-l09-ex07",
      exercise_type: "table_completion",
      rows: [{ country: null }],
      answer_status: "not_provided",
    };
    const definition = readExercise(source);
    expect(definition.scorable).toBe(false);
    expect(scoreExercise(definition, {})).toBeNull();
  });
});

describe("answer normalization", () => {
  it("keeps tones attached to the syllable that supplied them", () => {
    expect(normalizePinyinAnswer("nǐ hao", "strict")).not.toBe(normalizePinyinAnswer("ni hǎo", "strict"));
    expect(normalizePinyinAnswer("nǐ hǎo", "strict")).toBe(normalizePinyinAnswer("ni3hao3", "strict"));
    expect(normalizePinyinAnswer("lǎo shi", "strict")).toBe(normalizePinyinAnswer("lao3shi5", "strict"));
    expect(normalizePinyinAnswer("wo5men3", "strict")).toBe(normalizePinyinAnswer("wo měn", "strict"));
  });

  it("normalizes whitespace, case, and terminal punctuation without rewriting Hanzi", () => {
    expect(normalizeAnswer("  Hàn   yǔ!  ")).toBe("hàn yǔ");
    expect(normalizeAnswer("我学习汉语。")).toBe("我学习汉语");
  });

  it("treats tone marks and numeric tones as equal in strict mode", () => {
    expect(normalizePinyinAnswer("xuéxí", "strict")).toBe(
      normalizePinyinAnswer("xue2xi2", "strict"),
    );
    expect(normalizePinyinAnswer("mā", "strict")).toBe("ma|1:1");
    expect(normalizePinyinAnswer("ma1", "strict")).toBe("ma|1:1");
    expect(normalizePinyinAnswer("ma", "strict")).toBe("ma|");
  });

  it("keeps ü distinct from u and strips tones in toneless mode", () => {
    expect(normalizePinyinAnswer("lǜ", "toneless")).toBe("lü");
    expect(normalizePinyinAnswer("lv", "toneless")).toBe("lü");
    expect(normalizePinyinAnswer("lu", "toneless")).toBe("lu");
    expect(normalizePinyinAnswer("nǐ hǎo", "toneless")).toBe("nihao");
  });
});

describe("scoring", () => {
  it("scores every item and accepted alternative exactly", () => {
    const definition = readExercise(blankFixture);
    const score = scoreExercise(definition, {
      "dc2-ec1-l04-ex02-i01": "呢",
      "dc2-ec1-l04-ex02-i02": "吗",
    });
    expect(score?.score).toBe(100);
    expect(score?.earnedPoints).toBe(2);
    expect(score?.maxPoints).toBe(2);
    expect(score?.results.every((result) => result.correct)).toBe(true);
  });

  it("reports partial attempts below 100 and keeps unfilled items at zero", () => {
    const definition = readExercise(blankFixture);
    const score = scoreExercise(definition, {
      "dc2-ec1-l04-ex02-i01": "呢",
      "dc2-ec1-l04-ex02-i02": "",
    });
    expect(score?.score).toBe(50);
    expect(score?.earnedPoints).toBe(1);
    expect(score?.results.map((result) => result.correct)).toEqual([true, false]);
  });

  it("awards one point per blank in multi-blank items", () => {
    const definition = read({
      exercise_type: "fill_in_the_blank",
      scoring: { mode: "multi_blank" },
      items: [
        {
          id: "dc2-ec1-l04-ex02-i01",
          number: 1,
          prompt_zh: "我（ ）汉语，你（ ）？",
          blanks: [["学"], ["呢", "吗"]],
        },
      ],
    });
    const score = scoreExercise(definition, {
      "dc2-ec1-l04-ex02-i01": ["学", "吧"],
    });
    expect(score?.earnedPoints).toBe(1);
    expect(score?.maxPoints).toBe(2);
    expect(score?.score).toBe(50);
  });

  it("scores table cells only where the source row is blank", () => {
    const definition = read({
      exercise_type: "table_completion",
      scoring: { mode: "table" },
      items: [],
      table_columns: ["国家 Country", "人 Person"],
      rows: [
        {
          country: null,
          person: "中国人 Zhōngguó rén",
          answers: { country: ["中国"] },
        },
        {
          country: "美国 Měiguó",
          person: null,
          answers: { person: ["美国人"] },
        },
      ],
    });
    const score = scoreExercise(definition, {
      "0::country": "中国",
      "1::person": "美国人",
    });
    expect(score?.score).toBe(100);
    expect(score?.results.map((result) => result.itemId)).toEqual([
      "0::country",
      "1::person",
    ]);
  });

  it("requires the exact token order for rearrangement", () => {
    const definition = read({
      exercise_type: "sentence_rearrangement",
      scoring: { mode: "ordering" },
      items: [
        {
          id: "dc2-ec1-l09-ex06-i01",
          number: 1,
          tokens: ["我", "学习", "汉语"],
          answer_orders: [["我", "学习", "汉语"]],
        },
      ],
    });
    expect(
      scoreExercise(definition, { "dc2-ec1-l09-ex06-i01": ["0", "1", "2"] })
        ?.score,
    ).toBe(100);
    expect(
      scoreExercise(definition, { "dc2-ec1-l09-ex06-i01": ["1", "0", "2"] })
        ?.score,
    ).toBe(0);
  });

  it("applies the configured pinyin mode", () => {
    const strict = read({
      scoring: { mode: "exact_items", pinyin: "strict" },
      items: [{ id: "pinyin-strict", answers: ["xuéxí"] }],
    });
    expect(
      scoreExercise(strict, { "pinyin-strict": "xue2xi2" })?.score,
    ).toBe(100);
    expect(scoreExercise(strict, { "pinyin-strict": "xuexi" })?.score).toBe(0);

    const toneless = read({
      scoring: { mode: "exact_items", pinyin: "toneless" },
      items: [{ id: "pinyin-toneless", answers: ["lǜ"] }],
    });
    expect(scoreExercise(toneless, { "pinyin-toneless": "lv" })?.score).toBe(100);
    expect(scoreExercise(toneless, { "pinyin-toneless": "lu" })?.score).toBe(0);
  });

  it("never reports 100 without earning every point", () => {
    expect(calculateScore(0, 3)).toBe(0);
    expect(calculateScore(3, 3)).toBe(100);
    expect(calculateScore(2, 3)).toBe(67);
    expect(calculateScore(299, 300)).toBe(99);
  });
});

describe("transcript matching", () => {
  it("measures character-level content similarity, not pronunciation", () => {
    expect(transcriptSimilarity("我学习汉语", ["我学习汉语"])).toBe(1);
    expect(
      transcriptSimilarity("我学汉语", ["我学习汉语"]),
    ).toBeGreaterThan(0.6);
    expect(
      transcriptSimilarity("我学习汉语", ["我学习汉语"]),
    ).toBeGreaterThan(transcriptSimilarity("我学习汉语", ["今天天气很好"]));
    expect(transcriptSimilarity("", ["我学习汉语"])).toBe(0);
    expect(
      transcriptSimilarity("我学习汉语", ["我学习汉语", "我在学习汉语"]),
    ).toBe(1);
  });

  it("scores transcripts per item with a content estimate", () => {
    const definition = read({
      exercise_type: "speaking",
      scoring: { mode: "transcript_match" },
      items: [
        {
          id: "dc2-ec1-l04-ex03-i01",
          number: 1,
          prompt_zh: "请介绍你自己。",
          answers: ["我学习汉语"],
        },
      ],
    });
    const score = scoreExercise(definition, {
      "dc2-ec1-l04-ex03-i01": "我学习汉语",
    });
    expect(score?.score).toBe(100);
    expect(score?.results[0].transcript).toBe("我学习汉语");
    expect(
      scoreExercise(definition, { "dc2-ec1-l04-ex03-i01": "今天天气很好" })
        ?.score,
    ).toBeLessThan(50);
  });
});
