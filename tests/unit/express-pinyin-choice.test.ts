import { describe, expect, it } from "vitest";
import r01 from "@/content/express/hsk-1/r01.json";
import r02 from "@/content/express/hsk-1/r02.json";
import r03 from "@/content/express/hsk-1/r03.json";
import r04 from "@/content/express/hsk-1/r04.json";
import r05 from "@/content/express/hsk-1/r05.json";
import r06 from "@/content/express/hsk-1/r06.json";
import r07 from "@/content/express/hsk-1/r07.json";
import r08 from "@/content/express/hsk-1/r08.json";
import r09 from "@/content/express/hsk-1/r09.json";
import r10 from "@/content/express/hsk-1/r10.json";
import r11 from "@/content/express/hsk-1/r11.json";
import r12 from "@/content/express/hsk-1/r12.json";
import r13 from "@/content/express/hsk-1/r13.json";
import r14 from "@/content/express/hsk-1/r14.json";
import r15 from "@/content/express/hsk-1/r15.json";
import { normalizePinyinAnswer } from "@/lib/exercises/scoring";
import type { RegionContent, RegionItem } from "@/lib/express/world/items";
import {
  applyToneToSyllable,
  generatePinyinChoices,
  isForbiddenPinyinOption,
} from "@/lib/express/world/pinyin-choice";
import { scoreItem } from "@/lib/express/world/scoring";
import {
  createLevelSession,
  createPaperSession,
  retryPaperSession,
  toWorldSessionRecord,
} from "@/lib/express/world/session";

const allRegions = [r01, r02, r03, r04, r05, r06, r07, r08, r09, r10, r11, r12, r13, r14, r15] as unknown as RegionContent[];

describe("pinyin-choice distractor generation", () => {
  it("generates 4 unique choices (1 exact answer + 3 distractors) deterministically", () => {
    const item = { id: "test-1", hanzi: "老师", answer: "lǎoshī" };
    const first = generatePinyinChoices(item);
    const second = generatePinyinChoices(item);

    expect(first).toEqual(second);
    expect(first).toHaveLength(4);
    expect(first).toContain("lǎoshī");
    // All 4 options must be distinct even after strict pinyin normalization
    const norms = new Set(first.map((opt) => normalizePinyinAnswer(opt, "strict")));
    expect(norms.size).toBe(4);
  });

  it("enforces third-tone sandhi exclusion for 你好 (never offers ní hǎo)", () => {
    const nihao = { id: "nihao-test", hanzi: "你好", answer: "nǐ hǎo" };
    expect(isForbiddenPinyinOption(nihao, "nǐ hǎo")).toBe(true);
    expect(isForbiddenPinyinOption(nihao, "ní hǎo")).toBe(true);
    expect(isForbiddenPinyinOption(nihao, "níhǎo")).toBe(true);
    expect(isForbiddenPinyinOption(nihao, "ni2 hao3")).toBe(true);
    expect(isForbiddenPinyinOption(nihao, "nǐ hào")).toBe(true); // 好 polyphone
    expect(isForbiddenPinyinOption(nihao, "nǐ hao")).toBe(true); // neutral-tone variant
    expect(isForbiddenPinyinOption(nihao, "ni hǎo")).toBe(true); // neutral-tone variant
    expect(isForbiddenPinyinOption(nihao, "ni hao")).toBe(true); // neutral-tone variant
    expect(isForbiddenPinyinOption(nihao, "nì hǎo")).toBe(false);

    // Check across many seeds that ní hǎo or any forbidden reading never slips in
    for (let i = 0; i < 40; i++) {
      const choices = generatePinyinChoices({ ...nihao, id: `nihao-${i}` });
      expect(choices).toHaveLength(4);
      expect(choices).toContain("nǐ hǎo");
      for (const opt of choices) {
        if (opt === nihao.answer) continue;
        expect(isForbiddenPinyinOption(nihao, opt), `seed ${i} leaked ${opt}`).toBe(false);
        expect(normalizePinyinAnswer(opt, "strict")).not.toBe(normalizePinyinAnswer("ní hǎo", "strict"));
      }
    }
  });

  it("enforces 一 and 不 sandhi exclusions", () => {
    const yi = { id: "yi-1", hanzi: "一", answer: "yī" };
    for (const forbidden of ["yī", "yí", "yì", "yi", "yi1", "yi2", "yi4"]) {
      expect(isForbiddenPinyinOption(yi, forbidden), `一: ${forbidden}`).toBe(true);
    }
    expect(isForbiddenPinyinOption(yi, "yǐ")).toBe(false);

    const yiqi = { id: "yiqi-1", hanzi: "一起", answer: "yìqǐ" };
    for (const forbidden of ["yīqǐ", "yíqǐ", "yìqǐ", "yiqǐ", "yìqi"]) {
      expect(isForbiddenPinyinOption(yiqi, forbidden), `一起: ${forbidden}`).toBe(true);
    }

    const yigong = { id: "yigong-1", hanzi: "一共", answer: "yígòng" };
    for (const forbidden of ["yīgòng", "yígòng", "yìgòng", "yigòng"]) {
      expect(isForbiddenPinyinOption(yigong, forbidden), `一共: ${forbidden}`).toBe(true);
    }

    const bu = { id: "bu-1", hanzi: "不", answer: "bù" };
    for (const forbidden of ["bù", "bú", "bu", "bu4", "bu2"]) {
      expect(isForbiddenPinyinOption(bu, forbidden), `不: ${forbidden}`).toBe(true);
    }
    expect(isForbiddenPinyinOption(bu, "bǔ")).toBe(false);

    const bukeqi = { id: "bukeqi-1", hanzi: "不客气", answer: "bú kèqi" };
    for (const forbidden of ["bù kèqi", "bú kèqi", "bu kèqi", "bù kèqì", "bú kèqì"]) {
      expect(isForbiddenPinyinOption(bukeqi, forbidden), `不客气: ${forbidden}`).toBe(true);
    }

    const duibuqi = { id: "duibuqi-1", hanzi: "对不起", answer: "duìbuqǐ" };
    for (const forbidden of ["duìbùqǐ", "duìbúqǐ", "duìbuqǐ", "duibuqǐ"]) {
      expect(isForbiddenPinyinOption(duibuqi, forbidden), `对不起: ${forbidden}`).toBe(true);
    }
  });

  it("excludes polyphonic readings, neutral-tone variants, and normalized equivalents", () => {
    const aihao = { id: "aihao-1", hanzi: "爱好", answer: "àihào" };
    expect(isForbiddenPinyinOption(aihao, "àihǎo")).toBe(true);
    expect(isForbiddenPinyinOption(aihao, "ai4 hao4")).toBe(true);
    expect(isForbiddenPinyinOption(aihao, "àihào".normalize("NFD"))).toBe(true);
    expect(isForbiddenPinyinOption(aihao, "àihao")).toBe(true);

    const shei = { id: "shei-1", hanzi: "谁", answer: "shéi" };
    expect(isForbiddenPinyinOption(shei, "shuí")).toBe(true);

    const yinyue = { id: "yinyue-1", hanzi: "音乐", answer: "yīnyuè" };
    expect(isForbiddenPinyinOption(yinyue, "yīnlè")).toBe(true);

    const yinhang = { id: "yinhang-1", hanzi: "银行", answer: "yínháng" };
    expect(isForbiddenPinyinOption(yinhang, "yínxíng")).toBe(true);

    const pianyi = { id: "pianyi-1", hanzi: "便宜", answer: "piányi" };
    expect(isForbiddenPinyinOption(pianyi, "biànyi")).toBe(true);
    expect(isForbiddenPinyinOption(pianyi, "piányí")).toBe(true);

    // Dynamic readings from region words are also respected
    const customWords = {
      w1: { hanzi: "重", pinyin: "zhòng" },
      w2: { hanzi: "重", pinyin: "chóng" },
    };
    expect(isForbiddenPinyinOption({ id: "z", hanzi: "重", answer: "zhòng" }, "chóng", customWords)).toBe(true);
  });

  it("places tone marks per standard Hanyu Pinyin rules including ü and capitalization", () => {
    expect(applyToneToSyllable("hao", 3)).toBe("hǎo");
    expect(applyToneToSyllable("dui", 4)).toBe("duì");
    expect(applyToneToSyllable("liu", 2)).toBe("liú");
    expect(applyToneToSyllable("lou", 3)).toBe("lǒu");
    expect(applyToneToSyllable("lü", 4)).toBe("lǜ");
    expect(applyToneToSyllable("zhong", 1, true)).toBe("Zhōng");
  });

  it("generates 4 clean, exclusion-compliant choices for all 202 migrated items across HSK 1", () => {
    const items = allRegions.flatMap((region) =>
      region.pool.filter((item): item is Extract<RegionItem, { type: "pinyin-choice" }> => item.type === "pinyin-choice"),
    );
    expect(items).toHaveLength(202);

    for (const item of items) {
      const choices = generatePinyinChoices(item);
      expect(choices, item.id).toHaveLength(4);
      expect(choices, item.id).toContain(item.answer);
      const norms = new Set(choices.map((c) => normalizePinyinAnswer(c, "strict")));
      expect(norms.size, `${item.id}: duplicate normalized choices`).toBe(4);
      for (const choice of choices) {
        if (choice === item.answer) continue;
        expect(isForbiddenPinyinOption(item, choice), `${item.id} (${item.hanzi} / ${item.answer}) leaked ${choice}`).toBe(false);
      }
    }
  });
});

describe("boss typing preserved while levels and shadow duels use pinyin-choice", () => {
  const r01Content = r01 as unknown as RegionContent;

  it("keeps pinyin-choice in levels and shadow duels, and converts to typed-pinyin in boss fights", () => {
    const levelSession = createLevelSession({ region: r01Content, planetId: "hsk-1", levelIndex: 1 });
    const levelPinyin = [...levelSession.poolById.values()].filter((item) => item.type === "pinyin-choice");
    expect(levelPinyin.length).toBeGreaterThan(0);

    // Find a boss seed that includes at least one migrated pinyin item
    const pinyinIds = new Set(
      r01Content.pool.filter((item) => item.type === "pinyin-choice").map((item) => item.id),
    );
    let bossWithPinyin = createPaperSession({
      region: r01Content,
      planetId: "hsk-1",
      kind: "boss",
      seed: "boss-typing-0",
    });
    for (let s = 0; s < 50 && !bossWithPinyin.items.some((item) => pinyinIds.has(item.id)); s++) {
      bossWithPinyin = createPaperSession({
        region: r01Content,
        planetId: "hsk-1",
        kind: "boss",
        seed: `boss-typing-${s}`,
      });
    }
    const bossPinyinItems = bossWithPinyin.items.filter((item) => pinyinIds.has(item.id));
    expect(bossPinyinItems.length).toBeGreaterThan(0);
    for (const item of bossPinyinItems) {
      expect(item.type).toBe("typed-pinyin");
    }
    expect(bossWithPinyin.items.some((item) => item.type === "pinyin-choice")).toBe(false);

    // Resumed boss session also keeps typed-pinyin
    const saved = { id: "current" as const, ...toWorldSessionRecord(bossWithPinyin), updatedAt: "2026-11-26T00:00:00.000Z" };
    const resumed = createPaperSession({
      region: r01Content,
      planetId: "hsk-1",
      kind: "boss",
      seed: "unused",
      savedSession: saved,
    });
    expect(resumed.resumed).toBe(true);
    expect(resumed.items.some((item) => item.type === "pinyin-choice")).toBe(false);
    expect(resumed.items.filter((item) => pinyinIds.has(item.id)).every((item) => item.type === "typed-pinyin")).toBe(true);

    // Retried boss session also keeps typed-pinyin
    const retried = retryPaperSession({
      region: r01Content,
      previous: bossWithPinyin,
      newSeed: "boss-retry-seed",
    });
    expect(retried.items.some((item) => item.type === "pinyin-choice")).toBe(false);

    // Shadow duel (assessment) keeps pinyin-choice
    let duelWithPinyin = createPaperSession({
      region: r01Content,
      planetId: "hsk-1",
      kind: "assessment",
      afterLevel: 3,
      seed: "duel-choice-0",
    });
    for (let s = 0; s < 50 && !duelWithPinyin.items.some((item) => pinyinIds.has(item.id)); s++) {
      duelWithPinyin = createPaperSession({
        region: r01Content,
        planetId: "hsk-1",
        kind: "assessment",
        afterLevel: 3,
        seed: `duel-choice-${s}`,
      });
    }
    const duelPinyinItems = duelWithPinyin.items.filter((item) => pinyinIds.has(item.id));
    expect(duelPinyinItems.length).toBeGreaterThan(0);
    for (const item of duelPinyinItems) {
      expect(item.type).toBe("pinyin-choice");
    }
  });

  it("scores pinyin-choice responses accurately", () => {
    const item = r01Content.pool.find((entry) => entry.type === "pinyin-choice")!;
    expect(scoreItem(item, item.answer).correct).toBe(true);
    const wrong = generatePinyinChoices(item).find((opt) => opt !== item.answer)!;
    expect(scoreItem(item, wrong).correct).toBe(false);
    expect(scoreItem(item, "").correct).toBe(false);
  });
});
