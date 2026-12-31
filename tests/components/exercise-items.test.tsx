// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SourceContent } from "@/components/source/SourceContent";
import { itemLines } from "@/components/source/ExerciseItems";

afterEach(cleanup);

const completion = [
  { id: "x-i01", number: 1, prompt_zh: "你好！ Nǐ hǎo! B: ________ !", prompt_a: "你好！ Nǐ hǎo!", blank_b: "B: ________ !", answer: null, answer_status: "provided" },
  { id: "x-i02", number: 2, prompt_zh: "老师好！ Lǎoshī hǎo! B: ____ !", prompt_a: "老师好！ Lǎoshī hǎo!", blank_b: "B: ____ !", answer: null },
];

describe("exercise items as exchange cards", () => {
  it("shows a dialogue-completion item as two lines with no table, filler or duplicate prompt", () => {
    const { container } = render(<SourceContent field="items" value={completion} pronunciation />);
    expect(container.querySelector("table")).toBeNull();
    expect(screen.queryByText("Not in the textbook")).toBeNull();
    expect(container.querySelectorAll("li.exercise-card")).toHaveLength(2);
    expect(container.querySelectorAll("li.exercise-card")[0].querySelectorAll(".exercise-line")).toHaveLength(2);
    expect(container.querySelectorAll(".writing-gap")).toHaveLength(2);
    // The joined prompt repeats its parts, so each line prints once.
    expect(screen.getAllByText(/你好！ Nǐ hǎo!/u)).toHaveLength(1);
    expect(container.textContent).not.toContain("Prompt a");
    expect(container.textContent).not.toContain("Blank b");
  });

  it("keeps a joined prompt that differs from its parts", () => {
    const lines = itemLines({ prompt_zh: "完全不同", prompt_a: "你好", blank_b: "B: ___" });
    expect(lines.map((line) => line.zh)).toEqual(["你好", "B: ___", "完全不同"]);
  });

  it("prints one speaker per line from structured turns", () => {
    const { container } = render(
      <SourceContent field="items" value={[{ number: 1, prompt_zh: "A: 你好 / B: 你好", turns: [{ speaker: "A", text_zh: "你好", text_pinyin: "Nǐ hǎo" }, { speaker: "B", text_zh: "你 ______", text_pinyin: "Nǐ ______" }] }]} />,
    );
    const speakers = [...container.querySelectorAll(".exercise-line-speaker")].map((node) => node.textContent);
    expect(speakers).toEqual(["A", "B"]);
  });

  it("falls back to the generic renderer when an item has a field the cards do not show", () => {
    const { container } = render(
      <SourceContent field="items" value={[{ prompt_zh: "一", mystery: "x" }, { prompt_zh: "二", mystery: "y" }]} />,
    );
    expect(container.querySelector("li.exercise-card")).toBeNull();
    expect(screen.getByText("x")).toBeTruthy();
  });

  it("keeps a real table for tabular rows and drops its visible caption and filler cells", () => {
    const { container } = render(
      <SourceContent field="rows" value={[{ country: "中国", language: "汉语" }, { country: "日本", language: null }]} />,
    );
    expect(screen.getByRole("table")).toBeTruthy();
    expect(container.querySelector("caption")?.className).toContain("sr-only");
    expect(screen.queryByText("Not in the textbook")).toBeNull();
  });
});

describe("exercise items across the corpus", () => {
  it("cards drop no printed text: every item's strings appear in its card or it falls back", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const { isExerciseItemList, itemLines } = await import("@/components/source/ExerciseItems");
    let cards = 0;
    let fallbacks = 0;
    for (const file of readdirSync("books/dc2-ec1/lessons")) {
      const lesson = JSON.parse(readFileSync(`books/dc2-ec1/lessons/${file}`, "utf8"));
      for (const section of lesson.sections) {
        for (const exercise of section.content?.exercises ?? []) {
          if (!Array.isArray(exercise.items)) continue;
          if (!isExerciseItemList(exercise.items, "items")) { fallbacks += 1; continue; }
          cards += 1;
          for (const item of exercise.items) {
            const shown = itemLines(item).map((line) => `${line.zh ?? ""} ${line.pinyin ?? ""} ${line.english ?? ""} ${line.speaker ?? ""}`).join(" ");
            for (const key of ["prompt_zh", "prompt_a", "blank_b", "prompt_b", "prompt_en"]) {
              const value = item[key];
              if (typeof value !== "string" || !value.trim()) continue;
              // A joined prompt may be absent only when its parts (or lines) are shown.
              const norm = (text: string) => text.replace(/\s+/gu, " ").trim();
              const structured = item.lines ?? item.turns;
              const joined = structured?.map((line: Record<string, string>) => `${line.speaker ? `${line.speaker}: ` : ""}${line.prompt_zh ?? line.text_zh ?? ""}`).join(" / ");
              // A flat prompt that equals its parts joined is the one allowed omission.
              const covered =
                norm(shown).includes(norm(value)) ||
                (key === "prompt_zh" && joined !== undefined && norm(joined) === norm(value)) ||
                (key === "prompt_zh" && item.prompt_a !== undefined && norm([item.prompt_a, item.blank_b, item.prompt_b].filter(Boolean).join(" ")) === norm(value));
              expect(covered, `${file} ${exercise.id} ${key}`).toBe(true);
            }
          }
        }
      }
    }
    expect(cards).toBeGreaterThan(10);
    expect(fallbacks).toBeGreaterThanOrEqual(0);
  });
});
