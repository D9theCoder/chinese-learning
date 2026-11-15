// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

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
    window.history.replaceState(null, "", "/vocabulary?q=yue&scope=grammar");
    const pushState = vi.spyOn(window.history, "pushState");
    render(<HeaderSearch />);
    expect(field().value).toBe("yue");
    fireEvent.change(field(), { target: { value: "ma" } });
    fireEvent.submit(field().closest("form")!);
    expect(pushState).toHaveBeenCalledWith(null, "", "/vocabulary?q=ma&scope=grammar");
    expect(push).not.toHaveBeenCalled();
    pushState.mockRestore();
    window.history.replaceState(null, "", "/");
  });

  it("searches as you type on the search page after a pause, from two letters", () => {
    vi.useFakeTimers();
    pathname = "/vocabulary";
    window.history.replaceState(null, "", "/vocabulary");
    const replaceState = vi.spyOn(window.history, "replaceState");
    render(<HeaderSearch />);
    fireEvent.change(field(), { target: { value: "m" } });
    act(() => vi.advanceTimersByTime(400));
    expect(replaceState).not.toHaveBeenCalled();
    fireEvent.change(field(), { target: { value: "ma" } });
    act(() => vi.advanceTimersByTime(200));
    expect(replaceState).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(200));
    expect(replaceState).toHaveBeenCalledWith(null, "", "/vocabulary?q=ma");
    replaceState.mockRestore();
    vi.useRealTimers();
    window.history.replaceState(null, "", "/");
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
