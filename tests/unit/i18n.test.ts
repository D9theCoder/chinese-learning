import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import id from "@/lib/i18n/messages.id.json";
import { translate } from "@/lib/i18n";

const placeholders = (text: string) => (text.match(/\{\w+\}/gu) ?? []).sort();

describe("i18n", () => {
  it("falls back to the English source when a key is missing", () => {
    expect(translate({}, "Hello")).toBe("Hello");
    expect(translate(undefined, "Lesson {number}", { number: 3 })).toBe("Lesson 3");
  });

  it("does not treat inherited object properties as translations", () => {
    expect(translate({}, "constructor")).toBe("constructor");
    expect(translate({}, "toString")).toBe("toString");
  });

  it("substitutes placeholders and leaves unknown ones intact", () => {
    expect(translate({ "{count} due": "{count} jatuh tempo" }, "{count} due", { count: 2 })).toBe("2 jatuh tempo");
    expect(translate(undefined, "{a} {b}", { a: 1 })).toBe("1 {b}");
  });

  it("has an Indonesian translation with matching placeholders for every source string", () => {
    const keys: string[] = JSON.parse(execFileSync("python3", ["scripts/extract-i18n-keys.py"], { encoding: "utf8" }));
    const catalog = id as Record<string, string>;
    expect(keys.filter((key) => !catalog[key])).toEqual([]);
    for (const key of keys) expect(placeholders(catalog[key])).toEqual(placeholders(key));
  });

  it("translates storage messages, quiz scores and appendix notes", () => {
    const keys = [
      "Your quiz progress cannot be saved on this device. You can still play this run.",
      "This result could not be saved to your quiz history.",
      "Your saved position is outside Learning; Original source is open.",
      "Your place could not be saved. Check browser storage.",
      "Your saved place could not be read. Check browser storage.",
      "Score {score}",
      "{correct} of {answered}",
      "Partial appendix: the supplied source ends after this page. The remaining summary is not included.",
      "Complete appendix as recorded in the source.",
    ];
    const catalog = id as Record<string, string>;
    for (const key of keys) {
      expect(catalog[key], key).toBeTruthy();
      expect(placeholders(catalog[key]), key).toEqual(placeholders(key));
    }
  });
});
