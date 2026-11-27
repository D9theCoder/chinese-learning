import { describe, expect, it } from "vitest";
import { DESKTOP_MAP, insideOutline, PHONE_MAP, provinceMap, type MapPoint, type ProvinceLayout } from "@/lib/express/world/province-map";

/** Back to px, so distances mean something. */
const px = (layout: ProvinceLayout, width: number) => {
  const to = (p: MapPoint) => ({ x: (p.x / 100) * width, y: p.y });
  return { capitals: layout.capitals.map(to), provinces: layout.provinces.map((o) => o.map(to)), coast: layout.coast.map(to) };
};

const key = (a: MapPoint, b: MapPoint) => `${a.x},${a.y}>${b.x},${b.y}`;
const segments = (outline: readonly MapPoint[]) => outline.map((p, i) => key(p, outline[(i + 1) % outline.length]));
const reversed = (outline: readonly MapPoint[]) => outline.map((p, i) => key(outline[(i + 1) % outline.length], p));

const cases = [
  { count: 15, width: 390, desktop: false },
  { count: 15, width: 360, desktop: false },
  { count: 7, width: 390, desktop: false },
  { count: 14, width: 390, desktop: false },
  { count: 16, width: 390, desktop: false },
  { count: 15, width: 545, desktop: false },
  { count: 15, width: 565, desktop: false },
  { count: 15, width: 620, desktop: false },
  { count: 15, width: 640, desktop: false },
  { count: 15, width: 820, desktop: false },
  { count: 15, width: 1236, height: 900, desktop: true },
  { count: 15, width: 1076, height: 720, desktop: true },
  { count: 14, width: 1076, height: 900, desktop: true },
  { count: 16, width: 836, height: 760, desktop: true },
  { count: 7, width: 1236, height: 900, desktop: true },
];

describe("provinceMap", () => {
  it("is the same map every time", () => {
    expect(provinceMap({ count: 15, width: 390, desktop: false, seed: "hsk-1" })).toEqual(
      provinceMap({ count: 15, width: 390, desktop: false, seed: "hsk-1" }),
    );
    expect(provinceMap({ count: 15, width: 390, desktop: false, seed: "hsk-1" })).not.toEqual(
      provinceMap({ count: 15, width: 390, desktop: false, seed: "hsk-2" }),
    );
  });

  for (const options of cases.flatMap((entry) => ["hsk-1", "hsk-2", "hsk-3"].map((seed) => ({ ...entry, seed })))) {
    const label = `${options.count} provinces at ${options.width}px (${options.desktop ? "desktop" : "phone"}, ${options.seed})`;
    describe(label, () => {
      const layout = provinceMap(options);
      const map = px(layout, options.width);

      it("has one capital and one province per region, each capital inside its own province", () => {
        expect(map.capitals).toHaveLength(options.count);
        expect(map.provinces).toHaveLength(options.count);
        map.capitals.forEach((capital, i) => {
          expect(insideOutline(capital, map.provinces[i]), `capital ${i + 1}`).toBe(true);
          map.provinces.forEach((other, j) => {
            if (j !== i) expect(insideOutline(capital, other), `capital ${i + 1} in province ${j + 1}`).toBe(false);
          });
        });
      });

      it("shares every border point for point, and the rest is coast", () => {
        const coast = new Set(segments(layout.coast));
        layout.provinces.forEach((outline, i) => {
          const others = new Set(layout.provinces.flatMap((other, j) => (j === i ? [] : reversed(other))));
          for (const segment of segments(outline)) {
            expect(others.has(segment) || coast.has(segment), `province ${i + 1}: ${segment}`).toBe(true);
          }
        });
      });

      it("joins each province to the next by a shared border", () => {
        for (let i = 0; i + 1 < options.count; i++) {
          const next = new Set(reversed(layout.provinces[i + 1]));
          expect(segments(layout.provinces[i]).some((segment) => next.has(segment)), `${i + 1} and ${i + 2}`).toBe(true);
        }
      });

      // On a phone under 640px, plaques by the coast lean inward; from 640px they sit centred (ProvinceMap).
      const plaques = map.capitals.map((capital, i) => {
        const percent = layout.capitals[i].x;
        const centred = options.desktop || options.width >= 545 || (percent >= 30 && percent <= 70);
        const lean = centred ? -64 : percent < 30 ? -34 : -94;
        return { x0: capital.x + lean, x1: capital.x + lean + 128, y0: capital.y + 22, y1: capital.y + 76 };
      });

      // Later provinces draw over earlier ones, so a plaque can only hide an earlier capital's badge.
      it("never puts a plaque over an earlier capital's badge", () => {
        map.capitals.forEach((capital, i) => {
          const plaque = plaques[i];
          map.capitals.forEach((other, j) => {
            if (j >= i) return;
            const badge = { x0: other.x - 20, x1: other.x + 20, y0: other.y - 14, y1: other.y + 14 };
            const hit = plaque.x0 < badge.x1 && plaque.x1 > badge.x0 && plaque.y0 < badge.y1 && plaque.y1 > badge.y0;
            expect(hit, `plaque ${i + 1} over badge ${j + 1}`).toBe(false);
          });
        });
      });

      // Every province is named from a 640px screen up (ProvinceMap); beside the sidebar that appears at
      // 760px, the map itself is only 545px wide.
      if (options.desktop || options.width >= 545) {
        it("keeps every name plaque on the screen", () => {
          for (const plaque of plaques) {
            expect(plaque.x0).toBeGreaterThanOrEqual(0);
            expect(plaque.x1).toBeLessThanOrEqual(options.width);
          }
        });

        it("keeps every name plaque clear of the others", () => {
          plaques.forEach((one, i) =>
            plaques.forEach((other, j) => {
              if (j <= i) return;
              const hit = one.x0 < other.x1 && one.x1 > other.x0 && one.y0 < other.y1 && one.y1 > other.y0;
              expect(hit, `plaques ${i + 1} and ${j + 1}`).toBe(false);
            }),
          );
        });
      }

      it("keeps capitals apart and the bottom clear for Continue", () => {
        for (let i = 0; i < map.capitals.length; i++) {
          for (let j = i + 1; j < map.capitals.length; j++) {
            const gap = Math.hypot(map.capitals[i].x - map.capitals[j].x, map.capitals[i].y - map.capitals[j].y);
            expect(gap, `${i + 1} to ${j + 1}`).toBeGreaterThanOrEqual(60);
          }
        }
        const lowest = Math.max(...map.coast.map((p) => p.y));
        const reserve = options.desktop ? DESKTOP_MAP.bottom : PHONE_MAP.bottom;
        // The island may reach a little way into the strip, never under the card.
        expect(lowest).toBeLessThanOrEqual(layout.height - reserve + 40);
        for (const p of map.coast) {
          expect(p.x).toBeGreaterThanOrEqual(0);
          expect(p.x).toBeLessThanOrEqual(options.width);
          expect(p.y).toBeGreaterThanOrEqual(0);
        }
      });
    });
  }

  it("fits the desktop map to the screen height, and scrolls a phone's", () => {
    expect(provinceMap({ count: 15, width: 1236, height: 900, desktop: true }).height).toBe(900);
    const phone = provinceMap({ count: 15, width: 390, desktop: false });
    expect(phone.height).toBe(PHONE_MAP.top + 5 * PHONE_MAP.row + PHONE_MAP.bottom);
  });
});
