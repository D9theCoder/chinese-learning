import { describe, expect, it } from "vitest";
import { createEmptyCard } from "ts-fsrs";
import {
  QUEUE_TARGET,
  REVIEW_ROUND_CAP,
  countMissedSourceItems,
  queueAllowance,
  rankQueue,
  withExerciseMisses,
  writingCardId,
  writingReserve,
  type QueueSignals,
  type QueueWord,
} from "@/lib/review/auto-queue";
import { cardMeaning, meaningChoices } from "@/lib/review/choices";
import { enrollGrammar, enrollGrammarBatch, enrollSentenceBatch } from "@/lib/review/fsrs";
import { db, type ReviewCard } from "@/lib/storage/db.client";

const word = (id: string, hanzi: string, lessonNumber: number): QueueWord => ({ id, hanzi, lessonNumber, meaning: hanzi });
const grammar = (id: string, topicZh: string, lessonNumber: number, sectionId: string, meaning = "grammar"): QueueWord => ({
  id,
  hanzi: topicZh,
  meaning,
  lessonNumber,
  kind: "grammar",
  sectionId,
});
const signals = (partial: Partial<QueueSignals> = {}): QueueSignals => ({
  missed: {},
  flagged: new Set(),
  mistakeCharacters: new Set(),
  studiedLessons: new Set(),
  ...partial,
});
const card = (id: string, back: string, reps = 0, extra: Partial<ReviewCard> = {}): ReviewCard => ({
  id: `vocab:${id}:recognition`,
  sourceItemId: id,
  kind: "recognition",
  front: id,
  back,
  corpusRevision: "r",
  card: { ...createEmptyCard(new Date(0)), reps },
  due: 0,
  algorithmVersion: "test",
  ...extra,
});
const grammarCard = (id: string, back: string, reps = 0): ReviewCard =>
  card(id, back, reps, { id: `grammar:${id}:recognition`, sourceItemId: id });

describe("rankQueue", () => {
  const words = [word("a", "你", 1), word("b", "好", 1), word("c", "工作", 5), word("d", "学生", 5), word("e", "老师", 9)];

  it("queues nothing the learner has shown no need for", () => {
    expect(rankQueue(words, signals(), new Set())).toEqual([]);
  });

  it("puts quiz misses ahead of flags, handwriting mistakes and plain exposure", () => {
    const picks = rankQueue(
      words,
      signals({ missed: { c: 1 }, flagged: new Set(["d"]), mistakeCharacters: new Set(["好"]), studiedLessons: new Set([1]) }),
      new Set(),
    );
    expect(picks.map((pick) => [pick.word.id, pick.reason])).toEqual([
      ["b", "mistakes"],
      ["c", "missed"],
      ["d", "flagged"],
      ["a", "studied"],
    ]);
    expect(picks[0].score).toBe(5);
  });

  it("counts at most three misses, skips enrolled words and offers a repeated word once", () => {
    const repeated = [...words, word("f", "工作", 11)];
    const picks = rankQueue(repeated, signals({ missed: { c: 9, f: 1 }, studiedLessons: new Set([1]) }), new Set(["a"]));
    expect(picks.map((pick) => pick.word.id)).toEqual(["c", "b"]);
    expect(picks[0].score).toBe(15);
  });

  it("queues grammar points in studied sections without colliding with vocabulary Hanzi", () => {
    const candidates: QueueWord[] = [
      word("l01-v01", "您好", 1),
      grammar("l01-g01", "您好", 1, "dc2-ec1-l01-s09"),
      grammar("l02-g01", "你呢？", 2, "dc2-ec1-l02-s09"),
    ];
    const picks = rankQueue(
      candidates,
      signals({ studiedLessons: new Set([1]), studiedSections: new Set(["dc2-ec1-l01-s09"]) }),
      new Set(),
    );
    expect(picks.map((pick) => [pick.word.id, pick.word.kind ?? "vocab", pick.reason, pick.score])).toEqual([
      ["l01-v01", "vocab", "studied", 2],
      ["l01-g01", "grammar", "studied", 2],
    ]);
  });

  it("queues sentences the learner marked studied, apart from words and grammar with the same text", () => {
    const sentence = (id: string): QueueWord => ({ id, hanzi: "您好", lessonNumber: 1, kind: "sentence" });
    const picks = rankQueue(
      [word("v1", "您好", 1), sentence("s1"), sentence("s2")],
      signals({ studiedItems: new Set(["s1"]) }),
      new Set(),
    );
    expect(picks.map((pick) => [pick.word.id, pick.word.kind ?? "vocab", pick.reason])).toEqual([["s1", "sentence", "studied"]]);
  });

  it("ranks a hand-marked sentence ahead of words it shares a studied lesson with", () => {
    const sentence: QueueWord = { id: "s1", hanzi: "你好吗？", lessonNumber: 1, kind: "sentence" };
    const picks = rankQueue(
      [word("v1", "你", 1), word("v2", "好", 1), sentence],
      signals({ studiedLessons: new Set([1]), studiedItems: new Set(["s1"]) }),
      new Set(),
    );
    expect(picks.map((pick) => pick.word.id)).toEqual(["s1", "v1", "v2"]);
  });

  it("accepts a list of missed exercise source item ids with the same miss weight and 3-miss cap", () => {
    expect(countMissedSourceItems(["c", "d", "c", "c", "c"])).toEqual({ c: 4, d: 1 });
    const nextSignals = withExerciseMisses(signals({ studiedLessons: new Set([1]) }), ["c", "c", "c", "c", "d"]);
    const picks = rankQueue(words, nextSignals, new Set());
    expect(picks.map((pick) => [pick.word.id, pick.reason, pick.score])).toEqual([
      ["c", "exerciseMissed", 15],
      ["d", "exerciseMissed", 5],
      ["a", "studied", 2],
      ["b", "studied", 2],
    ]);
  });
});

describe("queueAllowance and pace limits", () => {
  it("uses 20-card queue target and round cap", () => {
    expect(QUEUE_TARGET).toBe(20);
    expect(REVIEW_ROUND_CAP).toBe(20);
  });

  it("tops the never-rated pile up to the target and ignores paused cards", () => {
    const fourteen = Array.from({ length: 14 }, (_, index) => card(`w${index}`, "x"));
    expect(queueAllowance(fourteen)).toBe(6);
    const cards = [card("a", "x"), card("b", "x"), card("c", "x", 3), card("d", "x", 0, { suspended: true })];
    expect(queueAllowance(cards)).toBe(18);
    expect(queueAllowance(Array.from({ length: 22 }, (_, index) => card(String(index), "x")))).toBe(0);
  });
});

describe("meaningChoices and grammar cards", () => {
  const deck = [card("a", "nǐ\nyou"), card("b", "hǎo\ngood"), card("c", "shū\nbook"), card("d", "rén\nperson"), card("e", "gǒu\ndog")];
  const grammarDeck = [
    grammarCard("g1", "Polite form of 你"),
    grammarCard("g2", "Abbreviated question with 呢"),
    grammarCard("g3", "Polite question for surname"),
    grammarCard("g4", "Possessive particle 的"),
  ];

  it("offers the answer among four distinct meanings, stable for the same review", () => {
    const first = meaningChoices(deck[0], deck)!;
    expect(first.answer).toBe("you");
    expect(new Set(first.options).size).toBe(4);
    expect(first.options).toContain("you");
    expect(meaningChoices(deck[0], deck)).toEqual(first);
  });

  it("falls back to a plain reveal without three other meanings or without a meaning", () => {
    expect(meaningChoices(deck[0], deck.slice(0, 3))).toBeNull();
    expect(meaningChoices(card("z", "only one line"), deck)).toBeNull();
    expect(meaningChoices({ ...deck[0], kind: "writing" }, deck)).toBeNull();
  });

  it("draws grammar distractors from grammar cards only and vocab distractors from vocab cards only", () => {
    const mixed = [...deck, ...grammarDeck];
    expect(cardMeaning(grammarDeck[0])).toBe("Polite form of 你");

    const grammarPick = meaningChoices(grammarDeck[0], mixed)!;
    expect(grammarPick.answer).toBe("Polite form of 你");
    expect(grammarPick.options).toHaveLength(4);
    for (const option of grammarPick.options) {
      expect(grammarDeck.map((g) => g.back)).toContain(option);
    }

    // Fewer than 4 grammar cards falls back to null even when vocab cards exist in the deck.
    expect(meaningChoices(grammarDeck[0], [...deck, ...grammarDeck.slice(0, 3)])).toBeNull();

    const vocabPick = meaningChoices(deck[0], mixed)!;
    for (const option of vocabPick.options) {
      expect(grammarDeck.map((g) => g.back)).not.toContain(option);
    }
  });

  it("enrolls grammar cards with grammar:<pointId>:recognition ids", async () => {
    await db.reviewCards.clear();
    expect(
      await enrollGrammar({ id: "dc2-ec1-l01-g01", topicZh: "您好！", explanationEn: "Polite greeting" }, "rev-1"),
    ).toBe(true);
    expect(
      await enrollGrammarBatch(
        [
          { id: "dc2-ec1-l01-g01", topicZh: "您好！", explanationEn: "Polite greeting" },
          { id: "dc2-ec1-l02-g01", topicZh: "你呢？", explanationEn: "What about you?" },
        ],
        "rev-1",
      ),
    ).toEqual(["grammar:dc2-ec1-l02-g01:recognition"]);
    const stored = await db.reviewCards.get("grammar:dc2-ec1-l01-g01:recognition");
    expect(stored?.kind).toBe("recognition");
    expect(stored?.front).toBe("您好！");
    expect(stored?.back).toBe("Polite greeting");
    expect(stored?.sourceItemId).toBe("dc2-ec1-l01-g01");
    await db.reviewCards.clear();
  });
});

describe("sentence cards", () => {
  it("enrols a studied sentence once with its printed pinyin and English behind", async () => {
    await db.reviewCards.clear();
    const source = { id: "hsk1-s1", hanzi: "你好吗？", pinyin: "Nǐ hǎo ma?", english: "How are you?" };
    expect(await enrollSentenceBatch([source], "rev-1")).toEqual(["sentence:hsk1-s1:recognition"]);
    expect(await enrollSentenceBatch([source], "rev-1")).toEqual([]);
    const stored = await db.reviewCards.get("sentence:hsk1-s1:recognition");
    expect([stored?.kind, stored?.front, stored?.back, stored?.sourceItemId]).toEqual([
      "recognition",
      "你好吗？",
      "Nǐ hǎo ma?\nHow are you?",
      "hsk1-s1",
    ]);
    await db.reviewCards.clear();
  });

  it("offers sentence meanings only among other sentences", () => {
    const sentenceCard = (id: string, english: string) =>
      card(id, `pinyin\n${english}`, 0, { id: `sentence:${id}:recognition` });
    const deck = [
      sentenceCard("s1", "How are you?"),
      sentenceCard("s2", "Thank you."),
      sentenceCard("s3", "See you later."),
      sentenceCard("s4", "I am a student."),
      card("w1", "nǐ\nyou"),
      card("w2", "hǎo\ngood"),
      card("w3", "xué\nstudy"),
    ];
    const choices = meaningChoices(deck[0], deck);
    expect(choices?.answer).toBe("How are you?");
    expect([...(choices?.options ?? [])].sort()).toEqual(["How are you?", "I am a student.", "See you later.", "Thank you."]);
  });
});

describe("exercise misses", () => {
  it("maps missed Hanzi answers onto the same lesson's own words only", async () => {
    const { exerciseMissWordIds } = await import("@/lib/review/auto-queue");
    const words = [
      { id: "l01-v1", hanzi: "你好", lessonNumber: 1 },
      { id: "l01-v2", hanzi: "谢谢", lessonNumber: 1 },
      { id: "l02-v1", hanzi: "你好", lessonNumber: 2 },
      { id: "g1", hanzi: "你好", lessonNumber: 1, kind: "grammar" as const },
    ];
    const lessonOf = (id: string) => (id.startsWith("l01-") ? 1 : null);
    expect(exerciseMissWordIds([{ exerciseId: "l01-pe01", texts: ["你好！"] }], words, lessonOf)).toEqual(["l01-v1"]);
    expect(exerciseMissWordIds([{ exerciseId: "l09-pe01", texts: ["你好"] }], words, lessonOf)).toEqual([]);
  });

  it("returns only the Hanzi answers of missed prompts", async () => {
    const { missedAnswerTexts } = await import("@/lib/exercises/misses");
    const item = (id: string, answers: string[]) => ({ id, answers, blanks: [], answerOrders: [], tokens: [] });
    const definition = {
      id: "l01-pe01",
      exerciseType: "fill_blank",
      options: [],
      items: [item("a", ["你好"]), item("b", ["谢谢"]), item("c", ["hello"])],
      columns: [],
      rows: [],
      scoring: null,
      scorable: true,
    };
    const result = (itemId: string, correct: boolean) => ({ itemId, correct, earned: correct ? 1 : 0, max: 1 });
    const score = { score: 33, earnedPoints: 1, maxPoints: 3, results: [result("a", false), result("b", true), result("c", false)] };
    expect(missedAnswerTexts(definition as never, score)).toEqual(["你好"]);
  });
});

describe("writingReserve", () => {
  const troubled = [
    { character: "你", sourceItemId: "dc2-ec1-l01-v001" },
    { character: "你", sourceItemId: "dc2-ec1-l01-v001" },
    { character: "好", sourceItemId: "dc2-ec1-l01-v002" },
    { character: "们" },
  ];
  it("holds one slot per distinct character with a source, up to the cap", () => {
    expect(writingReserve(troubled, new Set(), 20, 3)).toBe(2);
    expect(writingReserve(troubled, new Set(), 20, 1)).toBe(1);
  });
  it("skips characters already in review and never exceeds the allowance", () => {
    expect(writingReserve(troubled, new Set([writingCardId("你")]), 20, 3)).toBe(1);
    expect(writingReserve(troubled, new Set(), 1, 3)).toBe(1);
    expect(writingReserve(troubled, new Set(), 0, 3)).toBe(0);
  });
});
