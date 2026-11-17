import { describe, expect, it } from "vitest";
import { checkSource } from "../../scripts/check-ui-foundation.mjs";

type Violation = { code: string };

const codes = (items: Violation[]) => items.map((v) => v.code);

describe("check-ui-foundation", () => {
  it("rejects m--N negative margin utilities", () => {
    const violations = checkSource(
      "components/example.tsx",
      `export function Ex() { return <div className="m--1 md:mt--2" />; }`,
    );
    expect(codes(violations)).toEqual(["negative-margin-syntax", "negative-margin-syntax"]);
  });

  it("rejects rule-green container borders outside copybook artefacts", () => {
    const bad = checkSource(
      "components/example.tsx",
      `export function Ex() { return <div className="border border-rule md:border-t-rule-guide border-rule/80" />; }`,
    );
    expect(codes(bad)).toEqual(["rule-border", "rule-border", "rule-border"]);
    const cells = checkSource(
      "components/express/Anything.tsx",
      `export function Ex() { return <div className="border border-rule" />; }`,
    );
    expect(codes(cells)).toEqual(["rule-border"]);
  });

  it("allows valid -m-N negative margin utilities", () => {
    const violations = checkSource(
      "components/example.tsx",
      `export function Ex() { return <div className="-m-1 md:-mt-2" />; }`,
    );
    expect(violations).toEqual([]);
  });

  it("rejects [&_x]: child selectors in feature code while allowing self pseudo-selectors", () => {
    const bad = checkSource(
      "components/example.tsx",
      `export function Ex() { return <div className="[&_p]:mb-2 [&_[data-slot=input]]:w-full [&>span]:block" />; }`,
    );
    expect(codes(bad)).toEqual([
      "child-selector-variant",
      "child-selector-variant",
      "child-selector-variant",
    ]);

    const ok = checkSource(
      "components/example.tsx",
      `export function Ex() { return <div className="[&:before]:content-[''] [&.pinyin]:mt-2 [.night-panel_&]:border-border" />; }`,
    );
    expect(ok).toEqual([]);
  });

  it("rejects literal pixel radii in Tailwind classes and inline styles while allowing role tokens", () => {
    const bad = checkSource(
      "components/example.tsx",
      `export function Ex() { return <div className="rounded-[14px] rounded-t-[4px]" style={{ borderRadius: "8px" }} />; }`,
    );
    expect(codes(bad)).toEqual([
      "literal-pixel-radius",
      "literal-pixel-radius",
      "inline-radius",
    ]);

    const ok = checkSource(
      "components/example.tsx",
      `export function Ex() { return <div className="rounded-(--radius) rounded-(--radius-control) rounded-(--radius-cell) rounded-[50%] rounded-card" />; }`,
    );
    expect(ok).toEqual([]);
  });

  it("checks exported *Class constants and cn() expressions", () => {
    const bad = checkSource(
      "components/example-classes.ts",
      `export const badClass = "m--1 rounded-[12px] [&_h2]:mb-1";`,
    );
    expect(codes(bad)).toEqual([
      "child-selector-variant",
      "literal-pixel-radius",
      "negative-margin-syntax",
    ]);
  });
});
