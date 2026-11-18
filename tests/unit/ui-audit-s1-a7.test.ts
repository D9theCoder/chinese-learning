import { describe, expect, it } from "vitest";
import { contrast, darkTokens, mix, read } from "./ui-audit-contrast";

describe("A7: dark night panel and result band", () => {
  it("the night panel rim is a visible boundary against the page ground", () => {
    const m = /--night-edge: rgb\(255 255 255 \/ ([\d.]+)\)/.exec(read("app/styles/base.css"));
    expect(m).not.toBeNull();
    const rim = mix("#ffffff", darkTokens.night, Number(m![1]));
    expect(contrast(rim, darkTokens.background)).toBeGreaterThanOrEqual(3);
  });
  it("the lifted retry face is distinct from the danger band", () => {
    const face = mix(darkTokens.primary, darkTokens.surface, 0.3);
    expect(contrast(face, darkTokens["danger-background"])).toBeGreaterThanOrEqual(2);
    expect(contrast(darkTokens.primary, face)).toBeGreaterThanOrEqual(4.5);
    expect(read("app/styles/ui.css")).toContain(".result-band-actions [data-slot=\"button\"]:is([data-variant=\"secondary\"], [data-variant=\"outline\"])");
  });
});
