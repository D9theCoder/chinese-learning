// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const push = vi.fn();
const replace = vi.fn();
let pathname = "/";
let search = "";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push, replace }),
  useSearchParams: () => new URLSearchParams(search),
}));

import { HeaderSearch } from "@/components/layout/StudyBar";

afterEach(() => {
  cleanup();
  push.mockReset();
  replace.mockReset();
  pathname = "/";
  search = "";
});

function field() {
  return screen.getByRole("searchbox", { name: "Search words, grammar, sentences" }) as HTMLInputElement;
}

describe("HeaderSearch", () => {
  it("opens the search page with the submitted term", () => {
    render(<HeaderSearch />);
    fireEvent.change(field(), { target: { value: " 学 " } });
    fireEvent.submit(field().closest("form")!);
    expect(push).toHaveBeenCalledWith("/vocabulary?q=%E5%AD%A6");
  });

  it("drives the query in place on the search page and keeps its other parameters", () => {
    pathname = "/vocabulary";
    search = "q=yue&scope=grammar";
    render(<HeaderSearch />);
    expect(field().value).toBe("yue");
    fireEvent.change(field(), { target: { value: "ma" } });
    fireEvent.submit(field().closest("form")!);
    expect(replace).toHaveBeenCalledWith("/vocabulary?q=ma&scope=grammar", { scroll: false });
  });

  it("focuses on / from the page but not while typing in another field", () => {
    render(
      <>
        <HeaderSearch />
        <textarea aria-label="Notes" />
      </>,
    );
    // jsdom has no layout; treat the field as visible.
    Object.defineProperty(field(), "offsetParent", { configurable: true, get: () => document.body });
    const notes = screen.getByRole("textbox", { name: "Notes" });
    notes.focus();
    fireEvent.keyDown(notes, { key: "/" });
    expect(document.activeElement).toBe(notes);
    fireEvent.keyDown(document.body, { key: "/" });
    expect(document.activeElement).toBe(field());
  });
});
