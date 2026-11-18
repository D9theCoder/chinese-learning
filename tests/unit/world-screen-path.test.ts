import { describe, expect, it } from "vitest";
import { isWorldScreenPath } from "@/lib/express/routes";

describe("isWorldScreenPath", () => {
  it.each([
    ["/express", "world", true],
    ["/express/", "world", true],
    ["/express", "legacy", false],
    ["/express/hsk-1", "world", true],
    ["/express/hsk-1/r02", "world", true],
    ["/express/hsk-1/r02/l3", "world", true],
    ["/express/hsk-1/r02/a1", "world", true],
    ["/express/hsk-1/r02/boss", "world", true],
    ["/express/hsk-1/r02/boss", "legacy", true],
    ["/express/chart", "world", true],
    ["/express/chart", "legacy", false],
    ["/express/chart/x", "world", false],
    ["/express/words", "world", false],
    ["/express/words/hsk-1/3", "world", false],
    ["/express/grammar", "world", false],
    ["/express/grammar/particles/de", "world", false],
    ["/express/lessons/3", "world", false],
    ["/express/flagged", "world", false],
    ["/express/hsk-1/r2", "world", false],
    ["/express/hsk-1/r02/x9", "world", false],
    ["/learn", "world", false],
    ["/", "world", false],
    ["/expressway", "world", false],
    [null, "world", false],
  ] as const)("%s (%s) -> %s", (pathname, version, expected) => {
    expect(isWorldScreenPath(pathname, version)).toBe(expected);
  });
});
