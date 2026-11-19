import { describe, expect, it } from "vitest";
import { isWorldScreenPath } from "@/lib/express/routes";

describe("isWorldScreenPath", () => {
  it.each([
    ["/express", true],
    ["/express/", true],
    ["/express/hsk-1", true],
    ["/express/hsk-1/r02", true],
    ["/express/hsk-1/r02/l3", true],
    ["/express/hsk-1/r02/a1", true],
    ["/express/hsk-1/r02/boss", true],
    ["/express/chart", true],
    ["/express/chart/x", false],
    ["/express/words", false],
    ["/express/words/hsk-1/3", false],
    ["/express/grammar", false],
    ["/express/grammar/particles/de", false],
    ["/express/lessons/3", false],
    ["/express/flagged", false],
    ["/express/hsk-1/r2", false],
    ["/express/hsk-1/r02/x9", false],
    ["/learn", false],
    ["/", false],
    ["/expressway", false],
    [null, false],
  ] as const)("%s -> %s", (pathname, expected) => {
    expect(isWorldScreenPath(pathname)).toBe(expected);
  });
});
