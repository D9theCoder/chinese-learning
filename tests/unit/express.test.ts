import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
vi.mock("server-only", () => ({}));
import { loadCatalog } from "@/lib/express/catalog.server";
import { createExpressService, parseBrowse } from "@/lib/express/projection.server";
import { createRepository } from "@/lib/corpus/repository";
import { findRecord } from "@/lib/corpus/content";
import { computeCorpusRevision } from "@/lib/corpus/version.server";

let service: Awaited<ReturnType<typeof createExpressService>>;
let fixture: string;
beforeAll(async () => {
  const catalog = await loadCatalog(process.cwd(), process.cwd(), "generated/express-catalog.json");
  service = await createExpressService({ catalog, curation: async () => ({}), repository: (bookId) => createRepository(process.cwd(), catalog.corpus_revision, bookId) });
  fixture = await mkdtemp(join(tmpdir(), "express-source-"));
  for (const path of ["manifest.json", "schemas", "books", "generated"])
    await cp(path, join(fixture, path), { recursive: true });
});
afterAll(async () => { await rm(fixture, { recursive: true, force: true }); });
const browse = (params: string) => parseBrowse(new URLSearchParams(params));

describe("Express canonical browsing", () => {
  it("retries a failed lesson projection on the same service", async () => {
    const catalog = await loadCatalog(process.cwd(), process.cwd(), "generated/express-catalog.json");
    const repository = vi.fn(() => createRepository(process.cwd(), catalog.corpus_revision));
    repository.mockRejectedValueOnce(new Error("book temporarily unavailable"));
    const retrying = await createExpressService({ catalog, curation: async () => ({}), repository });
    const options = browse("book=dc2-ec1&lesson=1");
    await expect(retrying.words(options)).rejects.toThrow("temporarily unavailable");
    expect((await retrying.words(options)).entries.length).toBeGreaterThan(0);
  });

  it("searches printed grammar pinyin and English titles in their language filters", async () => {
    const pinyin = await service.grammar(browse("book=dc2-ec1&category=word&q=nin+hao&language=pinyin"));
    expect(pinyin.entries.map((entry) => entry.record.id)).toContain("dc2-ec1-l01-g01");
    const english = await service.grammar(browse("book=dc2-ec1&category=sentence&q=S%2BV%2BO&language=english"));
    expect(english.entries.map((entry) => entry.record.id)).toContain("dc2-ec1-l04-g01");
  });

  it("discovers chapters, preserves every source word/group in order, and classifies all grammar", async () => {
    const overview = await service.overview();
    expect(overview.coverage).toEqual({ words: 501, grammar: 54, unclassified: 0 });
    expect(overview.categories.map((category) => category.count)).toEqual([22, 17, 15]);
    const repository = await createRepository(process.cwd());
    let total = 0;
    for (const chapter of overview.books[0].chapters) {
      const page = await service.words(browse(`book=dc2-ec1&lesson=${chapter.lessonNumber}&limit=100`));
      const lesson = (await repository.getLesson(chapter.lessonNumber))!;
      const expected = lesson.sections.filter((section) => section.type === "vocabulary").flatMap((section) => section.content.entries as object[]);
      expect(page.entries.map((entry) => entry.record)).toEqual(expected);
      expect(page.available).toBe(chapter.wordCount);
      total += page.entries.length;
    }
    expect(total).toBe(501);
  });
  it("resolves 40 distinct essentials, pinyin, exact aids and required context without changing source nulls", async () => {
    const page = await service.topicEntries("hsk-1-curated", "essentials", browse("limit=100"));
    expect(page.entries).toHaveLength(40);
    expect(new Set(page.entries.map((entry) => String(entry.record.hanzi).normalize("NFKC").replace(/[\p{P}\p{Z}]/gu, ""))).size).toBe(40);
    const repository = await createRepository(process.cwd());
    for (const entry of page.entries) {
      expect(String(entry.record.pinyin)).toMatch(/\S/);
      expect(entry.english.text).toMatch(/\S/);
      expect(entry.english.provenance).toBe("learning_aid");
      expect(entry.record.translation ?? null).toBeNull();
      expect(entry.record).toEqual(findRecord(await repository.getLesson(entry.locator.lessonNumber), entry.locator.itemId));
      for (const context of entry.context ?? []) expect(context.record.id).toBe(context.locator.itemId);
    }
  });
  it("preserves nested grammar structures and source English precedence", async () => {
    const point = await service.grammarDetail("dc2-ec1", "sentence", "dc2-ec1-l04-g01");
    expect(point.english.provenance).toBe("source");
    expect(point.english.text).toBe(point.record.explanation_en);
    expect(point.record.examples).toHaveLength(3);
    expect((point.record.examples as { pinyin: null }[])[0].pinyin).toBeNull();
    await expect(service.grammarDetail("dc2-ec1", "word", "dc2-ec1-l04-g01")).rejects.toMatchObject({ status: 404 });
  });
  it("bounds requests and binds pagination to scope and revision", async () => {
    for (const params of ["limit=101", "limit=0", "lesson=../1", "language=bad", `q=${"a".repeat(101)}`])
      expect(() => browse(params)).toThrow();
    const first = await service.words(browse("book=dc2-ec1&lesson=4&limit=3"));
    expect(first.next_cursor).toBeTruthy();
    const second = await service.words(browse(`book=dc2-ec1&lesson=4&limit=3&after=${first.next_cursor}`));
    expect(second.entries[0].record.id).not.toBe(first.entries[0].record.id);
    await expect(service.words(browse(`book=dc2-ec1&lesson=5&after=${first.next_cursor}`))).rejects.toMatchObject({ status: 409 });
    await expect(service.words(browse("book=missing&lesson=4"))).rejects.toMatchObject({ status: 404 });
    expect(service.courseTopics("hsk-2-curated").topics).toEqual([]);
    await expect(service.topicEntries("hsk-2-curated", "essentials", browse(""))).rejects.toMatchObject({ status: 404 });
  });
  it("generates deterministically, rejects stale catalogs, and discovers a future chapter/book with over 50 words", async () => {
    function generate(output: string) {
      const result = spawnSync("python3", ["scripts/build_express_catalog.py", "--corpus-root", fixture, "--output", output], { encoding: "utf8" });
      expect(result.status, result.stderr).toBe(0);
    }
    const first = join(fixture, "first.json"), second = join(fixture, "second.json");
    generate(first); generate(second);
    expect(await readFile(first, "utf8")).toBe(await readFile(second, "utf8"));
    const bookPath = join(fixture, "books/dc2-ec1/book.json");
    const book = JSON.parse(await readFile(bookPath, "utf8"));
    const lesson = JSON.parse((await readFile(join(fixture, "books/dc2-ec1/lessons/l15.json"), "utf8")).replaceAll("dc2-ec1-l15", "dc2-ec1-l16"));
    lesson.lesson_number = 16;
    const words = lesson.sections.find((section: { type: string }) => section.type === "vocabulary").content.entries;
    for (let i = 0; i < 65; i++) words.push({ ...words[0], id: `dc2-ec1-l16-v${900 + i}` });
    await writeFile(join(fixture, "books/dc2-ec1/lessons/l16.json"), JSON.stringify(lesson));
    book.lessons.push({ ...book.lessons.at(-1), id: lesson.id, lesson_number: 16, file: "lessons/l16.json" });
    await writeFile(bookPath, JSON.stringify(book));
    await expect(loadCatalog(fixture, process.cwd(), first)).rejects.toThrow("source revision");
    // A second manifest-discovered book uses the same schemas and no new frontend constants.
    await cp(join(fixture, "books/dc2-ec1"), join(fixture, "books/future-book"), { recursive: true });
    for (const file of ["book.json", ...book.lessons.map((chapter: { file: string }) => chapter.file), ...book.appendices.map((appendix: { file: string }) => appendix.file)]) {
      const path = join(fixture, "books/future-book", file);
      await writeFile(path, (await readFile(path, "utf8")).replaceAll("dc2-ec1", "future-book"));
    }
    const manifestPath = join(fixture, "manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.books.push({ ...manifest.books[0], id: "future-book", path: "books/future-book/book.json" });
    await writeFile(manifestPath, JSON.stringify(manifest));
    generate(second);
    const catalog = await loadCatalog(fixture, process.cwd(), second);
    expect(catalog.corpus_revision).toBe(await computeCorpusRevision(fixture));
    const future = await createExpressService({ catalog, curation: async () => ({}), repository: (bookId) => createRepository(fixture, catalog.corpus_revision, bookId) });
    const full = await future.words(browse("book=future-book&lesson=16&limit=100"));
    const page = await future.words(browse("book=future-book&lesson=16"));
    expect(full.available).toBeGreaterThan(50);
    expect(page.entries).toHaveLength(50);
    expect(page.next_cursor).toBeTruthy();
    const rest = await future.words(browse(`book=future-book&lesson=16&after=${page.next_cursor}`));
    expect([...page.entries, ...rest.entries]).toHaveLength(full.available);
    expect(full.entries.every((entry) => entry.sourceHref === null)).toBe(true);
    const damaged = JSON.parse(await readFile(second, "utf8"));
    damaged.coverage.words = 0;
    await writeFile(second, JSON.stringify(damaged));
    await expect(loadCatalog(fixture, process.cwd(), second)).rejects.toThrow("integrity");
  });
});
