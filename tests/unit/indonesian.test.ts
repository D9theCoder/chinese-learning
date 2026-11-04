import { execFileSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import { createRepository } from "@/lib/corpus/repository";
import { compactPinyinQuery, derivePinyin, buildPinyinLexicon } from "@/lib/corpus/pinyin";
import { applyOverlay } from "@/lib/corpus/localize";
import { applyBankOverlay } from "@/lib/quiz/localize";
import { getLessonTranslations } from "@/lib/learning/translations";
import { buildDeck } from "@/lib/quiz/deck";
import { readFile } from "node:fs/promises";
import type { QuizBankChapter } from "@/lib/quiz/types";
import { records, text, object } from "@/lib/corpus/content";

let repository: Awaited<ReturnType<typeof createRepository>>;
beforeAll(async () => {
  repository = await createRepository(process.cwd());
});
const ids = async (scope: "all" | "grammar" | "vocabulary" | "sentences", query: string, language: "all" | "pinyin" | "english" | "hanzi" = "all", locale: "en" | "id" = "en") =>
  (await repository.search(scope, query, undefined, 50, language, false, locale)).map((entry) => entry.id);

describe("pinyin search", () => {
  it("finds grammar by pinyin as well as by Chinese (这么 / zheme)", async () => {
    expect(await ids("grammar", "这么")).toContain("dc2-ec1-l14-g04");
    for (const query of ["zheme", "zhème", "zhe me", "zhe4me", " ZHEME "])
      expect(await ids("grammar", query, "pinyin"), query).toContain("dc2-ec1-l14-g04");
    const all = await repository.search("all", "zheme", undefined, 50, "all", false);
    expect(new Set(all.map((entry) => (entry as { index_type?: string }).index_type))).toEqual(
      new Set(["vocabulary", "grammar", "sentences"]),
    );
  });
  it("matches pinyin typed without spaces or with tone digits", async () => {
    expect((await ids("sentences", "nihao", "pinyin")).length).toBeGreaterThan(0);
    expect((await ids("sentences", "ni3 hao3", "pinyin")).length).toBeGreaterThan(0);
    expect(compactPinyinQuery("这么")).toBeUndefined();
    expect(compactPinyinQuery("zhe4 me")).toBe("zheme");
  });
  it("derives pinyin for Chinese text from printed vocabulary pinyin", () => {
    const lexicon = buildPinyinLexicon([{ hanzi: "这么", pinyin: "zhème" }, { hanzi: "好", pinyin: "hǎo" }]);
    expect(derivePinyin("这么好", lexicon)).toBe("zhème hǎo");
    expect(derivePinyin("日", lexicon)).toBeUndefined();
  });
  it("does not let one index or early lessons crowd out the merged 'all' scope", async () => {
    const merged = await repository.search("all", "a", undefined, 12, "all", false);
    const kinds = new Set(merged.map((entry) => (entry as { index_type?: string }).index_type));
    expect(kinds.size).toBe(3);
  });
  it("searches the authored English aids for sentences the source leaves untranslated", async () => {
    expect(await ids("sentences", "Hello! (polite)", "english")).toContain("dc2-ec1-l01-t004");
    // Found through the aid, but the aid is not presented as the source's own translation.
    const [hit] = await repository.search("sentences", "Hello! (polite)", undefined, 5, "english", false);
    expect((hit as unknown as { translation: unknown }).translation).toBeNull();
    expect(await ids("sentences", "Halo", "english", "id")).toContain("dc2-ec1-l01-t004");
  });
});

describe("Indonesian corpus", () => {
  it("localizes lessons, titles and appendix while keeping Chinese, pinyin and IDs", async () => {
    const [english, indonesian] = await Promise.all([repository.getLesson(1), repository.getLesson(1, "id")]);
    expect(indonesian!.title.zh).toBe(english!.title.zh);
    expect(indonesian!.title.pinyin).toBe(english!.title.pinyin);
    expect(indonesian!.title.en).not.toBe(english!.title.en);
    const keep = (value: unknown): unknown =>
      Array.isArray(value) ? value.map(keep)
        : value && typeof value === "object"
          ? Object.fromEntries(Object.entries(value).filter(([key]) => !/^(en|english|translation|note|example_meaning|example_characters|examples|table_columns|options|words|base_tone|.*_en)$/u.test(key)).map(([key, child]) => [key, keep(child)]))
          : value;
    expect(keep(indonesian)).toEqual(keep(english));
    const lessons = await repository.listLessons("id");
    expect(lessons[0].title.zh).toBe("你好");
    const appendix = await repository.getAppendix("dc2-ec1-app-lp01", "id");
    expect(appendix).not.toEqual(await repository.getAppendix("dc2-ec1-app-lp01"));
  });
  it("translates every English search-index string and keeps English searchable", async () => {
    const source = await Promise.all((["vocabulary", "grammar", "sentences"] as const).map((kind) => repository.index(kind)));
    const target = await Promise.all((["vocabulary", "grammar", "sentences"] as const).map((kind) => repository.index(kind, "id")));
    const unchanged: string[] = [];
    source.forEach((entries, kind) =>
      entries.forEach((entry, position) => {
        const localized = target[kind][position];
        const english = text(object(entry.definitions).en) ?? text(entry.explanation_en);
        const translated = text(object(localized.definitions).en) ?? text(localized.explanation_en);
        if (english && english === translated && english.length > 12 && !/^[A-Z]/u.test(english)) unchanged.push(entry.id);
      }),
    );
    expect(unchanged).toEqual([]);
    expect(await ids("vocabulary", "good, fine", "english", "id")).not.toEqual([]);
    const word = (await repository.search("vocabulary", "好", undefined, 5, "hanzi", false, "id"))[0] as unknown as { definitions: { en: string } };
    expect(word.definitions.en).not.toMatch(/\b(the|and|to be)\b/u);
  });
  it("searches Indonesian terms", async () => {
    const hits = await repository.search("vocabulary", "baik", undefined, 50, "english", false, "id");
    expect(hits.length).toBeGreaterThan(0);
    const sentences = await repository.search("sentences", "Halo", undefined, 50, "english", false, "id");
    expect(sentences.length).toBeGreaterThan(0);
  });
  it("covers every English string in packs, aids, quiz banks and Express curation", () => {
    expect(execFileSync("python3", ["scripts/i18n_corpus.py", "check"], { encoding: "utf8" })).toMatch(/covers every/u);
  });
  it("has Indonesian learning aids for every authored English aid", () => {
    for (let n = 1; n <= 15; n++) {
      const id = `dc2-ec1-l${String(n).padStart(2, "0")}`;
      expect(Object.keys(getLessonTranslations(id, "id")).sort()).toEqual(Object.keys(getLessonTranslations(id)).sort());
    }
  });
  it("keeps the quiz answer key unchanged when translating a bank", async () => {
    const bank = JSON.parse(await (await import("node:fs/promises")).readFile("lib/quiz/bank/l01.json", "utf8"));
    const strings = JSON.parse(await (await import("node:fs/promises")).readFile("lib/quiz/bank/id/l01.json", "utf8"));
    const localized = applyBankOverlay(bank, strings);
    expect(localized.multiple_choice.map((q: { answer: number }) => q.answer)).toEqual(bank.multiple_choice.map((q: { answer: number }) => q.answer));
    expect(localized.fill_blank.map((q: { answer: string }) => q.answer)).toEqual(bank.fill_blank.map((q: { answer: string }) => q.answer));
    expect(localized.multiple_choice[0].prompt).not.toBe(bank.multiple_choice[0].prompt);
    expect(applyOverlay({ a: ["x"] }, { "/a/0": "y" })).toEqual({ a: ["y"] });
    expect(records([{}]).length).toBe(1);
  });

  it("builds Indonesian quiz decks with translated text and the same answer key", async () => {
    const load = async (language: "en" | "id") => {
      const banks = await Promise.all([1, 2, 3].map(async (n) => {
        const name = `l${String(n).padStart(2, "0")}.json`;
        const bank: QuizBankChapter = JSON.parse(await readFile(`lib/quiz/bank/${name}`, "utf8"));
        return language === "en" ? bank : applyBankOverlay(bank, JSON.parse(await readFile(`lib/quiz/bank/id/${name}`, "utf8")));
      }));
      return {
        banks,
        vocabulary: (await repository.index("vocabulary", language)) as never,
        sentences: (await repository.index("sentences", language)) as never,
      };
    };
    const [en, id] = [await load("en"), await load("id")];
    for (const mode of ["choice", "fill"] as const) {
      const config = { mode, difficulty: "medium" as const, chapters: [1, 2, 3], length: 30 as const, lives: 3 as const, seed: "xyz1" };
      const a = buildDeck(config, en as never), b = buildDeck(config, id as never);
      expect(b.questions.length).toBe(a.questions.length);
      expect(b.questions.length).toBeGreaterThan(0);
      const authored = (deck: typeof a) => deck.questions.filter((q) => q.id.startsWith("quiz-")).map((q) => q.id).sort();
      expect(authored(b)).toEqual(authored(a));
      expect(JSON.stringify(b.questions)).not.toEqual(JSON.stringify(a.questions));
    }
  });

  it("keeps every quiz bank's answer key and distractors intact in all 15 chapters", async () => {
    for (let n = 1; n <= 15; n++) {
      const name = `l${String(n).padStart(2, "0")}.json`;
      const bank: QuizBankChapter = JSON.parse(await readFile(`lib/quiz/bank/${name}`, "utf8"));
      const local = applyBankOverlay(bank, JSON.parse(await readFile(`lib/quiz/bank/id/${name}`, "utf8")));
      local.multiple_choice.forEach((q, i) => {
        const source = bank.multiple_choice[i];
        expect(q.id).toBe(source.id);
        expect(q.answer, q.id).toBe(source.answer);
        expect(q.choices.length, q.id).toBe(source.choices.length);
        expect(new Set(q.choices).size, `${q.id} choices stay distinct`).toBe(new Set(source.choices).size);
        if (source.choice_lang === "zh") expect(q.choices).toEqual(source.choices);
        expect(q.prompt, q.id).not.toBe(source.prompt);
      });
      local.fill_blank.forEach((q, i) => {
        const source = bank.fill_blank[i];
        expect([q.answer, q.distractors, q.sentence]).toEqual([source.answer, source.distractors, source.sentence]);
      });
    }
  });
});
