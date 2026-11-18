import { readFileSync } from "node:fs";
import { join } from "node:path";

// Helpers for the dark-token contrast tests (UI audit lane S1). Not a test file.
const root = join(__dirname, "..", "..");
export const read = (rel: string) => readFileSync(join(root, rel), "utf8");

/** Custom properties declared in the first block that follows `selector`. */
export function tokens(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`selector not found: ${selector}`);
  const open = css.indexOf("{", start);
  let depth = 1;
  let i = open + 1;
  while (depth > 0 && i < css.length) {
    depth += (css[i] === "{" ? 1 : 0) - (css[i] === "}" ? 1 : 0);
    i += 1;
  }
  const out: Record<string, string> = {};
  for (const m of css.slice(open + 1, i - 1).matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

export const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)) as [number, number, number];
};
export const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** Resolve a `var(--x)` chain through the given tables, then require a #rrggbb. */
export function resolve(value: string, ...tables: Record<string, string>[]): string {
  let v = value;
  for (let n = 0; n < 4; n += 1) {
    const m = /^var\(--([\w-]+)\)$/.exec(v);
    if (!m) break;
    const next = tables.map((t) => t[m[1]]).find(Boolean);
    if (!next) break;
    v = next;
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(v)) throw new Error(`not a hex colour: ${value}`);
  return v;
}

/** sRGB mix of two hex colours, `share` being the weight of `a`. */
export function mix(a: string, b: string, share: number): string {
  const [x, y] = [hexToRgb(a), hexToRgb(b)];
  return `#${x.map((v, i) => Math.round(share * v + (1 - share) * y[i]).toString(16).padStart(2, "0")).join("")}`;
}

const base = read("app/styles/base.css");
export const lightTokens = tokens(base, ":root {");
export const darkTokens = { ...lightTokens, ...tokens(base, ':root[data-theme="dark"]:not(:has([data-world-screen]))') };
const quizCss = read("components/quiz/quiz.css");
export const quizDark = { ...darkTokens, ...tokens(quizCss, ':root[data-theme="dark"] :is(.quiz-setup, .quiz-stage)') };
export const worldTokens = tokens(read("components/express/world/player/world-player.css"), ".world-player {");
