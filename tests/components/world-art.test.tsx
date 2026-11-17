// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { ArtFrame, BossMonster, GeChanCompanion, PlanetArt, RegionNode } from "@/components/express/world/art";

afterEach(cleanup);

describe("world art", () => {
  it("routes planets to their own art and falls back to the dormant stand-in", () => {
    const hsk1 = render(<PlanetArt planetId="hsk-1" state="published" />).container.querySelector("svg")!;
    expect(hsk1.getAttribute("data-planet")).toBe("hsk-1");
    expect(hsk1.querySelector(".planet-lock")).toBeNull();
    cleanup();
    const hsk2 = render(<PlanetArt planetId="hsk-2" state="locked" />).container.querySelector("svg")!;
    expect(hsk2.querySelector(".planet-lock")).not.toBeNull();
    cleanup();
    const later = render(<PlanetArt planetId="hsk-5" state="locked" />).container.querySelector("svg")!;
    expect(later.getAttribute("data-kind")).toBe("ice");
    expect(later.querySelector(".planet-lock")).not.toBeNull();
  });

  it("draws decorative art with the requested mood, state and node", () => {
    for (const mood of ["neutral", "cheer", "worried"] as const) {
      const svg = render(<GeChanCompanion mood={mood} />).container.querySelector("svg")!;
      expect(svg.getAttribute("data-mood")).toBe(mood);
      expect(svg.getAttribute("aria-hidden")).toBe("true");
      cleanup();
    }
    for (const state of ["idle", "hit", "defeated", "triumphant"] as const) {
      const svg = render(<BossMonster monsterId="hsk-1-r01" state={state} />).container.querySelector("svg")!;
      expect(svg.getAttribute("data-state")).toBe(state);
      cleanup();
    }
    expect(render(<BossMonster monsterId="other" state="idle" />).container.querySelector("svg")).toBeNull();
    cleanup();
    for (const state of ["open", "done", "cleared", "boss", "assessment", "assessment-done"] as const) {
      const svg = render(<RegionNode state={state} />).container.querySelector("svg")!;
      expect(svg.getAttribute("data-state")).toBe(state);
      cleanup();
    }
  });

  it("names the art only when a label is given", () => {
    const labelled = render(<ArtFrame label="Planet"><RegionNode state="open" /></ArtFrame>);
    expect(labelled.getByRole("img", { name: "Planet" })).toBeTruthy();
    cleanup();
    const plain = render(<ArtFrame><RegionNode state="open" /></ArtFrame>).container.querySelector(".world-art-frame")!;
    expect(plain.getAttribute("aria-hidden")).toBe("true");
  });
});
