import { describe, expect, it } from "vitest";
import { filterCharacterChoices, type CharacterChoice } from "@/lib/writing/character-options";

const choices: CharacterChoice[] = [{
  character: "学",
  sourceItemId: "dc2-ec1-l01-v001",
  sourceWord: "学生",
  printedPinyin: "xuésheng",
  revision: "a".repeat(64),
  sources: [
    { id: "dc2-ec1-l01-v001", hanzi: "学生", pinyin: "xuésheng", english: "student", lesson_number: 1 },
    { id: "dc2-ec1-l04-v003", hanzi: "学习", pinyin: "xuéxí", english: "study", lesson_number: 4 },
  ],
}, {
  character: "女",
  sourceItemId: "dc2-ec1-l02-v001",
  sourceWord: "女",
  printedPinyin: "nǚ",
  sources: [{ id: "dc2-ec1-l02-v001", hanzi: "女", pinyin: "nǚ", lesson_number: 2 }],
}];

describe("writing character search", () => {
  it.each(["学", "学习", "xuexi", "xuéxí", "xue xi", " STUDY "])("matches %s and carries the matching source word", (query) => {
    const match = filterCharacterChoices(choices, query, null)[0];
    expect(match.character).toBe("学");
    if (query !== "学") expect(match).toMatchObject({ sourceItemId: "dc2-ec1-l04-v003", sourceWord: "学习", printedPinyin: "xuéxí" });
    expect(match.revision).toBe(choices[0].revision);
  });
  it("retains all choices and their contextual source when the filter is off", () => {
    expect(filterCharacterChoices(choices, "", null)).toEqual(choices);
  });
  it("finds a character in every lesson where it occurs, not only its first lesson", () => {
    expect(filterCharacterChoices(choices, "", "dc2-ec1-l04")).toMatchObject([{ character: "学", sourceItemId: "dc2-ec1-l04-v003" }]);
    expect(filterCharacterChoices(choices, "student", "dc2-ec1-l04")).toEqual([]);
    expect(filterCharacterChoices(choices, "", "dc2-ec1-l15")).toEqual([]);
    // Lesson 4 of another book is a different lesson.
    expect(filterCharacterChoices(choices, "", "hsk2-course-l04")).toEqual([]);
    expect(choices[0].sourceItemId).toBe("dc2-ec1-l01-v001");
  });
  it("supports printed umlauts and v without equating ü with u", () => {
    expect(filterCharacterChoices(choices, "nv", null)[0].character).toBe("女");
    expect(filterCharacterChoices(choices, "nü", null)[0].character).toBe("女");
    expect(filterCharacterChoices(choices, "nu", null)).toEqual([]);
  });
  it("keeps a contextual writing-section character searchable without inventing vocabulary metadata", () => {
    const contextual: CharacterChoice = { character: "𠮷", sourceItemId: "dc2-ec1-l04-s14", sources: [] };
    expect(filterCharacterChoices([contextual], "𠮷", null)).toEqual([contextual]);
    expect(filterCharacterChoices([contextual], "𠮷", "dc2-ec1-l04")).toEqual([]);
  });
});
