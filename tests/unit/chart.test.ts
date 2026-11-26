import { describe, expect, it } from "vitest";
import { assignSlots, landscapeChart, pct, portraitChart } from "@/lib/express/world/chart";

const planets = [1, 2, 3, 4, 5, 6].map((level) => ({ id: `hsk-${level}`, hskLevel: level }));

describe("star chart slots", () => {
  it("puts the current planet first and the others after it in HSK order", () => {
    const placed = assignSlots([...planets].reverse(), "hsk-1", 6);
    expect(placed.map((entry) => entry.planet.id)).toEqual(["hsk-1", "hsk-2", "hsk-3", "hsk-4", "hsk-5", "hsk-6"]);
    expect(placed.map((entry) => entry.slot)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("still orders the rest when another planet is current", () => {
    expect(assignSlots(planets, "hsk-3", 6).map((entry) => entry.planet.id)).toEqual(["hsk-3", "hsk-1", "hsk-2", "hsk-4", "hsk-5", "hsk-6"]);
  });

  it("drops planets beyond the layout and copes with no current planet", () => {
    expect(assignSlots(planets, null, 4).map((entry) => entry.planet.id)).toEqual(["hsk-1", "hsk-2", "hsk-3", "hsk-4"]);
  });
});

describe("star chart layouts", () => {
  it.each([["portrait", portraitChart], ["landscape", landscapeChart]] as const)("%s keeps every planet inside its stage", (_, layout) => {
    expect(layout.slots).toHaveLength(6);
    for (const slot of layout.slots) {
      expect(slot.x - slot.size / 2).toBeGreaterThanOrEqual(0);
      expect(slot.x + slot.size / 2).toBeLessThanOrEqual(layout.width);
      expect(slot.y - slot.size / 2).toBeGreaterThanOrEqual(0);
      expect(slot.y + slot.size / 2).toBeLessThanOrEqual(layout.height);
    }
    expect(layout.orbits.radii).toHaveLength(layout.orbits.opacities.length);
  });

  it("leaves vertical room below every portrait planet for its two-line label", () => {
    for (const slot of portraitChart.slots) {
      const labelTop = slot.y + slot.size / 2 + 6;
      expect(portraitChart.height - labelTop).toBeGreaterThanOrEqual(70);
    }
  });

  it("converts stage units to percents", () => {
    expect(pct(195, 390)).toBe("50%");
    expect(pct(1, 3)).toBe("33.33%");
  });
});
