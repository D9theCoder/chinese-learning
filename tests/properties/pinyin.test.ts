import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { compactPinyin, compactPinyinQuery, hasToneMarks } from "@/lib/corpus/pinyin";
import { normalizePinyinAnswer } from "@/lib/exercises/scoring";
import { parsePinyinSyllables } from "@/lib/express/tone-rules";
import { applyToneToSyllable, VALID_MANDARIN_SYLLABLES } from "@/lib/express/world/pinyin-choice";
import { quizTones, toneSequence, tonePatterns } from "@/lib/quiz/tones";

const syllables = [...VALID_MANDARIN_SYLLABLES];
const tones = [0, 1, 2, 3, 4] as const;
/** Every syllable of Mandarin with every tone: a finite domain, so a pass here is a proof. */
const marked = syllables.flatMap((base) => tones.map((tone) => ({ base, tone, text: applyToneToSyllable(base, tone) })));

describe("pinyin, over every syllable and tone", () => {
  it("reads a typed tone digit as the printed tone mark", () => {
    const wrong = marked.filter(({ base, tone, text }) =>
      normalizePinyinAnswer(`${base}${tone || 5}`, "strict") !== normalizePinyinAnswer(text, "strict"));
    expect(wrong).toEqual([]);
  });

  it("never accepts one tone for another in strict mode, and always does in toneless mode", () => {
    for (const base of syllables) {
      const strict = new Set(tones.map((tone) => normalizePinyinAnswer(applyToneToSyllable(base, tone), "strict")));
      const loose = new Set(tones.map((tone) => normalizePinyinAnswer(applyToneToSyllable(base, tone), "toneless")));
      expect([base, strict.size, loose.size]).toEqual([base, 5, 1]);
    }
  });

  it("splits every syllable into itself, for the Tone game and for the tone notes", () => {
    const unread = marked.filter(({ tone, text }) => toneSequence(text)?.join() !== String(tone || 5));
    expect(unread.map(({ text }) => text)).toEqual([]);
    const misread = marked.filter(({ tone, text }) => {
      const parsed = parsePinyinSyllables(text);
      return parsed.length !== 1 || parsed[0].tone !== tone || parsed[0].raw !== text;
    });
    expect(misread.map(({ text }) => text)).toEqual([]);
  });

  it("finds a syllable by digits, marks or bare letters", () => {
    const missed = marked.filter(({ base, tone, text }) => {
      const wanted = compactPinyin(text);
      return compactPinyinQuery(`${base}${tone || 5}`) !== wanted || compactPinyinQuery(base) !== wanted || compactPinyinQuery(text) !== wanted;
    });
    expect(missed.map(({ text }) => text)).toEqual([]);
  });

  it("knows a tone mark from a bare letter, ü included", () => {
    expect(marked.filter(({ tone, text }) => hasToneMarks(text) !== tone > 0)).toEqual([]);
  });
});

describe("pinyin words", () => {
  const word = fc.array(fc.constantFrom(...marked), { minLength: 1, maxLength: 5 });

  it("gives an apostrophe-separated word one tone per syllable", async () => {
    await fc.assert(fc.property(word, (parts) => {
      expect(toneSequence(parts.map(({ text }) => text).join("'"))).toEqual(parts.map(({ tone }) => tone || 5));
    }));
  });

  it("matches a query however it is spaced, cased or toned", async () => {
    await fc.assert(fc.property(word, fc.constantFrom("", " ", "'", "-", "  "), fc.boolean(), (parts, gap, upper) => {
      const printed = parts.map(({ text }) => text).join("");
      const typed = parts.map(({ base, tone }) => `${base}${tone || 5}`).join(gap);
      expect(compactPinyinQuery(upper ? typed.toUpperCase() : typed)).toBe(compactPinyin(printed));
    }));
  });

  it("never treats Chinese text as a pinyin query", async () => {
    await fc.assert(fc.property(fc.string(), fc.constantFrom("么", "学", "中"), fc.string(), (before, hanzi, after) => {
      expect(compactPinyinQuery(before + hanzi + after)).toBeUndefined();
    }));
  });

  it("splits all of the textbook's vocabulary except erhua, whose r shares a syllable", () => {
    const { entries } = JSON.parse(readFileSync("generated/vocabulary-index.json", "utf8")) as { entries: { hanzi: string; pinyin: string }[] };
    const plain = entries.filter(({ pinyin }) => pinyin && !/[^\p{L}\s'’-]/u.test(pinyin));
    expect(plain.length).toBeGreaterThan(400);
    expect(plain.filter(({ hanzi, pinyin }) => !toneSequence(pinyin) && !hanzi.includes("儿")).map(({ pinyin }) => pinyin)).toEqual([]);
  });

  it("only quizzes patterns that are heard as they are printed", async () => {
    await fc.assert(fc.property(word, (parts) => {
      const read = quizTones("字".repeat(parts.length), parts.map(({ text }) => text).join("'"));
      const printed = parts.map(({ tone }) => tone || 5);
      const heard = parts.length <= 4 && printed[0] !== 5 && !printed.some((tone, index) => tone === 3 && printed[index + 1] === 3);
      expect(read).toEqual(heard ? printed : null);
      if (read) expect(tonePatterns(read.length)).toContainEqual(read);
    }));
  });
});
