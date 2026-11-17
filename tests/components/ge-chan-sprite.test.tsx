// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GeChanSprite } from "@/components/express/world/art/ge-chan/GeChanSprite";

describe("GeChanSprite", () => {
  afterEach(cleanup);

  it("is decorative by default and an image when labelled", () => {
    const { container, rerender } = render(<GeChanSprite />);
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("role")).toBeNull();
    rerender(<GeChanSprite label="Ge-chan cheering" />);
    expect(svg.getAttribute("role")).toBe("img");
    expect(svg.getAttribute("aria-label")).toBe("Ge-chan cheering");
    expect(svg.getAttribute("aria-hidden")).toBeNull();
  });

  it("changes mood without replacing the drawn parts", () => {
    const { container, rerender } = render(<GeChanSprite mood="neutral" />);
    const svg = container.querySelector("svg")!;
    const figure = svg.querySelector('[data-part="figure"]');
    rerender(<GeChanSprite mood="cheer" />);
    expect(svg.dataset.mood).toBe("cheer");
    expect(svg.querySelector('[data-part="figure"]')).toBe(figure);
  });

  it("gives each night sprite its own rim filter", () => {
    const { container } = render(
      <>
        <GeChanSprite ground="night" />
        <GeChanSprite ground="night" />
        <GeChanSprite ground="paper" />
      </>,
    );
    const [a, b, paper] = Array.from(container.querySelectorAll("svg"));
    const idA = a.querySelector("filter")!.id;
    const idB = b.querySelector("filter")!.id;
    expect(idA).not.toBe(idB);
    expect(a.querySelector('[data-part="figure"]')!.getAttribute("filter")).toBe(`url(#${idA})`);
    expect(a.dataset.ground).toBe("night");
    expect(paper.querySelector("filter")).toBeNull();
  });
});
