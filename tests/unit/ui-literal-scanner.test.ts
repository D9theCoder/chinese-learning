import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const scanner = join(process.cwd(), "scripts/scan-ui-literals.mjs");
const dirs: string[] = [];

function scan(files: Record<string, string>): string[] {
  const dir = mkdtempSync(join(tmpdir(), "scan-ui-"));
  dirs.push(dir);
  for (const [name, source] of Object.entries(files)) writeFileSync(join(dir, name), source);
  return JSON.parse(execFileSync("node", [scanner, dir], { encoding: "utf8" })) as string[];
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("UI literal scanner", () => {
  const setter = (message: string) =>
    `export function a(setStorageError: (m: string) => void) { setStorageError(${message}); }\n`;

  it("collects messages passed to setters whose keyword is not right after set", () => {
    expect(scan({ "hook.ts": `"use client";\n${setter('"Saved place unreadable."')}` })).toEqual(["Saved place unreadable."]);
  });

  it("recognises the client directive after a BOM and comment, or in single quotes", () => {
    expect(
      scan({
        "bom.ts": `﻿/** hook */\n"use client";\n${setter('"Bom message."')}`,
        "single.ts": `'use client';\n${setter("'Single message.'")}`,
      }).sort(),
    ).toEqual(["Bom message.", "Single message."]);
  });

  it("skips modules that are not client modules", () => {
    expect(scan({ "server.ts": setter('"Server only message."') })).toEqual([]);
  });
});
