import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { bankDirectory, loadCorpus, validateChapter } from "./quiz-bank.mjs";

// Merges authored additions into one chapter bank.
// Usage: node scripts/merge-quiz-bank.mjs <lessonNumber> <patch.json> [--dry]
// Patch shape: { "difficulty": { "<existing id>": 1|2|3 },
//   "multiple_choice": [ item without id ], "fill_blank": [ item without id ] }
// Existing items keep their ids; new items get the next free number.
const [lessonArg, patchPath, flag] = process.argv.slice(2);
const lesson = Number(lessonArg);
if (!Number.isInteger(lesson) || !patchPath) { console.error("Usage: node scripts/merge-quiz-bank.mjs <lesson> <patch.json> [--dry]"); process.exit(1); }
const pad = String(lesson).padStart(2, "0");
const file = resolve(bankDirectory, `l${pad}.json`);
const bank = JSON.parse(await readFile(file, "utf8"));
const patch = JSON.parse(await readFile(patchPath, "utf8"));
const corpus = await loadCorpus(process.env.CHINESE_CORPUS_ROOT || ".");

const tiers = patch.difficulty ?? {};
for (const item of [...bank.multiple_choice, ...bank.fill_blank])
  if (tiers[item.id] !== undefined) item.difficulty = tiers[item.id];
const mcOrder = ["id", "difficulty", "vocab_ids", "kind", "prompt", "prompt_zh", "choice_lang", "choices", "answer", "explanation"];
const fbOrder = ["id", "difficulty", "vocab_id", "sentence", "answer", "distractors", "translation", "source_sentence_id"];
const normalize = (order) => (item) => Object.fromEntries([...order.filter((key) => key in item), ...Object.keys(item).filter((key) => !order.includes(key))].map((key) => [key, item[key]]));
const add = (list, additions, kind) => {
  const used = list.map((item) => Number(item.id.split("-").at(-1)));
  let next = Math.max(0, ...used) + 1;
  const seen = new Set(list.map((item) => item.prompt ?? item.sentence));
  let skipped = 0;
  for (const raw of additions ?? []) {
    const key = raw.prompt ?? raw.sentence;
    if (seen.has(key)) { skipped++; continue; }
    seen.add(key);
    list.push({ ...raw, id: `quiz-l${pad}-${kind}-${String(next++).padStart(2, "0")}` });
  }
  if (skipped) console.log(`  skipped ${skipped} duplicate ${kind} item(s)`);
};
add(bank.multiple_choice, patch.multiple_choice, "mc");
add(bank.fill_blank, patch.fill_blank, "fb");
bank.multiple_choice = bank.multiple_choice.map(normalize(mcOrder));
bank.fill_blank = bank.fill_blank.map(normalize(fbOrder));

const errors = validateChapter(bank, corpus, lesson);
console.log(`Chapter ${lesson}: ${bank.multiple_choice.length} multiple choice, ${bank.fill_blank.length} fill; ${errors.length} problem(s)`);
for (const error of errors) console.log(`  - ${error}`);
if (errors.length) process.exit(1);
if (flag === "--dry") process.exit(0);

// Keep primitive arrays on one line, matching the existing bank formatting.
const text = JSON.stringify(bank, null, 2).replace(/\[\s+((?:"(?:[^"\\]|\\.)*"|\d+)(?:,\s+(?:"(?:[^"\\]|\\.)*"|\d+))*)\s+\]/g, (_, body) => `[${body.replace(/,\s+/g, ", ")}]`);
await writeFile(file, `${text}\n`);
