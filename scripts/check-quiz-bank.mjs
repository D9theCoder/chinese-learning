import { loadBank, loadCorpus, validateChapter } from "./quiz-bank.mjs";

// Usage: node scripts/check-quiz-bank.mjs [lessonNumber...]
const only = process.argv.slice(2).map(Number);
const corpus = await loadCorpus(process.env.CHINESE_CORPUS_ROOT || ".");
const chapters = (await loadBank()).filter(({ lesson }) => only.length === 0 || only.includes(lesson));
let failed = 0;
for (const { lesson, bank } of chapters) {
  const errors = validateChapter(bank, corpus, lesson);
  failed += errors.length;
  const counts = `${bank.multiple_choice?.length ?? 0} multiple choice, ${bank.fill_blank?.length ?? 0} fill in the blanks`;
  console.log(`Chapter ${lesson}: ${errors.length ? `${errors.length} problem(s)` : "ok"} (${counts})`);
  for (const error of errors) console.log(`  - ${error}`);
}
if (chapters.length === 0) { console.error("No quiz bank chapters found."); process.exit(1); }
if (failed) process.exit(1);
