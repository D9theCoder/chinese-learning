import { describe, expect, it } from "vitest";
import { answerForms, chapterScope, loadBank, loadCorpus, validateChapter } from "@/scripts/quiz-bank.mjs";
import { buildDeck, chapterSummary, drillWords, parseQuizConfig, quizHref, type QuizSentence, type QuizSource, type QuizVocabulary } from "@/lib/quiz/deck";
import { canSplit, createGame, currentQuestion, isBossRound, isResumable, missedWords, quizReducer, splitChoices, summarize, type QuizAction, type QuizGameState } from "@/lib/quiz/game";
import { quizTones, toneLabel, toneSequence } from "@/lib/quiz/tones";
import { quizModes, selectionCounts, type QuizBankChapter, type QuizConfig, type QuizDeck, type QuizMode } from "@/lib/quiz/types";

const corpus: { vocabulary: QuizVocabulary[]; sentences: QuizSentence[] } = await loadCorpus();
const banks = await loadBank();
const source: QuizSource = { banks: banks.map(({ bank }) => bank as QuizBankChapter), vocabulary: corpus.vocabulary, sentences: corpus.sentences };
const mounted = [...new Set(corpus.vocabulary.map((entry) => entry.lesson_number))].sort((a, b) => a - b);
const config = (patch: Partial<QuizConfig> = {}): QuizConfig => ({ mode: "choice", difficulty: "medium", chapters: [3, 5], length: 10, lives: 3, seed: "abcd1234", ...patch });
const han = /\p{Script=Han}/gu;

describe("app-authored quiz bank", () => {
  it("has a validated bank for every mounted chapter", () => {
    expect(banks.map(({ lesson }) => lesson)).toEqual(mounted);
    for (const { lesson, bank } of banks) expect(validateChapter(bank, corpus, lesson)).toEqual([]);
  });
  it("rejects characters a chapter has not taught, pinyin, and answers that do not spell the word", () => {
    const bank = structuredClone(banks[0].bank);
    bank.multiple_choice[0].prompt = "Which greeting uses 银行 correctly?";
    bank.fill_blank[0].translation = "Nǐ hǎo!";
    bank.fill_blank[1].answer = "你们们";
    const errors = validateChapter(bank, corpus, 1).join("\n");
    expect(errors).toMatch(/uses 银, which is not taught by chapter 1/u);
    expect(errors).toMatch(/tone-marked pinyin/u);
    expect(errors).toMatch(/does not spell/u);
  });
  it("derives answer spellings from source notation without inventing words", () => {
    expect(answerForms("没(有)")).toEqual(["没", "没有"]);
    expect(answerForms("星期日/天")).toEqual(["星期日", "星期天"]);
    expect(answerForms("……的时候")).toEqual(["的时候"]);
    expect(answerForms("从……到……")).toEqual([]);
  });
});

describe("quiz decks", () => {
  it("rebuilds the same deck from the same URL and a different one from another seed", () => {
    expect(buildDeck(config(), source)).toEqual(buildDeck(config(), source));
    expect(buildDeck(config({ seed: "zzzz9999" }), source).questions.map((question) => question.id))
      .not.toEqual(buildDeck(config(), source).questions.map((question) => question.id));
  });
  it("only shows characters taught up to the selected chapters", () => {
    for (const mode of quizModes) {
      for (const chapter of mounted) {
        const allowed = chapterScope(corpus, chapter).characters;
        const deck = buildDeck(config({ mode, chapters: [chapter], length: 30 }), source);
        for (const question of [...deck.questions, ...deck.reserve])
          for (const character of JSON.stringify(question).match(han) ?? []) expect(allowed.has(character), `${question.id} ${character}`).toBe(true);
      }
    }
  });
  it("keeps every answer key inside its options and options distinct", () => {
    for (const mode of ["fill", "choice", "listen", "tone"] as QuizMode[]) {
      const deck = buildDeck(config({ mode, chapters: mounted, length: 30 }), source);
      for (const question of deck.questions) {
        if (question.kind === "flash" || question.kind === "match" || question.kind === "scramble") continue;
        const options = question.kind === "fill" ? question.options : question.choices;
        expect(options).toHaveLength(4);
        expect(new Set(options).size).toBe(4);
        expect(question.answer).toBeGreaterThanOrEqual(0);
        expect(question.answer).toBeLessThan(4);
      }
    }
  });
  it("keeps derived meaning options distinct across different quiz seeds", () => {
    const vocabulary = [
      ["一", "yī", "one"], ["二", "èr", "two"], ["两", "liǎng", "two"],
      ["三", "sān", "three"], ["四", "sì", "four"],
    ].map(([hanzi, pinyin, meaning], index): QuizVocabulary => ({
      id: `word-${index}`, hanzi, pinyin, definitions: { en: meaning },
      part_of_speech: ["num."], group: "main", lesson_number: 1,
    }));
    for (let index = 0; index < 12; index++) {
      const deck = buildDeck(config({ chapters: [1], length: 10, seed: `audit${index}` }), { banks: [], sentences: [], vocabulary });
      for (const question of [...deck.questions, ...deck.reserve]) {
        if (question.kind !== "choice") continue;
        expect(new Set(question.choices).size, question.id).toBe(question.choices.length);
      }
    }
  });
  it("puts source English and printed pinyin on fill-in sentences that come from the textbook", () => {
    const sentences = new Map(corpus.sentences.map((entry) => [entry.id, entry]));
    const item = source.banks.flatMap((bank) => bank.fill_blank).find((entry) => entry.source_sentence_id && sentences.get(entry.source_sentence_id)?.pinyin);
    expect(item).toBeDefined();
    const lesson = Number(item!.id.slice(6, 8));
    const question = buildDeck(config({ mode: "fill", chapters: [lesson], length: 30 }), source).questions.find((entry) => entry.id === item!.id);
    expect(question).toMatchObject({ kind: "fill", fromSource: true, pinyin: sentences.get(item!.source_sentence_id!)!.pinyin });
  });
  it("drills taught words, never proper names, and counts exactly what a deck can hold", () => {
    expect(drillWords(corpus.vocabulary, mounted).some((entry) => entry.group === "proper_name")).toBe(false);
    const summaries = mounted.map((lessonNumber) => chapterSummary(source, { lessonNumber, titleZh: "", titleEn: null }));
    for (const chapters of [[1], [7], [2, 3], mounted]) {
      const counts = selectionCounts(summaries.filter((summary) => chapters.includes(summary.lessonNumber)));
      for (const mode of quizModes.filter((entry) => entry !== "match")) {
        const deck = buildDeck(config({ mode, chapters, length: 30 }), source);
        expect(deck.questions.length + deck.reserve.length, `${mode} ${chapters}`).toBe(Math.min(counts[mode], 33));
      }
    }
  });
  it("plays Listen and pick by sound: the heard word is the answer and no option sounds the same", () => {
    const pinyin = new Map(corpus.vocabulary.map((entry) => [entry.hanzi, entry.pinyin.toLowerCase().replace(/[^\p{L}]/gu, "")]));
    for (const chapters of [[1], mounted]) {
      const deck = buildDeck(config({ mode: "listen", chapters, length: 30 }), source);
      expect(deck.questions.length).toBeGreaterThan(0);
      for (const question of deck.questions) {
        if (question.kind !== "choice") throw new Error("listen questions are choices");
        expect(question.audio).toBe(question.choices[question.answer]);
        expect(question.audio).toBe(question.words[0].hanzi);
        expect(question.promptZh).toBeNull();
        expect(question.promptPinyin).toBeNull();
        for (const [index, choice] of question.choices.entries())
          if (index !== question.answer) expect(pinyin.get(choice)).not.toBe(pinyin.get(question.audio!));
      }
    }
  });
  it("accepts only complete quiz URLs for mounted chapters", () => {
    expect(parseQuizConfig({ mode: "fill", chapters: "5,3,3", length: "20", lives: "5", seed: "abcd" }, mounted))
      .toEqual({ mode: "fill", difficulty: "medium", chapters: [3, 5], length: 20, lives: 5, seed: "abcd" });
    // Say it was removed; an old link falls back to the setup screen.
    expect(parseQuizConfig({ mode: "speak", chapters: "1", length: "10", lives: "3", seed: "abcd" }, mounted)).toBeNull();
    expect(parseQuizConfig({ mode: "fill", chapters: "all", length: "10", lives: "3", seed: "abcd" }, mounted)?.chapters).toEqual(mounted);
    for (const bad of [{ chapters: "99" }, { length: "11" }, { lives: "4" }, { mode: "invalid" }, { difficulty: "brutal" }, { seed: "../x" }, { chapters: "1;2" }])
      expect(parseQuizConfig({ mode: "fill", chapters: "1", length: "10", lives: "3", seed: "abcd", ...bad }, mounted)).toBeNull();
    expect(quizHref({ ...config(), chapters: "all" })).toBe("/quiz/play?mode=choice&difficulty=medium&chapters=all&length=10&lives=3&seed=abcd1234");
  });
});

describe("quiz difficulty", () => {
  it("plays links made before difficulty existed as medium", () => {
    expect(parseQuizConfig({ mode: "fill", chapters: "3", length: "10", lives: "3", seed: "abcd" }, mounted)?.difficulty).toBe("medium");
    expect(parseQuizConfig({ mode: "fill", difficulty: "hard", chapters: "3", length: "10", lives: "3", seed: "abcd" }, mounted)?.difficulty).toBe("hard");
  });
  it("builds a different deck per difficulty and leans toward the chosen tier", () => {
    const tier = (difficulty: "easy" | "hard") => {
      const deck = buildDeck(config({ mode: "choice", difficulty, chapters: mounted, length: 30 }), source);
      const authored = deck.questions.filter((question) => question.kind === "choice" && question.id.startsWith("quiz-"));
      return authored.reduce((total, question) => total + (question.kind === "choice" ? question.difficulty : 0), 0) / Math.max(authored.length, 1);
    };
    expect(tier("hard")).toBeGreaterThan(tier("easy"));
  });
  it("hides the English hint on hard blanks only", () => {
    for (const difficulty of ["easy", "medium", "hard"] as const)
      for (const question of buildDeck(config({ mode: "fill", difficulty, chapters: [5], length: 10 }), source).questions)
        expect(question.kind === "fill" && question.hideTranslation).toBe(difficulty === "hard");
  });
  it("turns textbook sentences into translation puzzles with the printed Hanzi as the answer", () => {
    const sentences = new Map(corpus.sentences.map((entry) => [entry.hanzi, entry]));
    const deck = buildDeck(config({ mode: "choice", chapters: mounted, length: 30 }), source);
    const puzzles = [...deck.questions, ...deck.reserve].filter((question) => question.kind === "choice" && question.id.startsWith("sentence:"));
    expect(puzzles.length).toBeGreaterThan(0);
    for (const question of puzzles) {
      if (question.kind !== "choice") continue;
      expect(sentences.has(question.choices[question.answer]), question.id).toBe(true);
      expect(question.prompt).toMatchObject({ params: { translation: sentences.get(question.choices[question.answer])!.translation!.trim() } });
    }
  });
  it("scores by difficulty and doubles the boss round", () => {
    const deck = buildDeck(config({ length: 10 }), source);
    const hit: QuizAction = { type: "answer", choice: 0, correct: true, elapsedMs: 20000 };
    expect(quizReducer(createGame("k", deck, 3, "hard"), hit, deck).score).toBe(130);
    expect(quizReducer(createGame("k", deck, 3, "easy"), hit, deck).score).toBe(80);
    const last = { ...createGame("k", deck, 3), index: 9 };
    expect(isBossRound(last)).toBe(true);
    expect(quizReducer(last, hit, deck).score).toBe(200);
  });
});

describe("quiz game rules", () => {
  const deck: QuizDeck = buildDeck(config({ length: 10 }), source);
  const play = (state: QuizGameState, ...actions: QuizAction[]) => actions.reduce((current, action) => quizReducer(current, action, deck), state);
  const right: QuizAction = { type: "answer", choice: 0, correct: true, elapsedMs: 20000 };
  const wrong: QuizAction = { type: "answer", choice: 1, correct: false, elapsedMs: 20000 };
  const next: QuizAction = { type: "next" };

  it("scores combos and speed, and rewards every fifth answer in a row", () => {
    let state = play(createGame("/quiz/play", deck, 3), { ...right, elapsedMs: 3000 }, next);
    expect(state.score).toBe(150);
    state = play(state, right, next, right, next);
    expect(state.score).toBe(150 + 100 + 200);
    state = play(state, wrong, next);
    expect(state.lives).toBe(2);
    state = play(state, right, next, right, next, right, next, right, next, right);
    expect(state.feedback?.reward).toBe("life");
    expect(state.lives).toBe(3);
    expect(state.bestStreak).toBe(5);
  });
  it("lets a shield absorb one miss and ends the run when the last lantern goes out", () => {
    let state = play(createGame("/quiz/play", deck, 3), { type: "shield" }, wrong);
    expect(state).toMatchObject({ lives: 3, shield: false, feedback: { shieldUsed: true } });
    expect(play(state, { type: "shield" }).shield).toBe(false);
    state = play(state, next, wrong, next, wrong, next, wrong, next);
    expect(state.phase).toBe("finished");
    expect(summarize(state)).toMatchObject({ outcome: "out", correct: 0, answered: 4 });
  });
  it("splits away two wrong options and skips to a reserve question once per power-up", () => {
    const start = createGame("/quiz/play", deck, 3);
    const question = currentQuestion(start, deck)!;
    const hidden = splitChoices(question);
    expect(hidden).toHaveLength(2);
    expect(hidden).not.toContain(question.kind === "choice" || question.kind === "fill" ? question.answer : -1);
    const skipped = play(start, { type: "split", hidden }, { type: "skip" });
    expect(skipped.hidden).toEqual([]);
    expect(currentQuestion(skipped, deck)?.id).toBe(deck.reserve[0].id);
    expect(play(skipped, { type: "skip" })).toEqual(skipped);
  });
  it("resumes only an unfinished run of the same quiz", () => {
    const state = play(createGame("/quiz/play?a", deck, 3), right, next);
    expect(isResumable(state, "/quiz/play?a", deck)).toBe(true);
    expect(isResumable(state, "/quiz/play?b", deck)).toBe(false);
    expect(isResumable({ ...state, order: ["missing", ...state.order.slice(1)] }, "/quiz/play?a", deck)).toBe(false);
    expect(isResumable({ ...state, phase: "finished" }, "/quiz/play?a", deck)).toBe(false);
  });
  it("preserves the final missed answer across reload before Continue", () => {
    const state = play(createGame("/quiz/play", deck, 1), wrong);
    expect(state).toMatchObject({ phase: "feedback", lives: 0 });
    expect(isResumable(state, "/quiz/play", deck)).toBe(true);
    expect(play(state, next).phase).toBe("finished");
  });
});


describe("tone patterns", () => {
  it("reads one tone per syllable from printed pinyin and refuses ambiguous words", () => {
    expect(toneSequence("nǐ hǎo")).toEqual([3, 3]);
    expect(toneSequence("xiūxi")).toEqual([1, 5]);
    expect(toneSequence("tǐyùguǎn")).toEqual([3, 4, 3]);
    expect(toneSequence("xiānggǎng")).toEqual([1, 3]);
    expect(quizTones("休息", "xiūxi")).toEqual([1, 5]);
    expect(quizTones("你好", "nǐ hǎo")).toBeNull(); // spoken 2nd + 3rd
    expect(quizTones("不是", "bú shì")).toBeNull(); // 不 changes tone
    expect(quizTones("哪儿", "nǎr")).toBeNull(); // erhua
  });
  it("asks for the tones of a heard word with four distinct same-length patterns", () => {
    const vocabulary = new Map(corpus.vocabulary.map((entry) => [entry.id, entry]));
    for (const chapters of [[1], [6], mounted]) {
      const deck = buildDeck(config({ mode: "tone", chapters, length: 30 }), source);
      expect(deck.questions.length).toBeGreaterThan(0);
      for (const question of [...deck.questions, ...deck.reserve]) {
        if (question.kind !== "choice") throw new Error("tone questions are choices");
        const entry = vocabulary.get(question.words[0].id)!;
        const tones = quizTones(entry.hanzi, entry.pinyin)!;
        expect(question.audio).toBe(entry.hanzi);
        expect(question.choices[question.answer]).toBe(toneLabel(tones));
        expect(new Set(question.choices).size).toBe(4);
        for (const choice of question.choices) expect(choice.split(" + ")).toHaveLength(tones.length);
        expect(question.promptPinyin).toBeNull();
      }
    }
  });
});

describe("pair lanterns", () => {
  it("builds boards of distinct words whose two columns hold the same words", () => {
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      const deck = buildDeck(config({ mode: "match", difficulty, chapters: mounted, length: 30 }), source);
      expect(deck.questions).toHaveLength({ easy: 8, medium: 6, hard: 5 }[difficulty]);
      const seen = new Set<string>();
      for (const board of [...deck.questions, ...deck.reserve]) {
        if (board.kind !== "match") throw new Error("match questions are boards");
        expect(board.hanzi).toHaveLength({ easy: 4, medium: 5, hard: 6 }[difficulty]);
        expect(board.meanings.map((word) => word.id).sort()).toEqual(board.hanzi.map((word) => word.id).sort());
        expect(new Set(board.meanings.map((word) => word.meaning.toLowerCase())).size).toBe(board.meanings.length);
        expect(board.showPinyin).toBe(difficulty === "easy");
        for (const word of board.hanzi) { expect(seen.has(word.id)).toBe(false); seen.add(word.id); }
      }
    }
  });
  it("charges a lantern for each wrong link, lets a shield absorb one, and scores a cleared board", () => {
    const deck = buildDeck(config({ mode: "match", chapters: [3, 5], length: 10 }), source);
    const board = currentQuestion(createGame("k", deck, 3), deck)!;
    if (board.kind !== "match") throw new Error("expected a board");
    const [one, two] = board.hanzi;
    const play = (state: QuizGameState, ...actions: QuizAction[]) => actions.reduce((current, action) => quizReducer(current, action, deck), state);
    const missed = play(createGame("k", deck, 3), { type: "miss", wordIds: [one.id, two.id] });
    expect(missed).toMatchObject({ lives: 2, streak: 0, phase: "question", missedWordIds: [one.id, two.id] });
    const shielded = play(createGame("k", deck, 3), { type: "shield" }, { type: "miss", wordIds: [one.id] });
    expect(shielded).toMatchObject({ lives: 3, shield: false });
    const cleared = play(missed, { type: "answer", choice: null, correct: false, elapsedMs: null, cleared: true });
    expect(cleared).toMatchObject({ lives: 2, streak: 1, phase: "feedback", feedback: { correct: true } });
    expect(cleared.score).toBeGreaterThan(0);
    expect(summarize(cleared).correct).toBe(0);
    expect(missedWords(cleared, deck).map((word) => word.id)).toEqual([one.id, two.id]);
    const out = play(createGame("k", deck, 1), { type: "miss", wordIds: [one.id] });
    expect(out).toMatchObject({ lives: 0, phase: "feedback", feedback: { correct: false } });
    expect(isResumable(out, "k", deck)).toBe(true);
    expect(play(out, { type: "next" }).phase).toBe("finished");
    expect(canSplit(board)).toBe(false);
  });
});

describe("sentence scramble", () => {
  const han = (value: string) => (value.match(/\p{Script=Han}/gu) ?? []).join("");
  it("splits taught sentences into shuffled tiles that rebuild exactly the printed sentence", () => {
    const decoys = { easy: 0, medium: 1, hard: 2 };
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      const deck = buildDeck(config({ mode: "scramble", difficulty, chapters: mounted, length: 30 }), source);
      expect(deck.questions.length).toBeGreaterThan(20);
      for (const question of [...deck.questions, ...deck.reserve]) {
        if (question.kind !== "scramble") throw new Error("scramble questions are sentences");
        const real = question.tiles.filter((tile) => !tile.decoy).map((tile) => tile.text);
        expect(real.length, question.id).toBeGreaterThanOrEqual(3);
        expect(real.length).toBeLessThanOrEqual(8);
        expect(question.tiles.filter((tile) => tile.decoy)).toHaveLength(decoys[difficulty]);
        expect(han(question.sentence)).toBe(question.answer);
        expect([...real.join("")].sort()).toEqual([...question.answer].sort());
        expect(real.join(""), "tiles start already solved").not.toBe(question.answer);
        expect(question.translation.trim()).not.toBe("");
        if (!question.fromSource) expect(question.pinyin).toBeNull();
      }
    }
  });
  it("only offers 50/50 when there are extra tiles to remove", () => {
    const easy = buildDeck(config({ mode: "scramble", difficulty: "easy", chapters: mounted }), source).questions[0];
    const hard = buildDeck(config({ mode: "scramble", difficulty: "hard", chapters: mounted }), source).questions[0];
    expect(canSplit(easy)).toBe(false);
    expect(canSplit(hard)).toBe(true);
    if (hard.kind !== "scramble") throw new Error("expected a sentence");
    const hidden = splitChoices(hard);
    expect(hidden).toHaveLength(2);
    for (const index of hidden) expect(hard.tiles[index].decoy).toBe(true);
  });
});
