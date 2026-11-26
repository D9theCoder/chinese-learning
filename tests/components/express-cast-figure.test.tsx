// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { CastFigure } from "@/components/express/world/cast/CastFigure";
import { geChanForClear, geChanForPractice } from "@/lib/express/world/ge-chan-pose";
import { currentFigureAnchors, setFigurePainted } from "@/components/express/world/stage/planet-anchors";

afterEach(() => cleanup());

const anchorElement = () => [...currentFigureAnchors().keys()][0];

describe("CastFigure", () => {
  it("uses Ge-chan's mood stills for cheer and worried fallback images", () => {
    const { container, rerender } = render(<CastFigure castId="ge-chan" mood="neutral" />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/world/cast/ge-chan-full.webp");

    rerender(<CastFigure castId="ge-chan" mood="cheer" />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/world/cast/ge-chan-full-cheer.webp");

    rerender(<CastFigure castId="ge-chan" mood="worried" />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/world/cast/ge-chan-full-worried.webp");

    rerender(<CastFigure castId="ge-chan" variant="bust" mood="cheer" />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/world/cast/ge-chan-bust.webp");
  });

  it("registers a live figure anchor and hides its still once the world stage paints it", () => {
    const { container, rerender, unmount } = render(
      <CastFigure castId="ge-chan" mood="cheer" live={geChanForClear(3)} />,
    );
    const fig = container.querySelector('[data-cast="ge-chan"]')!;
    expect(currentFigureAnchors().size).toBe(1);
    expect(currentFigureAnchors().get(anchorElement())).toEqual({
      castId: "ge-chan",
      clip: "cheer",
      eyes: "eye-happy",
      mouth: "mouth-open",
      blink: false,
      talk: undefined,
    });
    expect(container.querySelector("img")).toBeTruthy();

    act(() => setFigurePainted(anchorElement(), true));
    expect(container.querySelector("img")).toBeNull();
    expect(fig.hasAttribute("data-painted")).toBe(true);

    rerender(<CastFigure castId="ge-chan" mood="worried" live={geChanForPractice("worried")} />);
    expect(currentFigureAnchors().get(anchorElement())?.clip).toBe("worried");

    act(() => setFigurePainted(anchorElement(), false));
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/world/cast/ge-chan-full-worried.webp");

    unmount();
    expect(currentFigureAnchors().size).toBe(0);
  });
});
