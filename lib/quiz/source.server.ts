import "server-only";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { cache } from "react";
import type { QuizSource, QuizSentence, QuizVocabulary } from "./deck";
import type { QuizBankChapter } from "./types";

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
// Immutable snapshot per process; restart after editing a bank.
let pending: Promise<QuizSource> | undefined;
export const getQuizSource = cache(() => pending ??= openQuizSource().catch((error) => { pending = undefined; throw error; }));
