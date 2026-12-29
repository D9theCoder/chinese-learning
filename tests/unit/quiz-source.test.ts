import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getQuizSource } from "@/lib/quiz/source.server";

describe("quiz source indexes", () => {
  it("serves the English source of the quiz's book from the generated indexes unchanged", async () => {
    const source = await getQuizSource("en");
    for (const [kind, name] of [
      ["vocabulary", "vocabulary-index.json"],
      ["sentences", "sentence-index.json"],
    ] as const) {
      const direct = JSON.parse(
        await readFile(join(process.cwd(), "generated", name), "utf8"),
      ).entries.filter((entry: { book_id: string }) => entry.book_id === "dc2-ec1");
      expect(source[kind]).toEqual(direct);
      expect(source[kind].map((entry) => entry.id)).toEqual(
        direct.map((entry: { id: string }) => entry.id),
      );
    }
  });
});
