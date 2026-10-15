import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { mkdtemp, cp, rm, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  createRepository,
  type VocabularySearchEntry,
} from "@/lib/corpus/repository";
import {
  validateLesson,
  validateAppendix,
} from "@/lib/corpus/validation.generated";
import { InvalidCorpusError } from "@/lib/corpus/schema-validation";
import { characters } from "@/lib/corpus/content";
import { parseSearchParams } from "@/lib/corpus/search-params";

let repository: Awaited<ReturnType<typeof createRepository>>;
let fixture: string;
beforeAll(async () => {
  repository = await createRepository(process.cwd());
  fixture = await mkdtemp(join(tmpdir(), "chinese-repository-test-"));
  for (const path of ["manifest.json", "schemas", "books", "generated"])
    await cp(path, join(fixture, path), { recursive: true });
});
afterAll(async () => {
  await rm(fixture, { recursive: true, force: true });
});

describe("canonical corpus integration", () => {
  it("discovers 15 populated lessons and the explicitly partial appendix", async () => {
    const catalog = await repository.listLessons();
    expect(catalog.map((lesson) => lesson.lesson_number)).toEqual(
      Array.from({ length: 15 }, (_, index) => index + 1),
    );
    expect(
      catalog.every(
        (lesson) =>
          lesson.sectionCount > 0 && lesson.extraction.status === "completed",
      ),
    ).toBe(true);
    expect(await repository.getLesson(16)).toBeNull();
    const appendix = await repository.getAppendix("dc2-ec1-app-lp01");
    expect(appendix?.completeness).toBe("partial");
    expect(appendix?.verification.issues?.length).toBeGreaterThan(0);
    expect(validateAppendix(appendix)).toBe(true);
  });
  it("preserves every source section in order and exact lesson bytes after parsing", async () => {
    for (const number of [1, 4, 5, 15]) {
      const source = JSON.parse(
        await readFile(
          `books/dc2-ec1/lessons/l${String(number).padStart(2, "0")}.json`,
          "utf8",
        ),
      );
      expect(await repository.getLesson(number)).toEqual(source);
      expect(validateLesson(source)).toBe(true);
    }
    const lesson = await repository.getLesson(4);
    expect(
      lesson?.sections.filter((section) => section.type === "vocabulary"),
    ).toHaveLength(4);
    expect(
      lesson?.sections.filter((section) => section.type === "text"),
    ).toHaveLength(3);
  });
  it("finds nested phonetics and complete exercises through canonical IDs", async () => {
    const phonetics = await repository.getExercise("dc2-ec1-l04-pe01");
    expect(phonetics?.exercise.groups).toBeDefined();
    const exercise = await repository.getExercise("dc2-ec1-l04-ex02");
    expect(exercise?.exercise.items).toHaveLength(8);
    expect(await repository.getExercise("dc2-ec1-l04-v003")).toBeNull();
    expect(await repository.getSection("../manifest.json")).toBeNull();
  });
  it("returns exact vocabulary lookup and bounded, canonical search matches", async () => {
    expect((await repository.lookupVocabulary("学习", 4))[0]).toMatchObject({
      id: "dc2-ec1-l04-v003",
      pinyin: "xuéxí",
    });
    expect(
      (await repository.search("vocabulary", "xuexi")).some(
        (entry) => entry.id === "dc2-ec1-l04-v003",
      ),
    ).toBe(true);
    expect(
      (await repository.search("vocabulary", "lvshi")).some(
        (entry) => entry.hanzi === "律师",
      ),
    ).toBe(true);
    expect(
      (
        await repository.search(
          "vocabulary",
          "xuexi",
          undefined,
          30,
          "pinyin",
        )
      ).some((entry) => entry.id === "dc2-ec1-l04-v003"),
    ).toBe(true);
    expect(
      await repository.search("vocabulary", "xuexi", undefined, 30, "hanzi"),
    ).toHaveLength(0);
    expect(
      await repository.search("vocabulary", "xuexi", undefined, 30, "english"),
    ).toHaveLength(0);
    expect(
      (
        await repository.search(
          "vocabulary",
          "study",
          undefined,
          30,
          "english",
        )
      ).some((entry) => entry.id === "dc2-ec1-l04-v003"),
    ).toBe(true);
    expect(
      (
        await repository.search(
          "sentences",
          "Class begins",
          undefined,
          30,
          "english",
        )
      ).some((entry) => entry.id === "dc2-ec1-l01-exp01"),
    ).toBe(true);
    expect(
      (
        await repository.search(
          "grammar",
          "nin hao",
          undefined,
          30,
          "pinyin",
        )
      ).some((entry) => entry.id === "dc2-ec1-l01-g01"),
    ).toBe(true);
    expect(
      await repository.search("grammar", "nin hao", undefined, 30, "english"),
    ).toHaveLength(0);
    expect(await repository.lookupVocabulary("学", 4)).toHaveLength(0);
    const grammar = await repository.searchGrammar("S+V+O");
    expect(grammar.some((entry) => entry.id === "dc2-ec1-l04-g01")).toBe(true);
    const sentences = await repository.searchSentences("法国留学生");
    expect(sentences.length).toBeGreaterThan(0);
    expect(
      await repository.search("vocabulary", "", undefined, 2),
    ).toHaveLength(2);
    for (const entry of [...grammar, ...sentences])
      expect(await repository.getItem(entry.id)).not.toBeNull();
  });
  it("groups equivalent vocabulary hits only in search and before applying its limit", async () => {
    const results = await repository.search(
      "vocabulary",
      "你们",
      undefined,
      1,
      "hanzi",
    );
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      id: "dc2-ec1-l01-v013",
      hanzi: "你们",
      source_occurrences: [
        {
          id: "dc2-ec1-l01-v013",
          lesson_number: 1,
          section_id: "dc2-ec1-l01-s10",
        },
        {
          id: "dc2-ec1-l05-v016",
          lesson_number: 5,
          section_id: "dc2-ec1-l05-s07",
        },
      ],
    });

    // Search metadata does not alter canonical records or exact lookup results.
    const canonical = await repository.getItem("dc2-ec1-l01-v013");
    expect(canonical).not.toHaveProperty("source_occurrences");
    expect(
      (await repository.lookupVocabulary("你们")).map((entry) => entry.id),
    ).toEqual(["dc2-ec1-l01-v013", "dc2-ec1-l05-v016"]);
  });
  it("keeps same-hanzi entries with different definitions as separate search results", async () => {
    const results = await repository.search(
      "vocabulary",
      "会",
      15,
      30,
      "hanzi",
    );
    const senses = (results as VocabularySearchEntry[]).filter(
      (entry) => entry.hanzi === "会",
    );
    expect(senses).toHaveLength(2);
    expect(senses.map((entry) => entry.id)).toEqual([
      "dc2-ec1-l15-v005",
      "dc2-ec1-l15-v020",
    ]);
    expect(senses.map((entry) => entry.source_occurrences)).toEqual([
      [
        {
          id: "dc2-ec1-l15-v005",
          lesson_number: 15,
          section_id: "dc2-ec1-l15-s01",
          lesson_title: "大学生可以打工吗",
        },
      ],
      [
        {
          id: "dc2-ec1-l15-v020",
          lesson_number: 15,
          section_id: "dc2-ec1-l15-s05",
          lesson_title: "大学生可以打工吗",
        },
      ],
    ]);
  });
  it("merges every index for the all search scope", async () => {
    const merged = await repository.search("all", "你", undefined, 30);
    const kinds = merged.map((entry) => String(entry.index_type));
    for (const kind of ["vocabulary", "grammar", "sentences"])
      expect(kinds).toContain(kind);
    expect(
      kinds.every((kind) =>
        ["vocabulary", "grammar", "sentences"].includes(kind),
      ),
    ).toBe(true);
    expect(merged.length).toBeLessThanOrEqual(30);
    expect(
      merged.every(
        (entry, index) =>
          index === 0 ||
          merged[index - 1].lesson_number <= entry.lesson_number,
      ),
    ).toBe(true);
    expect(
      await repository.search("all", "你", undefined, 3),
    ).toHaveLength(3);
    expect(
      await repository.search("all", "xuexi", undefined, 30, "hanzi"),
    ).toHaveLength(0);
    // Only the merged scope tags entries with their index.
    expect(
      (await repository.search("vocabulary", "xuexi"))[0].index_type,
    ).toBeUndefined();
    for (const entry of merged)
      expect(await repository.getItem(entry.id)).not.toBeNull();
  });
  it("lists every vocabulary practice character with its first source", async () => {
    const list = await repository.listCharacters();
    const entries = (await repository.index("vocabulary")).sort(
      (a, b) => a.lesson_number - b.lesson_number || a.id.localeCompare(b.id),
    );
    const expected: string[] = [];
    const seen = new Set<string>();
    for (const entry of entries)
      for (const character of characters(String(entry.hanzi ?? "")))
        if (!seen.has(character)) {
          seen.add(character);
          expected.push(character);
        }
    expect(list.map((item) => item.character)).toEqual(expected);
    // Paged search results once capped this list at the first three lessons.
    expect(list.length).toBeGreaterThan(400);
    for (const item of list) {
      expect(item.hanzi).toContain(item.character);
      expect(item.id).toMatch(/^dc2-ec1-l\d+-v\d+$/);
    }
    expect(await repository.getItem(list[0].id)).not.toBeNull();
    expect(
      await repository.getItem(list[list.length - 1].id),
    ).not.toBeNull();
  });
  it("retains every vocabulary source for English search and lesson filtering", async () => {
    const list = await repository.listCharacters();
    const entries = await repository.index("vocabulary");
    for (const item of list) {
      const sources = entries.filter((entry) => characters(String(entry.hanzi ?? "")).includes(item.character));
      expect(new Set(item.sources.map((source) => source.id))).toEqual(new Set(sources.map((source) => source.id)));
      for (const source of item.sources) {
        const entry = sources.find((entry) => entry.id === source.id)!;
        expect(source.hanzi).toBe(entry.hanzi);
        expect(source.pinyin).toBe(entry.pinyin ?? undefined);
        expect(source.lesson_number).toBe(entry.lesson_number);
        expect(source.english).toBe((entry.definitions as { en?: string } | undefined)?.en ?? undefined);
      }
    }
  });
  it("produces deterministic payload revisions and honest extraction status", async () => {
    const lesson = await repository.getLesson(4);
    const first = await repository.envelope(lesson, {
      extraction_status: lesson?.extraction.status,
    });
    const second = await repository.envelope(lesson, {
      extraction_status: lesson?.extraction.status,
    });
    expect(first.corpus_revision).toMatch(/^[a-f0-9]{64}$/);
    expect(first).toEqual(second);
    expect(first.coverage.extraction_status).toBe("completed");
  });
  it("rejects invalid source data rather than filling gaps", async () => {
    const path = join(fixture, "books/dc2-ec1/lessons/l01.json");
    const source = JSON.parse(await readFile(path, "utf8"));
    await writeFile(
      path,
      JSON.stringify({ ...source, extraction: { status: "guessed" } }),
    );
    const corrupted = await createRepository(fixture);
    await expect(corrupted.getLesson(1)).rejects.toBeInstanceOf(
      InvalidCorpusError,
    );
    expect(
      validateLesson({ ...source, extraction: { status: "guessed" } }),
    ).toBe(false);
  });
  it("blocks paths outside the mounted corpus", async () => {
    const path = join(fixture, "manifest.json");
    const source = JSON.parse(await readFile(path, "utf8"));
    const outside = `${fixture}-outside.json`;
    source.books[0].path = `../${outside.split("/").pop()}`;
    await writeFile(outside, "{}");
    await writeFile(path, JSON.stringify(source));
    try {
      await expect(createRepository(fixture)).rejects.toThrow(
        "outside its root",
      );
    } finally {
      await rm(outside);
    }
  });
});

describe("bounded input and Unicode", () => {
  it("splits multi-character words without punctuation or surrogate damage", () => {
    expect(characters("汉语，汉abc𠮷")).toEqual(["汉", "语", "𠮷"]);
  });
  it.each([
    "q=" + "a".repeat(101),
    "limit=100",
    "limit=0",
    "kind=unknown",
    "language=unknown",
    "lesson=../../4",
  ])("rejects malformed search %s", (query) => {
    expect(() => parseSearchParams(new URLSearchParams(query))).toThrow();
  });
  it("defaults the search language to all and accepts each language filter", () => {
    expect(parseSearchParams(new URLSearchParams()).language).toBe("all");
    for (const language of ["hanzi", "pinyin", "english", "all"])
      expect(
        parseSearchParams(new URLSearchParams(`language=${language}`)).language,
      ).toBe(language);
  });
  it("defaults the search scope to vocabulary and accepts the merged scope", () => {
    expect(parseSearchParams(new URLSearchParams()).kind).toBe("vocabulary");
    for (const kind of ["vocabulary", "grammar", "sentences", "all"])
      expect(parseSearchParams(new URLSearchParams(`kind=${kind}`)).kind).toBe(
        kind,
      );
  });
});
