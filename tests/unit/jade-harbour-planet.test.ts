import { describe, expect, it } from "vitest";
import { jadeHarbourInner } from "@/components/express/world/art/planets/hsk-3/parts";

const ids = (markup: string) => [...markup.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
const refs = (markup: string) => [...markup.matchAll(/(?:url\(#|href="#)([^)"]+)/g)].map((match) => match[1]);

describe("Jade Harbour planet", () => {
  it("prefixes every id, leaving no bare P- placeholder", () => {
    const markup = jadeHarbourInner("one");
    expect(markup).not.toMatch(/\bP-/);
    expect(ids(markup).length).toBeGreaterThan(0);
    for (const id of ids(markup)) expect(id).toMatch(/^one-/);
    for (const name of ["clip", "sea", "terrain", "landmass", "veil", "streaks", "cirrustile", "lat", "bronze", "halo", "beam"]) {
      expect(ids(markup)).toContain(`one-${name}`);
    }
  });

  it("only references ids it defines", () => {
    const markup = jadeHarbourInner("one");
    const defined = new Set(ids(markup));
    for (const ref of refs(markup)) expect(defined, ref).toContain(ref);
  });

  it("gives two instances no shared ids", () => {
    const a = new Set(ids(jadeHarbourInner("one")));
    for (const id of ids(jadeHarbourInner("two"))) expect(a.has(id), id).toBe(false);
  });

  it("paints the layers in order and names the moving parts", () => {
    const markup = jadeHarbourInner("one");
    const order = ['data-side="back"', 'data-part="atmosphere"', 'data-part="sphere"', 'data-part="hatch"', 'data-part="land"', 'data-part="cirrus"', 'data-part="shade"', 'data-part="lamps"', 'data-side="front"'];
    const at = order.map((part) => markup.indexOf(part));
    expect(at.every((index) => index >= 0)).toBe(true);
    expect([...at].sort((x, y) => x - y)).toEqual(at);
    expect(markup.match(/data-part="lamp"/g)).toHaveLength(10);
    expect(markup.match(/data-part="cirrus-drift"/g)).toHaveLength(1);
    expect(markup.match(/data-part="ring-ticks"/g)).toHaveLength(2);
  });
});
