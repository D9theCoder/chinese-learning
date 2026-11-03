// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { currentTheme, readPreference, setPreference, subscribeTheme, themeScript, themeStorageKey } from "@/lib/ui/theme";

let deviceDark = false;
beforeEach(() => {
  deviceDark = false;
  localStorage.clear();
  document.documentElement.setAttribute("data-theme", "light");
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("dark") ? deviceDark : false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});
afterEach(() => vi.unstubAllGlobals());

describe("theme preference", () => {
  it("follows the device until a theme is chosen", () => {
    expect(readPreference()).toBe("system");
    deviceDark = true;
    new Function(themeScript)();
    expect(currentTheme()).toBe("dark");
    localStorage.setItem(themeStorageKey, "light");
    new Function(themeScript)();
    expect(currentTheme()).toBe("light");
  });
  it("stores an explicit choice, forgets it for Match device, and notifies subscribers", async () => {
    const notify = vi.fn();
    const unsubscribe = subscribeTheme(notify);
    setPreference("dark");
    expect(localStorage.getItem(themeStorageKey)).toBe("dark");
    expect(currentTheme()).toBe("dark");
    setPreference("system");
    expect(localStorage.getItem(themeStorageKey)).toBeNull();
    expect(currentTheme()).toBe("light");
    await Promise.resolve();
    expect(notify).toHaveBeenCalled();
    unsubscribe();
  });
  it("ignores unknown stored values", () => {
    localStorage.setItem(themeStorageKey, "sepia");
    expect(readPreference()).toBe("system");
  });
});
