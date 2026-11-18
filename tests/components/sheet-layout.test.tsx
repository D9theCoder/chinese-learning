// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCompactSheet, useSheetOverflow } from "@/components/source/sheet-layout";

describe("word sheet layout hooks", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("treats a missing matchMedia as a roomy viewport", () => {
    vi.stubGlobal("matchMedia", undefined);
    const { result } = renderHook(() => useCompactSheet());
    expect(result.current).toBe(false);
  });

  it("follows the short-phone media query", () => {
    const listeners = new Set<() => void>();
    let matches = false;
    vi.stubGlobal("matchMedia", () => ({
      get matches() { return matches; },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    }));
    const { result } = renderHook(() => useCompactSheet());
    expect(result.current).toBe(false);
    act(() => { matches = true; listeners.forEach((listener) => listener()); });
    expect(result.current).toBe(true);
  });

  it("flags a sheet whose content is taller than it is, and resets for another word", () => {
    const element = document.createElement("div");
    let scrollHeight = 700;
    Object.defineProperty(element, "scrollHeight", { get: () => scrollHeight });
    Object.defineProperty(element, "clientHeight", { value: 560 });
    const ref = { current: element };
    const { result, rerender } = renderHook(({ id }) => useSheetOverflow(ref, id, true), { initialProps: { id: "a" } });
    expect(result.current).toBe(true);
    scrollHeight = 400;
    rerender({ id: "b" });
    expect(result.current).toBe(false);
  });
});
