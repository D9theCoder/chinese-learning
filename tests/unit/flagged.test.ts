import { beforeAll, describe, expect, it } from "vitest";
import { createRepository } from "@/lib/corpus/repository";
import { resolveFlags } from "@/lib/progress/flagged.server";

let repository: Awaited<ReturnType<typeof createRepository>>;
beforeAll(async () => { repository = await createRepository(process.cwd()); });
describe("complete saved-flag resolution", () => {
  it("resolves all five content groups independently of collection pagination", async () => {
    const [words, grammar, sentences] = await Promise.all([repository.index("vocabulary"), repository.index("grammar"), repository.index("sentences")]);
    const section = (await repository.getLesson(1))!.sections[0];
    const ids = [words.find((entry) => entry.lesson_number === 15)!.id, grammar.at(-1)!.id, sentences.at(-1)!.id, section.id, "character:你"];
    const entries = await resolveFlags(repository, ids);
    expect(entries.map((entry) => entry.id)).toEqual(ids);
    expect(entries.map((entry) => entry.kind)).toEqual(["words", "grammar", "sentences", "sections", "characters"]);
    expect(entries.every((entry) => entry.href)).toBe(true);
    expect(entries[0].lessonNumber).toBe(15);
    expect(entries[4].href).toContain("return=%2Fexpress%2Fflagged");
  });
  it("retains missing canonical references as unavailable entries", async () => {
    expect(await resolveFlags(repository, ["dc2-ec1-l01-v999"])).toEqual([{ id: "dc2-ec1-l01-v999", title: "dc2-ec1-l01-v999", kind: "unavailable" }]);
  });
});
