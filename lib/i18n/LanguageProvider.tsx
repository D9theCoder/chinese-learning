"use client";
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import {
  languageCookieSyncedEvent,
  languagePendingId,
  languageStorageKey,
  readLanguage,
  readLanguageCookie,
  writeLanguageCookie,
  translate,
  writeLanguage,
  type Catalog,
  type Language,
  type Params,
} from "./index";
import id from "./messages.id.json";

const catalogs: Record<Language, Catalog | undefined> = { en: undefined, id };
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === languageStorageKey) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export type Translate = (key: string, params?: Params) => string;
type Context = { language: Language; setLanguage: (language: Language) => void; t: Translate };

const LanguageContext = createContext<Context>({
  language: "en",
  setLanguage: () => {},
  t: (key, params) => translate(undefined, key, params),
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  // The server and first client render use English; the stored choice applies after hydration.
  const language = useSyncExternalStore(subscribe, readLanguage, () => "en" as const);
  const setLanguage = useCallback((next: Language) => {
    writeLanguage(next);
    listeners.forEach((listener) => listener());
  }, []);
  // The language the server rendered this document in, read from the cookie before anything rewrites it.
  const renderedWith = useRef<Language | null>(null);
  useLayoutEffect(() => {
    // Writing the same value still restyles everything under :lang().
    if (document.documentElement.lang !== language) document.documentElement.lang = language;
    renderedWith.current ??= readLanguageCookie();
    // Hydration first renders the server snapshot ("en"); only the stored choice may touch the cookie,
    // or a returning Indonesian visitor would flip it to "en" and back on every load.
    if (language !== readLanguage()) return;
    if (renderedWith.current !== language) {
      renderedWith.current = language;
      try {
        if (readLanguageCookie() !== language) writeLanguageCookie(language);
        // Blocked cookies cannot change what the server renders, so they must not trigger a refresh.
        // Passive effects (the refresh listener) subscribe after this layout effect.
        if (readLanguageCookie() === language) setTimeout(() => window.dispatchEvent(new Event(languageCookieSyncedEvent)), 0);
      } catch {
        // Cookies unavailable: source content stays in English.
      }
    }
    // Reveal the page once hydration matches the stored language (see languageScript).
    document.getElementById(languagePendingId)?.remove();
  }, [language]);
  const value = useMemo<Context>(
    () => ({
      language,
      setLanguage,
      t: (key, params) => translate(catalogs[language], key, params),
    }),
    [language, setLanguage],
  );
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
/** Returns the translate function for the active language. */
export const useT = () => useContext(LanguageContext).t;

/** A translate function with a fixed identity that always reads the latest language.
 * Use it inside effects so a language switch does not re-run them (resetting
 * in-progress strokes, searches or drafts); render code should keep using `useT`. */
export function useStableT(): Translate {
  const t = useT();
  const latest = useRef(t);
  useLayoutEffect(() => {
    latest.current = t;
  });
  return useCallback((key, params) => latest.current(key, params), []);
}
