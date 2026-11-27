// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlanetGlobe, PlanetStill } from "@/components/express/world/art/PlanetGlobe";
import { currentAnchors, onAnchorsChange, setGlobeFailed, setStageStatus } from "@/components/express/world/stage/planet-anchors";

afterEach(() => act(() => setStageStatus("none")));

describe("PlanetGlobe", () => {
  it("places an anchor for the stage and keeps its spec current", () => {
    const changes = vi.fn();
    const stop = onAnchorsChange(changes);
    const { container, rerender, unmount } = render(<PlanetGlobe planetId="hsk-2" locked className="globe" />);
    const anchor = container.querySelector<HTMLElement>("[data-planet-globe='hsk-2'].globe");
    expect(anchor?.getAttribute("aria-hidden")).toBe("true");
    expect(currentAnchors().get(anchor!)).toEqual({ planetId: "hsk-2", locked: true, hidden: false });

    rerender(<PlanetGlobe planetId="hsk-2" locked hidden className="globe" />);
    expect(currentAnchors().get(anchor!)?.hidden).toBe(true);
    expect(currentAnchors().size).toBe(1);

    unmount();
    expect(currentAnchors().size).toBe(0);
    expect(changes).toHaveBeenCalled();
    stop();
  });

  it("draws nothing itself while the stage paints, and its still when the stage failed", () => {
    act(() => setStageStatus("ready"));
    const { container } = render(<PlanetGlobe planetId="hsk-1" />);
    expect(container.querySelector("img")).toBeNull();
    act(() => setStageStatus("failed"));
    const still = container.querySelector("img");
    expect(still?.getAttribute("src")).toBe("/world/planets/hsk-1-still.webp");
    expect(still?.getAttribute("alt")).toBe("");
  });

  it("stands its still in while its surface map cannot load, and hands back to the globe once it does", () => {
    act(() => setStageStatus("ready"));
    const { container } = render(<PlanetGlobe planetId="hsk-3" />);
    expect(container.querySelector("img")).toBeNull();
    act(() => setGlobeFailed("hsk-3", true));
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/world/planets/hsk-3-still.webp");
    act(() => setGlobeFailed("hsk-3", false));
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows a planet's still as a thumbnail", () => {
    const { container } = render(<PlanetStill planetId="hsk-6" className="thumb" />);
    expect(container.querySelector("img.thumb")?.getAttribute("src")).toBe("/world/planets/hsk-6-still.webp");
  });
});
