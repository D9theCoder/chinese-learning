// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlanetView, hasPlanetArt } from "@/components/express/world/art/PlanetView";

describe("PlanetView", () => {
  it("draws the live SVG for the focused planet", () => {
    const { container } = render(<PlanetView planetId="hsk-3" className="live" />);
    expect(container.querySelector("svg[data-planet-art='jade-harbour'].live")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows the pre-rendered WebP, hidden from assistive tech, when still", () => {
    const { container } = render(<PlanetView planetId="hsk-5" still className="thumb" />);
    const image = container.querySelector("img");
    expect(image?.getAttribute("src")).toBe("/planets/hsk-5.webp");
    expect(image?.getAttribute("alt")).toBe("");
    expect(image?.getAttribute("aria-hidden")).toBe("true");
    expect(image?.className).toBe("thumb");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("knows the six drawn planets and returns nothing for others", () => {
    for (const n of [1, 2, 3, 4, 5, 6]) expect(hasPlanetArt(`hsk-${n}`)).toBe(true);
    expect(hasPlanetArt("hsk-7")).toBe(false);
    expect(render(<PlanetView planetId="hsk-7" />).container.firstChild).toBeNull();
  });
});
