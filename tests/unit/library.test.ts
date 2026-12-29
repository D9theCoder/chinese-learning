import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import manifest from "@/manifest.json";
import { readRange, recordingUri, withMountedRecordings } from "@/lib/corpus/audio.server";
import { records } from "@/lib/corpus/content";
import { bookIdOf, isCanonicalId, lessonBookIds, lessonIdOf, lessonPath, lessonRank, lessonSourceHref, parseLessonSlug } from "@/lib/corpus/ids";
import type { CorpusLibrary } from "@/lib/corpus/library";
import { getLibrary } from "@/lib/corpus/repository.server";
import { parseSearchParams } from "@/lib/corpus/search-params";
import { withSuggestedAnswers } from "@/lib/exercises/answer-key";
import { scoreExercise } from "@/lib/exercises/scoring";
import { displayExercise, readExercise } from "@/lib/exercises/types";
import { hskLevelOf, lessonLabel } from "@/lib/lessons/books";
import { isStudyPath } from "@/lib/navigation/study-destination";

let library: CorpusLibrary;
beforeAll(async () => { library = await getLibrary(); });

describe("book-aware lesson IDs", () => {
  it("lists exactly the manifest's books, in order, each under an HSK level", () => {
    expect([...lessonBookIds]).toEqual(manifest.books.map((book) => book.id));
    expect(lessonBookIds.map(hskLevelOf)).toEqual([1, 2, 3]);
  });
  it("keeps the first book's addresses and gives the others their lesson ID", () => {
    expect(lessonPath("dc2-ec1-l07-v001")).toBe("/lessons/7");
    expect(lessonPath("hsk2-course-l07-s02")).toBe("/lessons/hsk2-course-l07");
    expect(lessonSourceHref("hsk3-course-l18-v001")).toBe("/lessons/hsk3-course-l18?view=source#source-hsk3-course-l18-v001");
    expect(parseLessonSlug("7")).toBe("dc2-ec1-l07");
    expect(parseLessonSlug("hsk2-course-l07")).toBe("hsk2-course-l07");
    for (const slug of ["dc2-ec1-l07", "hsk2-course-l07-s01", "hsk9-course-l01", "07", "100", "", null]) expect(parseLessonSlug(slug), String(slug)).toBeNull();
  });
  it("accepts known books only", () => {
    expect(isCanonicalId("hsk2-course-l01-ex10-i01")).toBe(true);
    expect(isCanonicalId("other-book-l01-v001")).toBe(false);
    expect(lessonIdOf("hsk2-course-app-pos")).toBeNull();
    expect(bookIdOf("hsk2-course-app-pos")).toBe("hsk2-course");
    expect(lessonRank("dc2-ec1-l15")).toBeLessThan(lessonRank("hsk2-course-l01"));
    expect(lessonLabel((text, params) => text.replace(/\{(\w+)\}/gu, (_, key) => String(params?.[key])), "hsk2-course-l07-v001")).toBe("HSK 2 · Lesson 7");
  });
  it("restores a saved place in any book", () => {
    for (const path of ["/lessons/15", "/lessons/hsk2-course-l15?view=source", "/lessons/hsk3-course-l18"]) expect(isStudyPath(path), path).toBe(true);
    for (const path of ["/lessons/16", "/lessons/dc2-ec1-l01", "/lessons/other-l01"]) expect(isStudyPath(path), path).toBe(false);
  });
});

describe("the library of mounted textbooks", () => {
  it("lists every lesson of every book in order", async () => {
    const lessons = await library.listLessons();
    expect(lessons).toHaveLength(48);
    expect(lessons.map((lesson) => lessonRank(lesson.id))).toEqual(lessons.map((lesson) => lessonRank(lesson.id)).sort((a, b) => a - b));
  });
  it("resolves records and appendices in the book their ID names", async () => {
    const [first, second] = await Promise.all([library.getLesson("dc2-ec1-l01"), library.getLesson("hsk2-course-l01")]);
    expect([first?.book_id, second?.book_id]).toEqual(["dc2-ec1", "hsk2-course"]);
    expect((await library.getItem("hsk3-course-l01-v001"))?.id).toBe("hsk3-course-l01-v001");
    expect((await library.getAppendix("hsk3-course-app-pos"))?.book_id).toBe("hsk3-course");
    expect(await library.getLesson("hsk2-course-l16")).toBeNull();
    expect(await library.repositoryOf("hsk2-course-l01")!.getItem("dc2-ec1-l01-v001")).toBeNull();
  });
  it("searches all books fairly and one lesson exactly", async () => {
    const all = await library.search({ scope: "sentences", query: "我", limit: 30 });
    expect(new Set(all.map((entry) => bookIdOf(entry.id))).size).toBe(3);
    expect(all.map((entry) => lessonRank(entry.id))).toEqual(all.map((entry) => lessonRank(entry.id)).sort((a, b) => a - b));
    const { lessonId } = parseSearchParams(new URLSearchParams({ lesson: "hsk2-course-l01" }));
    const lesson = await library.search({ scope: "vocabulary", query: "", lessonId, limit: 50 });
    expect(lesson.length).toBeGreaterThan(5);
    expect(new Set(lesson.map((entry) => lessonIdOf(entry.id)))).toEqual(new Set(["hsk2-course-l01"]));
    expect(await library.search({ scope: "vocabulary", query: "", lessonId: "hsk2-course-l99" })).toEqual([]);
    expect(() => parseSearchParams(new URLSearchParams({ lesson: "hsk2-course" }))).toThrow("Invalid lesson filter.");
  });
  it("lists each practice character once, with stroke data, across the books", async () => {
    const characters = await library.listCharacters();
    expect(new Set(characters.map((entry) => entry.character)).size).toBe(characters.length);
    const shared = characters.find((entry) => entry.character === "有")!;
    expect(new Set(shared.sources.map((source) => bookIdOf(source.id))).size).toBeGreaterThan(1);
    expect(characters.filter((entry) => !existsSync(`public/hanzi-data/${entry.character}.json`)).map((entry) => entry.character)).toEqual([]);
  });
});

describe("textbook recordings", () => {
  it("names a recording only from the corpus and only inside the audio folder", async () => {
    const lesson = (await library.getLesson("hsk2-course-l01"))!;
    const recorded = lesson.sections.filter((section) => recordingUri(section));
    expect(recorded.length).toBe(12);
    expect(recorded.filter((section) => section.type === "exercise").length).toBe(4);
    expect(recordingUri({ content: { audio: { available: true, asset_uri: "assets/audio/../../.env" } } })).toBeNull();
    expect(recordingUri({ content: { audio: { available: false, asset_uri: "assets/audio/hsk2-course/lesson-01/1-1.mp3" } } })).toBeNull();
    // A machine without the private files falls back to the device voice.
    const bare = await withMountedRecordings("/nonexistent", lesson);
    expect(bare.sections.some((section) => recordingUri(section))).toBe(false);
    expect(lesson.sections.some((section) => recordingUri(section))).toBe(true);
  });
  it("reads byte ranges the way media players send them", () => {
    expect(readRange(null, 100)).toBeNull();
    expect(readRange("bytes=0-", 100)).toEqual({ start: 0, end: 99 });
    expect(readRange("bytes=0-1", 100)).toEqual({ start: 0, end: 1 });
    expect(readRange("bytes=90-500", 100)).toEqual({ start: 90, end: 99 });
    expect(readRange("bytes=-10", 100)).toEqual({ start: 90, end: 99 });
    expect(readRange("bytes=100-", 100)).toBe("invalid");
  });
});

describe("suggested answers", () => {
  it.each(["hsk2-course", "hsk3-course"])("make every word bank of %s checkable without changing the source", async (bookId) => {
    const repository = library.repositoryOf(`${bookId}-l01`)!;
    const key = await repository.getAnswerKey();
    let checked = 0;
    for (const { lesson_number: number } of repository.book.lessons) {
      const source = (await repository.getLesson(number))!;
      const lesson = withSuggestedAnswers(source, key);
      for (const exercise of lesson.sections.flatMap((section) => records(section.content.exercises)).filter((entry) => entry.answer_provenance === "derived")) {
        const definition = readExercise(exercise);
        expect(definition.scorable, definition.id).toBe(true);
        // Each bank word fills exactly one blank.
        expect(definition.items.flatMap((item) => item.answers).sort()).toEqual([...definition.options].sort());
        const responses = Object.fromEntries(definition.items.map((item) => [item.id, item.answers[0]]));
        expect(scoreExercise(definition, responses)?.score).toBe(100);
        expect(JSON.stringify(displayExercise(exercise, definition))).not.toContain("answers");
        checked += definition.items.length;
      }
      expect(JSON.stringify(source)).not.toContain('"derived"');
    }
    expect(checked).toBe(JSON.parse(readFileSync(`books/${bookId}/answer-key-ai-draft.json`, "utf8")).total_items);
  });
  it("leave a book without a suggested key alone", async () => {
    const repository = library.repositoryOf("dc2-ec1-l01")!;
    const lesson = (await repository.getLesson(4))!;
    expect(withSuggestedAnswers(lesson, await repository.getAnswerKey())).toBe(lesson);
  });
});
