/** Interface language. English strings in code are the message keys; a
 * locale catalog maps them to translations and missing keys fall back to the
 * English source. The choice is a per-device display convenience kept in
 * localStorage, like the theme. Textbook content is translated only through reviewed per-language overlays. */
export type Language = "en" | "id";

export const languages: { code: Language; label: string }[] = [
  { code: "en", label: "English" },
  { code: "id", label: "Bahasa Indonesia" },
];

export const languageStorageKey = "language-preference";

export type Catalog = Readonly<Record<string, string>>;
export type Params = Readonly<Record<string, string | number>>;

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "id";
}

export function readLanguage(): Language {
  try {
    const value = localStorage.getItem(languageStorageKey);
    return isLanguage(value) ? value : "en";
  } catch {
    return "en";
  }
}

/** The server renders translated source content from this cookie, which mirrors
 * the stored preference (it holds no learner data). */
export const languageCookieSyncedEvent = "language-cookie-synced";

export function readLanguageCookie(): Language {
  const match = new RegExp(`(?:^|; )${languageStorageKey}=([^;]*)`, "u").exec(document.cookie);
  return isLanguage(match?.[1]) ? match[1] : "en";
}

export function writeLanguageCookie(language: Language) {
  document.cookie = `${languageStorageKey}=${language}; path=/; max-age=31536000; samesite=lax`;
}

export function writeLanguage(language: Language) {
  try {
    localStorage.setItem(languageStorageKey, language);
  } catch {
    // Blocked storage: the choice still applies for this page view.
  }
  try {
    writeLanguageCookie(language);
  } catch {
    // Cookies unavailable: translated source content falls back to English.
  }
}

/** Looks up `key` in `catalog`, then substitutes `{name}` placeholders. */
export function translate(catalog: Catalog | undefined, key: string, params?: Params): string {
  const text = catalog && Object.hasOwn(catalog, key) ? catalog[key] : key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/gu, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}

export const languagePendingId = "language-pending";

/** Inline, pre-paint: applies a stored non-English language to <html lang> and
 * hides the page until the provider has hydrated in that language, so server-
 * rendered English never flashes. A timer removes the guard if hydration stalls.
 * Keep it dependency-free. */
export const languageScript = `(function(){try{var l=localStorage.getItem("${languageStorageKey}");if(l==="id"){var d=document.documentElement;d.lang=l;var s=document.createElement("style");s.id="${languagePendingId}";s.textContent="body{visibility:hidden}";document.head.appendChild(s);setTimeout(function(){s.remove()},3000)}}catch(e){}})()`;
