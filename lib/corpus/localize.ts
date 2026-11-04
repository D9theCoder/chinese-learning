import type { Language } from "@/lib/i18n";

export type Overlay = Readonly<Record<string, string>>;

/** Copy of `source` with strings replaced at JSON-pointer paths (`/sections/0/title/en`).
 * Only English-prose leaves are listed in an overlay, so Chinese, pinyin, IDs,
 * nulls and structure are never touched. */
export function applyOverlay<T>(source: T, strings: Overlay): T {
  const walk = (node: unknown, pointer: string): unknown => {
    if (typeof node === "string") return Object.hasOwn(strings, pointer) ? strings[pointer] : node;
    if (Array.isArray(node)) return node.map((child, index) => walk(child, `${pointer}/${index}`));
    if (node !== null && typeof node === "object")
      return Object.fromEntries(
        Object.entries(node).map(([key, child]) => [key, walk(child, `${pointer}/${key}`)]),
      );
    return node;
  };
  return walk(source, "") as T;
}

/** English source text → translated text for every overlay path, used to
 * localize the generated search indexes that repeat the lesson's English. */
export function overlayDictionary(source: unknown, strings: Overlay): Map<string, string> {
  const dictionary = new Map<string, string>();
  const walk = (node: unknown, pointer: string) => {
    if (typeof node === "string") {
      if (Object.hasOwn(strings, pointer) && !dictionary.has(node)) dictionary.set(node, strings[pointer]);
    } else if (Array.isArray(node)) node.forEach((child, index) => walk(child, `${pointer}/${index}`));
    else if (node !== null && typeof node === "object")
      for (const [key, child] of Object.entries(node)) walk(child, `${pointer}/${key}`);
  };
  walk(source, "");
  return dictionary;
}

export const localizedLanguages: readonly Language[] = ["en", "id"];
