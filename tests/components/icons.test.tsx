// @vitest-environment jsdom
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import * as icons from "@/components/icons";
import { Icon, iconNames } from "@/components/layout/Icon";
import type { IconName } from "@/lib/ui/icon-name";

afterEach(cleanup);

// Keep in step with lib/ui/icon-name.ts; the record forces a compile error on drift.
const everyName: Record<IconName, true> = {
  home: true, book: true, pen: true, review: true, settings: true, arrow: true, back: true,
  close: true, search: true, filters: true, previous: true, next: true, express: true, quiz: true,
  wordlist: true, grammar: true,
};

describe("IconBase", () => {
  it("renders a 24 grid, 22px, decorative icon by default", () => {
    const { container } = render(<icons.IconBase icon="test"><path d="M0 0" /></icons.IconBase>);
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(svg.getAttribute("width")).toBe("22");
    expect(svg.getAttribute("height")).toBe("22");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("stroke")).toBe("currentColor");
    expect(svg.getAttribute("stroke-width")).toBe("2");
    expect(svg.getAttribute("stroke-linecap")).toBe("round");
    expect(svg.getAttribute("fill")).toBe("none");
  });

  it("accepts size, className and labels", () => {
    const { container } = render(<icons.CheckIcon size={12} className="x" aria-label="Done" />);
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("width")).toBe("12");
    expect(svg.getAttribute("class")).toBe("x");
    expect(svg.getAttribute("aria-hidden")).toBeNull();
    expect(svg.getAttribute("role")).toBe("img");
  });
});

describe("icon set", () => {
  const components = Object.entries(icons).filter(
    (entry): entry is [string, (props: icons.IconProps) => React.JSX.Element] => entry[0].endsWith("Icon"),
  );

  it("draws at most one accent shape per icon, and none on bare strokes like arrows", () => {
    for (const [name, Component] of components) {
      const { container } = render(<Component />);
      const accents = container.querySelectorAll('[fill="var(--icon-accent)"]');
      expect(accents.length, name).toBeLessThanOrEqual(1);
      if (/^(Arrow|Chevron)/.test(name)) expect(accents.length, name).toBe(0);
      for (const accent of accents) expect(accent.getAttribute("stroke"), name).toBe("none");
      cleanup();
    }
  });

  it("has a gesture entry point (data-icon) matching every file", () => {
    const files = readdirSync("components/icons").filter((file) => file.endsWith("Icon.tsx"));
    expect(components.length).toBe(files.length);
    const css = readFileSync("components/icons/icons.css", "utf8");
    for (const [name, Component] of components) {
      const { container } = render(<Component />);
      expect(container.querySelector("svg")!.getAttribute("data-icon"), name).toBeTruthy();
      cleanup();
    }
    expect(css).toContain('data-celebrations="off"');
  });

  it("renders SettingsIcon as a geared wheel with one punched accent and open axle bore", () => {
    const { container } = render(<icons.SettingsIcon size={16} />);
    const svg = container.querySelector('svg[data-icon="settings"]')!;
    expect(svg).toBeTruthy();
    expect(svg.getAttribute("width")).toBe("16");
    expect(svg.getAttribute("height")).toBe("16");
    const gear = svg.querySelector('g[data-part="gear"]')!;
    expect(gear).toBeTruthy();
    const accent = gear.querySelector('path[fill="var(--icon-accent)"]')!;
    expect(accent.getAttribute("stroke")).toBe("none");
    expect(accent.getAttribute("fill-rule")).toBe("evenodd");
    const strokedPaths = [...gear.querySelectorAll("path")].filter(
      (node) => node.getAttribute("fill") !== "var(--icon-accent)",
    );
    expect(strokedPaths).toHaveLength(1);
    expect(strokedPaths[0]?.getAttribute("d")?.trim().endsWith("Z")).toBe(true);
    expect(gear.querySelector('circle[cx="12"][cy="12"]')).toBeTruthy();
  });
});

describe("Icon", () => {
  it("maps every IconName to a drawing", () => {
    expect([...iconNames].sort()).toEqual(Object.keys(everyName).sort());
    for (const name of iconNames) {
      const { container } = render(<Icon name={name} />);
      const svg = container.querySelector("svg")!;
      expect(svg, name).not.toBeNull();
      expect(svg.getAttribute("width")).toBe("22");
      expect(svg.getAttribute("aria-hidden")).toBe("true");
      cleanup();
    }
  });

  it("forwards size and class", () => {
    const { container } = render(<Icon name="next" size={20} className="c" />);
    expect(container.querySelector("svg")!.getAttribute("width")).toBe("20");
    expect(container.querySelector("svg")!.getAttribute("class")).toBe("c");
  });
});
