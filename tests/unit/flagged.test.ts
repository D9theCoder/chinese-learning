import { beforeAll, describe, expect, it } from "vitest";
import { createRepository } from "@/lib/corpus/repository";
import { createLibrary, type CorpusLibrary } from "@/lib/corpus/library";
import { resolveFlags } from "@/lib/progress/flagged.server";

let repository: Awaited<ReturnType<typeof createRepository>>;
let library: CorpusLibrary;
beforeAll(async () => {
  repository = await createRepository(process.cwd());
  library = createLibrary([repository, await createRepository(process.cwd(), undefined, "hsk2-course")]);
});
describe("complete saved-flag resolution", () => {
  it("resolves all five content groups independently of collection pagination", async () => {
    const [words, grammar, sentences] = await Promise.all([repository.index("vocabulary"), repository.index("grammar"), repository.index("sentences")]);
    const section = (await repository.getLesson(1))!.sections[0];
    const ids = [words.find((entry) => entry.lesson_number === 15)!.id, grammar.at(-1)!.id, sentences.at(-1)!.id, section.id, "character:你"];
    const entries = await resolveFlags(library, ids);
    expect(entries.map((entry) => entry.id)).toEqual(ids);
    expect(entries.map((entry) => entry.kind)).toEqual(["words", "grammar", "sentences", "sections", "characters"]);
    expect(entries.every((entry) => entry.href)).toBe(true);
    expect(entries[0].lessonId).toBe("dc2-ec1-l15");
    expect(entries[4].href).toContain("return=%2Fexpress%2Fflagged");
  });
  it("resolves the same lesson number in the book the flag names", async () => {
    const [first, second] = await resolveFlags(library, ["dc2-ec1-l01-v001", "hsk2-course-l01-v001"]);
    expect(first).toMatchObject({ kind: "words", lessonId: "dc2-ec1-l01", href: "/lessons/1?view=source#source-dc2-ec1-l01-v001" });
    expect(second).toMatchObject({ kind: "words", lessonId: "hsk2-course-l01", href: "/lessons/hsk2-course-l01?view=source#source-hsk2-course-l01-v001" });
    expect(second.title).not.toBe(first.title);
  });
  it("retains missing canonical references as unavailable entries", async () => {
    expect(await resolveFlags(library, ["dc2-ec1-l01-v999"])).toEqual([{ id: "dc2-ec1-l01-v999", title: "dc2-ec1-l01-v999", kind: "unavailable" }]);
  });
});
