import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createRepository } from "@/lib/corpus/repository";
import { lessonBookIds } from "@/lib/corpus/ids";
import { copybookLessons, lessonWords } from "@/lib/corpus/copybook";
import { lessonProps, textReceipts } from "@/lib/lessons/props";
import { splitWords } from "@/lib/lessons/split-words";
import { records, text } from "@/lib/corpus/content";

const allLessons = Promise.all(
  lessonBookIds.map(async (book) => {
    const repository = await createRepository(process.cwd(), undefined, book);
    return Promise.all(repository.book.lessons.map(async ({ lesson_number }) => (await repository.getLesson(lesson_number))!));
  }),
);

describe("copybook", () => {
  it("prints every taught character once, in the lesson that teaches it first", async () => {
    for (const lessons of await allLessons) {
      const page = copybookLessons(lessons);
      const printed = page.map(({ characters }) => characters).join("");
      expect(new Set(printed).size).toBe(Array.from(printed).length);
      const taught = new Set(lessons.flatMap(lessonWords).join("").match(/\p{Script=Han}/gu));
      expect(new Set(printed)).toEqual(taught);
    }
  });

  it("offers different short words to trace from every lesson", async () => {
    for (const lessons of await allLessons)
      for (const { id, openings } of copybookLessons(lessons)) {
        expect(openings.length, id).toBeGreaterThan(0);
        expect(new Set(openings.map(({ hanzi }) => hanzi)).size, id).toBe(openings.length);
        for (const { hanzi } of openings) expect(hanzi, id).toMatch(/^\p{Script=Han}{1,2}$/u);
      }
  });
});

describe("lesson props", () => {
  it("give every lesson an object whose words come from that lesson", async () => {
    const lessons = (await allLessons).flat();
    expect(Object.keys(lessonProps).sort()).toEqual(lessons.map(({ id }) => id).sort());
    for (const lesson of lessons) {
      const printed = JSON.stringify([lesson.title, lesson.sections]);
      for (const hanzi of lessonProps[lesson.id].hanzi) expect(printed.includes(hanzi), `${lesson.id} ${hanzi}`).toBe(true);
    }
  });

  it("add up, and stand under a line that exists", async () => {
    const lessons = (await allLessons).flat();
    for (const [sectionId, receipt] of Object.entries(textReceipts)) {
      const section = lessons.flatMap(({ sections }) => sections).find(({ id }) => id === sectionId);
      const lines = records(section?.content.lines);
      expect(lines.at(-1)?.id).toBe(receipt.after);
      const cents = receipt.items.reduce((sum, { price, count }) => sum + Math.round(price * 100) * count, 0);
      expect(cents).toBe(Math.round(receipt.total * 100));
      const spoken = lines.map((line) => text(line.hanzi)).join("");
      for (const { hanzi } of receipt.items) expect(spoken).toContain(hanzi);
    }
  });
});

describe("splitting a line at its words", () => {
  it("keeps the printed line exactly", async () => {
    const hanzi = fc.string({ unit: fc.constantFrom("我", "买", "香", "蕉", "斤", "，", "a", " "), maxLength: 12 });
    await fc.assert(
      fc.asyncProperty(hanzi, fc.array(hanzi, { maxLength: 6 }), async (line, words) => {
        const parts = splitWords(line, words);
        expect(parts.map((part) => part.text).join("")).toBe(line);
        for (const part of parts) if (part.word) expect(words).toContain(part.text);
      }),
    );
  });

  it("prefers the longest word", () => {
    expect(splitWords("买香蕉", ["香", "香蕉"]).map(({ text }) => text)).toEqual(["买", "香蕉"]);
  });
});
