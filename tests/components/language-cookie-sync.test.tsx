// @vitest-environment jsdom
import { act, cleanup, screen } from "@testing-library/react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider, useLanguage } from "@/lib/i18n/LanguageProvider";
import { languageCookieSyncedEvent, languageStorageKey } from "@/lib/i18n";

const cookieWrites: string[] = [];
const synced = vi.fn();
const roots: Root[] = [];

function Switch() {
  const { setLanguage } = useLanguage();
  return <button onClick={() => setLanguage("id")}>switch</button>;
}

beforeEach(() => {
  vi.useFakeTimers();
  cookieWrites.length = 0;
  synced.mockClear();
  document.cookie = `${languageStorageKey}=; max-age=0; path=/`;
  localStorage.clear();
  const original = Object.getOwnPropertyDescriptor(Document.prototype, "cookie")!;
  Object.defineProperty(document, "cookie", {
    configurable: true,
    get: () => original.get!.call(document),
    set: (value: string) => {
      cookieWrites.push(value.split(";")[0]);
      original.set!.call(document, value);
    },
  });
  window.addEventListener(languageCookieSyncedEvent, synced);
});

afterEach(() => {
  window.removeEventListener(languageCookieSyncedEvent, synced);
  delete (document as { cookie?: string }).cookie;
  act(() => roots.splice(0).forEach((root) => root.unmount()));
  cleanup();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

/** Hydrates server-rendered HTML, as a direct page load does: the first pass uses the server's English snapshot. */
const mount = () => {
  const app = <LanguageProvider><Switch /></LanguageProvider>;
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = renderToString(app);
  act(() => void roots.push(hydrateRoot(container, app)));
};

describe("language cookie sync", () => {
  it("leaves the cookie alone when it already matches the stored language", () => {
    localStorage.setItem(languageStorageKey, "id");
    document.cookie = `${languageStorageKey}=id; path=/`;
    cookieWrites.length = 0;
    mount();
    act(() => void vi.runAllTimers());
    expect(cookieWrites).toEqual([]);
    expect(synced).not.toHaveBeenCalled();
  });

  it("writes the stored language once and asks the server to re-render when the cookie lags", () => {
    localStorage.setItem(languageStorageKey, "id");
    mount();
    act(() => void vi.runAllTimers());
    expect(cookieWrites).toEqual([`${languageStorageKey}=id`]);
    expect(synced).toHaveBeenCalledTimes(1);
  });

  it("does nothing for English with no cookie", () => {
    mount();
    act(() => void vi.runAllTimers());
    expect(cookieWrites).toEqual([]);
    expect(synced).not.toHaveBeenCalled();
  });

  it("asks the server to re-render once after the language is switched", () => {
    mount();
    expect(synced).not.toHaveBeenCalled();
    act(() => screen.getByRole("button", { name: "switch" }).click());
    act(() => void vi.runAllTimers());
    expect(synced).toHaveBeenCalledTimes(1);
    expect(document.cookie).toContain(`${languageStorageKey}=id`);
  });
});
