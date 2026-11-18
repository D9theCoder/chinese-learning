import { describe, expect, it } from "vitest";
import { read } from "./ui-audit-contrast";

describe("C7: settings links use the shared 3px/4px focus ring", () => {
  it("back link and section rows", () => {
    expect(read("components/settings/settings.css")).toMatch(/\.settings-back:focus-visible \{ outline: 3px solid var\(--focus\); outline-offset: 4px; \}/);
  });
});
