import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BrushRing } from "@/components/express/world/art/frames/brush-ring/BrushRing";
import { BODY, CENTRE, CLEAR_RADIUS, SEAL, SHADE, SHINE, TAIL, sealFontSize, sealOutline, sealText } from "@/components/express/world/art/frames/brush-ring/geometry";

const points = (d: string) =>
  [...d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));
const radius = (p: { x: number; y: number }) => Math.hypot(p.x - CENTRE, p.y - CENTRE);

describe("Brush ring", () => {
  it("keeps every drop of ink clear of the planet and its ring, and inside the box", () => {
    for (const d of [BODY, SHADE, SHINE, ...TAIL]) {
      for (const p of points(d)) {
        expect(radius(p)).toBeGreaterThanOrEqual(CLEAR_RADIUS);
        expect(radius(p)).toBeLessThanOrEqual(200);
      }
    }
  });

  it("stamps the seal on the ring, clear of the planet disc and inside the box", () => {
    const turn = (SEAL.rotate * Math.PI) / 180;
    for (const p of points(sealOutline())) {
      const x = SEAL.x + p.x * Math.cos(turn) - p.y * Math.sin(turn);
      const y = SEAL.y + p.x * Math.sin(turn) + p.y * Math.cos(turn);
      expect(radius({ x, y })).toBeGreaterThan(130);
      expect(Math.max(x, y)).toBeLessThan(400);
    }
  });

  it("writes the HSK level on the seal", () => {
    expect(sealText(1)).toEqual(["一", "级"]);
    expect(sealText(6)).toEqual(["六", "级"]);
    expect(sealText(10)).toEqual(["十", "级"]);
    expect(sealText(12)).toEqual(["十", "二", "级"]);
    expect(sealText(20)).toEqual(["二", "十", "级"]);
    expect(sealText(99)).toEqual(["九", "十", "九", "级"]);
    expect(sealText(0)).toBeNull();
    expect(sealText(100)).toBeNull();
    const markup = renderToStaticMarkup(createElement(BrushRing, { level: 1 }));
    expect(markup).toContain(">一</text>");
    expect(markup).toContain('lang="zh-Hans"');
    expect(renderToStaticMarkup(createElement(BrushRing, { level: 0 }))).not.toContain('data-part="seal"');
  });

  it("fits up to four characters in the seal's height", () => {
    for (const count of [2, 3, 4]) expect(count * sealFontSize(count) * 1.17).toBeLessThanOrEqual(SEAL.height);
    expect(renderToStaticMarkup(createElement(BrushRing, { level: 99 })).match(/<text /g)).toHaveLength(4);
  });

  it("names every part the motion relies on, and rests whole without the glint", () => {
    const markup = renderToStaticMarkup(createElement(BrushRing, { level: 1 }));
    for (const part of ["reveal", "frame", "stroke", "tail", "glint", "seal", "seal-mark"]) {
      expect(markup, part).toContain(`data-part="${part}"`);
    }
    expect(markup).toMatch(/data-part="glint"[^>]*opacity="0"/);
    expect(markup).toContain('aria-hidden="true"');
  });

  it("gives each ring its own mask", () => {
    const one = renderToStaticMarkup(createElement("div", null, createElement(BrushRing, { level: 1 }), createElement(BrushRing, { level: 1 })));
    const ids = [...one.matchAll(/<mask id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(2);
  });

  it("uses only the palette colours", () => {
    const markup = renderToStaticMarkup(createElement(BrushRing, { level: 1 }));
    const colours = new Set([...markup.matchAll(/#[0-9a-fA-F]{6}/g)].map((m) => m[0].toLowerCase()));
    expect([...colours].sort()).toEqual(["#b4872a", "#c8423b", "#e3b54f", "#f4f4f0", "#ffd27a"]);
  });
});
