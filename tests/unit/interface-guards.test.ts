import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const files = (folder: string, extension: string) =>
  readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(extension)).map((name) => join(folder, name));

/** Every rule of a stylesheet with the at-rules around it. */
function rules(css: string) {
  const found: { selector: string; around: string[] }[] = [];
  const open: string[] = [];
  let start = 0;
  const text = css.replace(/\/\*[\s\S]*?\*\//gu, "");
  for (let index = 0; index < text.length; index++) {
    if (text[index] === "{") {
      const selector = text.slice(start, index).trim();
      found.push({ selector, around: [...open] });
      open.push(selector);
      start = index + 1;
    } else if (text[index] === "}" || text[index] === ";") {
      if (text[index] === "}") open.pop();
      start = index + 1;
    }
  }
  return found;
}

describe("interface guards", () => {
  it("applies hover styles only where a pointer can hover, so none stays after a tap", () => {
    const sticky = [...files("app/styles", ".css"), ...files("components", ".css")].flatMap((path) =>
      rules(readFileSync(path, "utf8"))
        // Quiz pictures play once when their card is chosen or hovered: a tap does both.
        .filter(({ selector, around }) => /:hover/u.test(selector) && !/art/u.test(selector) && !around.some((rule) => /hover: hover/u.test(rule)))
        .map(({ selector }) => `${path}: ${selector}`),
    );
    expect(sticky).toEqual([]);
  });

  it("plays a quiz picture once, never in a loop", () => {
    const loops = readFileSync("components/quiz/quiz.css", "utf8").match(/animation:\s*art-[^;]*infinite/gu);
    expect(loops).toBeNull();
  });

  it("translates every message built from a template, and every English attribute", () => {
    const untranslated = files("components", ".tsx").flatMap((path) =>
      [...readFileSync(path, "utf8").matchAll(/(?:aria-label=\{|setFeedback\(|\btext:)[^`;{}]{0,90}`((?:[^`$]|\$\{[^}]*\})*)`/gu)]
        .map(([, text]) => text.replace(/\$\{[^}]*\}/gu, " ").trim())
        .filter((text) => /[A-Za-z]{3}/u.test(text))
        .map((text) => `${path}: ${text}`),
    );
    const literal = files("components", ".tsx").flatMap((path) =>
      [...readFileSync(path, "utf8").matchAll(/\b(?:aria-label|help|label|title|placeholder|description)="([A-Z][a-z]+ [^"]*)"/gu)].map(([, text]) => `${path}: ${text}`),
    );
    expect([...untranslated, ...literal]).toEqual([]);
  });
});
