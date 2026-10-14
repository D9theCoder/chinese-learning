import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import type { LessonCorpus } from "@/lib/corpus/lesson.generated";
import { records, text } from "@/lib/corpus/content";
import { getLessonTranslations } from "@/lib/learning/translations";
import { loadLessonTranslations } from "@/lib/learning/translations-loader";

describe("authored English learning coverage", () => {
  it("loads the exact same English aids per lesson for offline study", async () => {
    for (let number = 1; number <= 15; number++) {
      const id = `dc2-ec1-l${String(number).padStart(2, "0")}`;
      expect(await loadLessonTranslations(id)).toEqual(getLessonTranslations(id));
    }
    expect(await loadLessonTranslations("unavailable-lesson")).toEqual({});
    expect(await loadLessonTranslations("toString")).toEqual({});
  });
  it("covers every untranslated reading line and comprehension question in the actual course", async () => {
    for (let number = 1; number <= 15; number++) {
      const lesson: LessonCorpus = JSON.parse(
        await readFile(`books/dc2-ec1/lessons/l${String(number).padStart(2, "0")}.json`, "utf8"),
      );
      const translations = getLessonTranslations(lesson.id);
      for (const section of lesson.sections.filter((entry) => entry.type === "text")) {
        for (const line of records(section.content.lines)) {
          const chinese = text(line.hanzi);
          if (chinese && !text(line.translation) && !text(line.english)) {
            expect(translations[chinese], `${section.id}: ${chinese}`).toMatch(/[A-Za-z]/);
            expect(translations[chinese]).not.toBe(chinese);
          }
        }
        for (const question of records(section.content.comprehension_questions)) {
          const chinese = text(question.question_zh);
          if (chinese && !text(question.question_en)) {
            expect(translations[chinese], `${section.id}: ${chinese}`).toMatch(/[A-Za-z]/);
          }
        }
      }
      for (const section of lesson.sections.filter((entry) => entry.type === "grammar")) {
        for (const point of records(section.content.points)) {
          const chinese = text(point.explanation_zh);
          if (chinese && !text(point.explanation_en)) {
            expect(translations[chinese], `${section.id}: ${chinese}`).toMatch(/[A-Za-z]/);
          }
        }
      }
      for (const source of Object.keys(translations)) {
        expect(source).toMatch(/\p{Script=Han}/u);
        expect(translations[source]).not.toMatch(/TODO|translation unavailable|not yet translated/i);
      }
    }
  });

  it("does not turn a known corrupted source example into an apparent translation", () => {
    expect(getLessonTranslations("dc2-ec1-l04")["你 numerical 是中国人吗？"]).toBeUndefined();
  });
});
