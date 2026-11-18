import { describe, expect, it } from "vitest";
import { read } from "./ui-audit-contrast";

describe("B8: section map focus ring fits its scroll container", () => {
  it("3px outline at a 1px offset, inside the grid's 4px padding", () => {
    expect(read("app/styles/base.css")).toContain(".lesson-map-link:focus-visible { outline: 3px solid var(--focus); outline-offset: 1px; }");
    expect(read("components/lessons/LessonMinimap.tsx")).toContain("p-1 -m-1");
  });
});
