import "server-only";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { cache } from "react";
import { getRepository } from "@/lib/corpus/repository.server";
import { applyBankOverlay } from "./localize";
import type { Language } from "@/lib/i18n";
import type { QuizSource, QuizSentence, QuizVocabulary } from "./deck";
import type { QuizBankChapter } from "./types";

async function openLocalizedQuizSource(language: Language): Promise<QuizSource> {
  const source = await getQuizSource("en");
  const repository = await getRepository();
  const bankDirectory = resolve(process.cwd(), "lib/quiz/bank", language);
  const banks = await Promise.all(source.banks.map(async (bank) => {
    const name = `l${String(bank.lesson_number).padStart(2, "0")}.json`;
    try {
      return applyBankOverlay(bank, JSON.parse(await readFile(resolve(bankDirectory, name), "utf8")));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return bank;
      throw error;
    }
  }));
  return {
    banks,
    vocabulary: (await repository.index("vocabulary", language, false)) as unknown as QuizVocabulary[],
    sentences: (await repository.index("sentences", language, false)) as unknown as QuizSentence[],
  };
}

// App-authored question banks plus the canonical indexes they reference.
// `npm run quiz:check` validates both before every build.
async function openQuizSource(): Promise<QuizSource> {
  const appRoot = process.cwd();
  const corpusRoot = resolve(process.env.CHINESE_CORPUS_ROOT || appRoot);
  const index = async <T,>(name: string): Promise<T[]> =>
    JSON.parse(await readFile(resolve(corpusRoot, "generated", name), "utf8")).entries;
  const bankDirectory = resolve(appRoot, "lib/quiz/bank");
  const files = (await readdir(bankDirectory)).filter((name) => /^l\d{2}\.json$/.test(name)).sort();
  const banks = await Promise.all(files.map(async (name): Promise<QuizBankChapter> =>
    JSON.parse(await readFile(resolve(bankDirectory, name), "utf8"))));
  return {
    banks,
    vocabulary: await index<QuizVocabulary>("vocabulary-index.json"),
    sentences: await index<QuizSentence>("sentence-index.json"),
  };
}
// Immutable snapshot per process and language; restart after editing a bank.
const pending = new Map<Language, Promise<QuizSource>>();
export const getQuizSource = cache((language: Language = "en") => {
  let source = pending.get(language);
  if (!source) {
    source = (language === "en" ? openQuizSource() : openLocalizedQuizSource(language)).catch((error) => {
      pending.delete(language);
      throw error;
    });
    pending.set(language, source);
  }
  return source;
});
