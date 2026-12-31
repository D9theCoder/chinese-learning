// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { SourceContent } from "@/components/source/SourceContent";

afterEach(() => cleanup());

const show = (value: unknown, field?: string) =>
  render(<SourceContent presentation="source" value={value} field={field} context="Exercises" />);

describe("printed exercise shapes", () => {
  it("shows a multiple-choice item as one card with its lettered options", () => {
    show({
      items: [
        { id: "x-i01", number: 1, prompt_zh: "他去哪儿？（ ）", options: [{ label: "A", text: "学校" }, { label: "B", text: "饭馆" }] },
      ],
    });
    expect(screen.queryByRole("table")).toBeNull();
    const card = screen.getByText("他去哪儿？（ ）").closest("li")!;
    expect(within(card).getAllByRole("listitem").map((entry) => entry.textContent)).toEqual(["A学校", "B饭馆"]);
  });

  it("keeps every word of a word bank with its letter and pinyin", () => {
    const { container } = show({ word_bank: [{ label: "A", hanzi: "教", pinyin: "jiāo" }, { label: "B", hanzi: "上网" }] });
    expect([...container.querySelectorAll("li")].map((entry) => entry.textContent)).toEqual(["A教jiāo", "B上网"]);
  });

  it("does not drop a field it does not know", () => {
    show({ options: [{ label: "A", text: "学校", hint: "place" }] });
    expect(screen.getByText("place")).toBeTruthy();
  });

  it("draws a printed table with blank cells and writing gaps", () => {
    show({ table: { columns: [null, "姓名"], rows: [["1", null], ["2", "____"]] } });
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["姓名"]);
    expect(within(table).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["", "1", "", "2", ""]);
    expect(within(table).getByRole("img", { name: "Blank" })).toBeTruthy();
    expect(screen.getAllByRole("table")).toHaveLength(1);
  });

  it("reduces an unbundled picture to its note and skips empty fields", () => {
    const { container } = show({ visual: { available: false, note: "Pictures are not bundled." }, items: [], table: null });
    expect(container.textContent).toBe("Pictures are not bundled.");
  });

  it("shows questions without printed pinyin as cards and keeps the table when pinyin is printed", () => {
    show([{ id: "q1", number: 1, question_zh: "你好吗？", question_pinyin: null, source: {} }], "comprehension_questions");
    expect(screen.getByText("你好吗？").closest("#source-q1")).toBeTruthy();
    expect(screen.queryByText("Not in the textbook")).toBeNull();
    cleanup();
    show([1, 2].map((number) => ({ id: `q${number}`, number, question_zh: "你好吗？", question_pinyin: "Nǐ hǎo ma?" })), "comprehension_questions");
    expect(screen.getByRole("table")).toBeTruthy();
  });

  it("shows bilingual objectives as cards", () => {
    show({ objectives: [{ number: 1, zh: "能介绍自己。", en: "Introduce yourself." }] });
    expect(screen.getByText("Introduce yourself.").closest("li")?.textContent).toContain("能介绍自己。");
  });
});
