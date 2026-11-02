import { answerForms, chapterScope, loadCorpus } from "./quiz-bank.mjs";

// Prints the material a quiz author may use for one chapter.
// Usage: node scripts/quiz-context.mjs <lessonNumber>
const lesson = Number(process.argv[2]);
if (!Number.isInteger(lesson)) { console.error("Usage: node scripts/quiz-context.mjs <lessonNumber>"); process.exit(1); }
const corpus = await loadCorpus(process.env.CHINESE_CORPUS_ROOT || ".");
const scope = chapterScope(corpus, lesson);
const line = (entry) => `${entry.id} | ${entry.hanzi} | ${entry.pinyin} | ${entry.part_of_speech.join(", ")} | ${entry.definitions.en} | ${entry.group}`;
console.log(`# Chapter ${lesson} target vocabulary (quiz these; proper names are context only)`);
for (const entry of scope.vocabulary.filter((entry) => entry.lesson_number === lesson)) console.log(line(entry));
console.log(`\n# Chapter ${lesson} source sentences (id | hanzi | translation)`);
for (const entry of scope.sentences.filter((entry) => entry.lesson_number === lesson)) console.log(`${entry.id} | ${entry.hanzi} | ${entry.translation ?? "-"}`);
console.log(`\n# Earlier vocabulary you may also use (chapters 1-${lesson - 1})`);
for (const entry of scope.vocabulary.filter((entry) => entry.lesson_number < lesson)) console.log(`L${entry.lesson_number} ${entry.id} | ${entry.hanzi} | ${entry.definitions.en}`);
console.log(`\n# Words allowed as fill-in-the-blank distractors`);
console.log([...scope.words].filter(Boolean).join(" "));
console.log(`\n# Every Han character you may use (${scope.characters.size})`);
console.log([...scope.characters].join(""));
console.log(`\n# Answer spellings for chapter ${lesson} words`);
for (const entry of scope.vocabulary.filter((entry) => entry.lesson_number === lesson && entry.group !== "proper_name"))
  console.log(`${entry.id}: ${answerForms(entry.hanzi).join(" / ") || "(not blankable)"}`);
