import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { syllableSample } from "@/lib/phonetics/samples";
import { syllableClips } from "@/lib/phonetics/syllables.generated";
import manifest from "@/lib/phonetics/syllable-manifest.json";

describe("recorded syllable clips", () => {
  it("maps bare syllables to tone 1 and printed tone marks to that tone", () => {
    expect(syllableSample("ju")).toEqual({ clip: "ju1", src: "/phonetics/syllables/ju1.mp3" });
    expect(syllableSample("nín")?.clip).toBe("nin2");
    expect(syllableSample("lín")?.clip).toBe("lin2");
  });
  it("has no clip for unknown or multi-syllable text and never guesses", () => {
    expect(syllableSample("xyz")).toBeUndefined();
    expect(syllableSample("zànzhù")).toBeUndefined();
    expect(syllableSample("constructor")).toBeUndefined();
    expect(syllableSample("")).toBeUndefined();
  });
  it("covers every printed contrast syllable in the corpus", async () => {
    const printed = new Set<string>();
    const visit = (value: unknown) => {
      if (Array.isArray(value)) return value.forEach(visit);
      if (value === null || typeof value !== "object") return;
      for (const [key, child] of Object.entries(value)) {
        if (key === "contrasts") for (const g of child as { words: string[] }[]) for (const w of g.words) { if (w.includes(" — ")) w.split(" — ").forEach((s) => printed.add(s)); }
        else visit(child);
      }
    };
    for (const name of await readdir("books/dc2-ec1/lessons")) visit(JSON.parse(await readFile(`books/dc2-ec1/lessons/${name}`, "utf8")));
    expect(printed.size).toBe(146);
    for (const syllable of printed) expect(syllableSample(syllable), syllable).toBeDefined();
  });
  it("ships exactly the pinned bytes, with a licence beside them", async () => {
    expect(manifest.license).toBe("CC BY-SA");
    expect(manifest.files).toHaveLength(146);
    expect(new Set(Object.values(syllableClips))).toEqual(new Set(manifest.files.map((f) => f.clip)));
    for (const file of manifest.files) {
      const bytes = await readFile(`public/phonetics/syllables/${file.clip}.mp3`);
      expect(bytes.byteLength).toBe(file.bytes);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(file.sha256);
    }
    expect(await readFile("public/phonetics/syllables/LICENSE", "utf8")).toContain("CC-by-sa. See table upper for authors.");
  });
});
