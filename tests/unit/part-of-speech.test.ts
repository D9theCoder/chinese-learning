import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import id from "@/lib/i18n/messages.id.json";
import { partOfSpeechName, partOfSpeechNames } from "@/lib/corpus/part-of-speech";
import { pickExamples } from "@/components/source/VocabularyExamples";

function corpusValues(dir: string, found = new Set<string>()) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) corpusValues(path, found);
    else if (name.endsWith(".json")) {
      for (const match of readFileSync(path, "utf8").matchAll(/"part_of_speech":\s*(\[[^\]]*\]|"[^"]*")/gu)) {
        const value: unknown = JSON.parse(match[1]);
        for (const item of Array.isArray(value) ? value : [value]) if (typeof item === "string") found.add(item);
      }
    }
  }
  return found;
}

describe("part of speech", () => {
  it("names every abbreviation printed in the corpus, in both languages", () => {
    const catalog = id as Record<string, string>;
    for (const value of corpusValues("books")) {
      expect(Object.hasOwn(partOfSpeechNames, value), value).toBe(true);
      expect(catalog[partOfSpeechNames[value]], value).toBeTruthy();
    }
  });

  it("shows an unmapped value as printed and translates mapped ones", () => {
    expect(partOfSpeechName("v.")).toBe("verb");
    expect(partOfSpeechName("m.", (text) => `[${text}]`)).toBe("[measure word]");
    expect(partOfSpeechName("xyz.")).toBe("xyz.");
  });
});

describe("vocabulary examples", () => {
  const sentence = (id: string, hanzi: string, lesson: number) => ({ id, hanzi, lesson_id: `dc2-ec1-l0${lesson}` });
  it("prefers the word's lesson, then shorter sentences, and drops repeats and the bare word", () => {
    const picked = pickExamples(
      [
        sentence("a", "请问，香蕉多少钱一斤？", 6),
        sentence("b", "请问，你要什么？", 6),
        sentence("c", "你好！请问，你叫什么名字？", 3),
        sentence("d", "请问", 3),
        sentence("e", "请问，你要什么？", 7),
      ],
      "请问",
      "dc2-ec1-l03",
    );
    expect(picked.map((entry) => entry.id)).toEqual(["c", "b"]);
  });
});
