import { describe, expect, it } from "vitest";
import { contrast, darkTokens, read } from "./ui-audit-contrast";

describe("A8: borders that must be seen in dark", () => {
  it("the faint border fails on surface; control-border and control-edge pass", () => {
    expect(contrast(darkTokens.border, darkTokens.surface)).toBeLessThan(1.5);
    expect(contrast(darkTokens["control-border"], darkTokens.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(darkTokens["control-edge"], darkTokens.surface)).toBeGreaterThanOrEqual(1.5);
  });
  it("the minimap cells and BackupStatus switch tokens in dark", () => {
    expect(read("components/lessons/LessonMinimap.tsx")).toContain("border border-border dark:border-control-border");
    const backup = read("components/settings/BackupStatus.tsx");
    expect(backup).toContain("border border-border dark:border-control-edge");
    expect(backup).toContain("border-l border-border dark:border-control-edge");
  });
});
