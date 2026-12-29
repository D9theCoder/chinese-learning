import { describe, expect, it } from "vitest";
import { mkdtemp, cp, rm, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createRepository } from "@/lib/corpus/repository";
import type { VocabularySearchEntry } from "@/lib/corpus/search-index";

// The generated indexes span every manifest book, and lesson numbers repeat
// between books, so a repository must only see entries from its own book.
describe("multi-book generated indexes", () => {
  it("ignores index entries that belong to another book", async () => {
    const root = await mkdtemp(join(tmpdir(), "chinese-multi-book-"));
    try {
      for (const path of ["manifest.json", "schemas", "books", "generated"])
        await cp(path, join(root, path), { recursive: true });
      const file = join(root, "generated/vocabulary-index.json");
      const index = JSON.parse(await readFile(file, "utf8"));
      const [first] = index.entries;
      // A foreign entry that points at a real dc2-ec1 record would otherwise
      // resolve against the wrong book's lesson.
      index.entries.push({ ...first, book_id: "other-book" });
      await writeFile(file, JSON.stringify(index));

      const repository = await createRepository(root);
      const results = (await repository.search("vocabulary", String(first.hanzi), undefined, 30, "hanzi")) as VocabularySearchEntry[];
      const match = results.find((entry) => entry.id === first.id);
      expect(match?.source_occurrences).toHaveLength(1);
      expect(match?.book_id).toBe("dc2-ec1");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
