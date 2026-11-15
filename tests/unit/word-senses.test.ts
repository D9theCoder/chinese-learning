import { describe, expect, it } from "vitest";
import { mergeWordSenses } from "@/lib/corpus/word-senses";

const noun = {
  id: "l05-v013",
  hanzi: "工作",
  pinyin: "gōngzuò",
  part_of_speech: ["n."],
  definitions: { en: "job, work, task" },
  source_occurrences: [{ id: "l05-v013", lesson_number: 5, section_id: "l05-s05" }],
};
const verb = {
  id: "l11-v006",
  hanzi: "工作",
  pinyin: "gōngzuò",
  part_of_speech: ["v."],
  definitions: { en: "work" },
  source_occurrences: [{ id: "l11-v006", lesson_number: 11, section_id: "l11-s01" }],
};

describe("mergeWordSenses", () => {
  it("shows one row for a word the source lists with two senses", () => {
    const [word, ...rest] = mergeWordSenses([noun, verb]);
    expect(rest).toHaveLength(0);
    expect(word.id).toBe("l05-v013");
    expect(word.definitions).toEqual({ en: "n. job, work, task; v. work" });
    expect(word.part_of_speech).toEqual(["n.", "v."]);
    expect(word.source_occurrences.map((occurrence) => occurrence.lesson_number)).toEqual([5, 11]);
  });

  it("keeps words with different pinyin apart and leaves single entries untouched", () => {
    const other = { ...verb, id: "x", pinyin: "gōngzuó" };
    const merged = mergeWordSenses([noun, other]);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toBe(noun);
  });

  it("does not mutate the source records", () => {
    mergeWordSenses([noun, verb]);
    expect(noun.definitions).toEqual({ en: "job, work, task" });
    expect(noun.source_occurrences).toHaveLength(1);
  });
});
