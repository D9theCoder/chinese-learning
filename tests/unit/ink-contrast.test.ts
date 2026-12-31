import { describe, expect, it } from "vitest";
import { contrast, darkTokens, lightTokens } from "./ui-audit-contrast";

describe("ink colours", () => {
  it.each([["light", lightTokens], ["dark", darkTokens]] as const)("are readable on %s paper, and get stronger with each step", (_, tokens) => {
    const steps = ["ink-0", "ink-1", "ink-2", "ink-3"].map((name) => contrast(tokens[name], tokens.background));
    expect(steps[0]).toBeGreaterThanOrEqual(4.5);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    // Later lessons are large characters; they stay quieter than anything started.
    expect(contrast(tokens["ink-later"], tokens.background)).toBeGreaterThanOrEqual(3);
  });

  it.each([["light", lightTokens], ["dark", darkTokens]] as const)("keep text and controls readable on %s sheets", (_, tokens) => {
    for (const ground of ["background", "surface", "muted", "here"]) {
      expect(contrast(tokens.foreground, tokens[ground])).toBeGreaterThanOrEqual(7);
      expect(contrast(tokens["muted-foreground"], tokens[ground])).toBeGreaterThanOrEqual(4.5);
    }
    for (const step of ["ink-0", "ink-1", "ink-2"]) expect(contrast(tokens[step], tokens.surface)).toBeGreaterThanOrEqual(4.5);
    for (const ground of ["background", "surface"]) expect(contrast(tokens["control-border"], tokens[ground])).toBeGreaterThanOrEqual(3);
    expect(contrast(tokens["band-foreground"], tokens.band)).toBeGreaterThanOrEqual(7);
  });
});
