import { describe, expect, it } from "vitest";
import { buildPinyinLexicon } from "@/lib/corpus/pinyin";
import { expectedTonesForTarget, matchSpeech, splitPinyinSyllables } from "@/lib/speech/match";

const lexicon = buildPinyinLexicon([
  { hanzi: "你好", pinyin: "nǐ hǎo" },
  { hanzi: "谢谢", pinyin: "xièxie" },
  { hanzi: "中国", pinyin: "Zhōngguó" },
  { hanzi: "图书馆", pinyin: "túshūguǎn" },
  { hanzi: "你", pinyin: "nǐ" },
  { hanzi: "好", pinyin: "hǎo" },
  { hanzi: "泥", pinyin: "ní" },
  { hanzi: "号", pinyin: "hào" },
  { hanzi: "猫", pinyin: "māo" },
  { hanzi: "茶", pinyin: "chá" },
  { hanzi: "看", pinyin: "kàn" },
  { hanzi: "书", pinyin: "shū" },
  { hanzi: "啊", pinyin: "a" },
]);

describe("splitPinyinSyllables", () => {
  it("splits tone-marked and tone-numbered pinyin cleanly", () => {
    expect(splitPinyinSyllables("nǐ hǎo").map((s) => `${s.toneless}${s.tone}`)).toEqual(["ni3", "hao3"]);
    expect(splitPinyinSyllables("tu2shu1guan3").map((s) => s.pinyin)).toEqual(["tú", "shū", "guǎn"]);
    expect(splitPinyinSyllables("xiūxi").map((s) => s.tone)).toEqual([1, 5]);
    expect(splitPinyinSyllables("lv4").map((s) => `${s.toneless}:${s.tone}`)).toEqual(["lü:4"]);
  });
});

describe("matchSpeech", () => {
  it("scores an exact Hanzi transcript at 100 and marks every syllable heard", () => {
    const result = matchSpeech({
      targetHanzi: "你好",
      targetPinyin: "nǐ hǎo",
      transcript: "你好！",
      lexicon,
    });
    expect(result.label).toBe("What the recognizer heard");
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.matchedCount).toBe(2);
    expect(result.missedCount).toBe(0);
    expect(result.substitutedCount).toBe(0);
    expect(result.syllables.map((s) => s.status)).toEqual(["heard", "heard"]);
  });

  it("matches homophones on toneless pinyin while flagging tone mismatch in recognizer text", () => {
    const result = matchSpeech({
      targetHanzi: "你好",
      targetPinyin: "nǐ hǎo",
      transcript: "泥号",
      lexicon,
    });
    expect(result.score).toBe(100);
    expect(result.syllables.map((s) => s.status)).toEqual(["heard", "heard"]);
    expect(result.syllables.map((s) => s.toneMismatch)).toEqual([true, true]);
  });

  it("identifies missed syllables when the transcript is shorter than the target", () => {
    const result = matchSpeech({
      targetHanzi: "图书馆",
      targetPinyin: "túshūguǎn",
      transcript: "图书",
      lexicon,
    });
    expect(result.matchedCount).toBe(2);
    expect(result.missedCount).toBe(1);
    expect(result.syllables.map((s) => s.status)).toEqual(["heard", "heard", "missed"]);
    expect(result.score).toBe(67);
    expect(result.passed).toBe(true);
  });

  it("identifies substituted syllables including characters outside the lexicon", () => {
    const result = matchSpeech({
      targetHanzi: "看书",
      targetPinyin: "kàn shū",
      transcript: "看狗",
      lexicon,
    });
    expect(result.matchedCount).toBe(1);
    expect(result.substitutedCount).toBe(1);
    expect(result.missedCount).toBe(0);
    expect(result.syllables.map((s) => s.status)).toEqual(["heard", "substituted"]);
    expect(result.score).toBe(50);
    expect(result.passed).toBe(false);
  });

  it("counts extra inserted syllables in edit distance", () => {
    const result = matchSpeech({
      targetHanzi: "你好",
      targetPinyin: "nǐ hǎo",
      transcript: "你好啊",
      lexicon,
    });
    expect(result.matchedCount).toBe(2);
    expect(result.extraCount).toBe(1);
    expect(result.editDistance).toBe(1);
    expect(result.score).toBe(67);
  });

  it("handles empty or punctuation-only transcripts as empty without crashing", () => {
    const result = matchSpeech({
      targetHanzi: "谢谢",
      targetPinyin: "xièxie",
      transcript: "  ... 。 ",
      lexicon,
    });
    expect(result.empty).toBe(true);
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
    expect(result.syllables.every((s) => s.status === "missed")).toBe(true);
  });

  it("derives expected tones from printed pinyin first, falling back to the lexicon", () => {
    expect(expectedTonesForTarget("你好", "nǐ hǎo", lexicon)).toEqual([3, 3]);
    expect(expectedTonesForTarget("中国", null, lexicon)).toEqual([1, 2]);
  });
});
