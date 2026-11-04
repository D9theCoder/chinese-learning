/** Interface language. English strings in code are the message keys; a
 * locale catalog maps them to translations and missing keys fall back to the
 * English source. The choice is a per-device display convenience kept in
 * localStorage, like the theme. Textbook corpus content is never translated. */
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

export function writeLanguage(language: Language) {
  try {
    localStorage.setItem(languageStorageKey, language);
  } catch {
    // Blocked storage: the choice still applies for this page view.
  }
}

/** Looks up `key` in `catalog`, then substitutes `{name}` placeholders. */
export function translate(catalog: Catalog | undefined, key: string, params?: Params): string {
  const text = catalog?.[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/gu, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
