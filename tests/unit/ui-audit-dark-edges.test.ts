import { describe, expect, it } from "vitest";
import { contrast, read, resolve, tokens } from "./ui-audit-contrast";

const base = read("app/styles/base.css");
const light = tokens(base, ":root {");
const dark = { ...light, ...tokens(base, ':root[data-theme="dark"]:not(:has([data-world-screen]))') };
const world = { ...tokens(read("components/express/world/player/world-player.css"), ".world-player {") };

// DESIGN.md "Dark pressable edges": a dark edge is lighter than its face, 1.5:1 or more.
const pairs: [string, string][] = [
  ["control-edge", "surface"],
  ["control-edge", "muted"],
  ["accent-edge", "accent"],
  ["danger-edge", "danger-background"],
  ["success-edge", "success-background"],
  ["area-lessons-edge", "surface"],
  ["primary-edge", "primary"],
  ["action-edge", "action"],
];

describe("A1: dark pressable edges", () => {
  it.each(pairs)("dark %s is at least 1.5:1 against %s", (edge, face) => {
    expect(contrast(resolve(dark[edge], dark), resolve(dark[face], dark))).toBeGreaterThanOrEqual(1.5);
  });

  it.each([
    ["control-edge", "surface"],
    ["accent-edge", "accent"],
    ["danger-edge", "danger-background"],
    ["success-edge", "success-background"],
  ] as [string, string][])("Express world %s is at least 1.5:1 against %s", (edge, face) => {
    expect(contrast(resolve(world[edge], world), resolve(world[face], world))).toBeGreaterThanOrEqual(1.5);
  });

  it("keeps the light edges unchanged", () => {
    expect(light["control-edge"]).toBe("#68635a");
    expect(light["accent-edge"]).toBe("#3f8f6b");
    expect(light["danger-edge"]).toBe("#c96a6e");
    expect(light["success-edge"]).toBe("#3f8f6b");
    expect(light["area-lessons-edge"]).toBe("#2a6148");
  });

  it("gives dark secondary buttons the control border, not the faint border", () => {
    expect(base).toMatch(/:where\(:root\[data-theme="dark"\]:not\(:has\(\[data-world-screen\]\)\)\) \[data-slot="button"\]\[data-variant="secondary"\] \{\s*border-color: var\(--control-border\);/);
  });
});
