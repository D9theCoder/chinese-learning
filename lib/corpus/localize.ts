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
