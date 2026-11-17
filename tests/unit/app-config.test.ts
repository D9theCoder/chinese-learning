import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseAppConfig } from "@/lib/config/app-config";
import { resolveExpressEntry } from "@/lib/express/routes";

describe("config.yaml", () => {
  it("parses the checked-in file", () => {
    const config = parseAppConfig(readFileSync(resolve(process.cwd(), "config.yaml"), "utf8"));
    expect(["world", "legacy"]).toContain(config.express.version);
  });

  it("accepts both Express versions", () => {
    expect(parseAppConfig("express:\n  version: legacy\n").express.version).toBe("legacy");
    expect(parseAppConfig("express:\n  version: world\n").express.version).toBe("world");
  });

  it("rejects an unknown version, a missing key, extra keys and broken YAML", () => {
    expect(() => parseAppConfig("express:\n  version: v2\n")).toThrow(/allowed values|world, legacy/);
    expect(() => parseAppConfig("express: {}\n")).toThrow(/version/);
    expect(() => parseAppConfig("")).toThrow(/invalid/);
    expect(() => parseAppConfig("express:\n  version: world\n  extra: 1\n")).toThrow(/additional/);
    expect(() => parseAppConfig("express: [\n")).toThrow(/not valid YAML/);
  });
});

describe("resolveExpressEntry", () => {
  const world = (path: string[], hasItem = false) => resolveExpressEntry("world", path, hasItem, "hsk-1");

  it("serves the world map at /express in the world version", () => {
    expect(world([])).toEqual({ kind: "map", planetId: "hsk-1" });
  });

  it("redirects the classic lesson list and runner to the world", () => {
    expect(world(["lessons"])).toEqual({ kind: "redirect", href: "/express" });
    expect(world(["lessons", "4"])).toEqual({ kind: "redirect", href: "/express/hsk-1/r04" });
    expect(world(["lessons", "15"])).toEqual({ kind: "redirect", href: "/express/hsk-1/r15" });
  });

  it("keeps the lesson reader's Practise links in the classic runner", () => {
    expect(world(["lessons", "4"], true)).toEqual({ kind: "page" });
  });

  it("leaves shared and unknown paths to the page", () => {
    for (const path of [["words"], ["grammar"], ["flagged"], ["hsk-1"], ["hsk-1", "r01", "l1"], ["lessons", "x"], ["nope"]]) {
      expect(world(path)).toEqual({ kind: "page" });
    }
  });

  it("changes nothing in the legacy version or without a published planet", () => {
    for (const path of [[], ["lessons"], ["lessons", "4"]]) {
      expect(resolveExpressEntry("legacy", path, false, "hsk-1")).toEqual({ kind: "page" });
      expect(resolveExpressEntry("world", path, false, null)).toEqual({ kind: "page" });
    }
  });
});
