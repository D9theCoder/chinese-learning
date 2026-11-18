import { describe, expect, it } from "vitest";
import { contrast, darkTokens, lightTokens, read } from "./ui-audit-contrast";

describe("A4: failed-save toast", () => {
  const css = read("components/settings/settings.css");
  it("pairs primary-foreground with destructive at 4.5:1 in both themes", () => {
    expect(contrast(lightTokens["primary-foreground"], lightTokens.destructive)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkTokens["primary-foreground"], darkTokens.destructive)).toBeGreaterThanOrEqual(4.5);
    expect(css).toMatch(/\.settings-toast\[data-failed\] \{ background: var\(--destructive\); color: var\(--primary-foreground\); \}/);
  });
  it("has no box-shadow", () => {
    const toast = css.slice(css.indexOf(".settings-toast {"), css.indexOf("}", css.indexOf(".settings-toast {")));
    expect(toast).not.toContain("box-shadow");
  });
});
