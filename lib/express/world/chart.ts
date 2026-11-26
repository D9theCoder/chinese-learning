/**
 * The star chart's two compositions (docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-02-world-build.md §4):
 * planets sit on fine gold orbits, the current planet in its frame and the
 * others as dormant discs. Coordinates are in each stage's own box (portrait
 * 390 by 772, landscape 1075 by 800, the approved comp's content areas); the
 * component draws them as percentages so the whole picture scales together.
 */
export type ChartSlot = {
  /** Centre of the planet, in stage units. */
  x: number;
  y: number;
  /** Diameter of the planet disc itself (the control), in stage units. */
  size: number;
};

export type ChartLayout = {
  width: number;
  height: number;
  orbits: { cx: number; cy: number; radii: readonly number[]; opacities: readonly number[] };
  /** Slot 0 holds the current planet; the rest hold the other planets in HSK order. */
  slots: readonly ChartSlot[];
  /** Width of the armillary frame box around the current planet, in stage units. */
  frame: number;
};

export const portraitChart: ChartLayout = {
  width: 390,
  height: 772,
  orbits: { cx: -140, cy: 430, radii: [240, 340, 430, 480], opacities: [0.32, 0.28, 0.34, 0.22] },
  slots: [
    { x: 232, y: 215, size: 144 },
    { x: 99, y: 410, size: 52 },
    { x: 280, y: 520, size: 52 },
    { x: 166, y: 596, size: 52 },
    { x: 316, y: 632, size: 52 },
    { x: 56, y: 662, size: 52 },
  ],
  frame: 200,
};

export const landscapeChart: ChartLayout = {
  width: 1075,
  height: 800,
  orbits: { cx: -300, cy: 400, radii: [520, 640, 760, 880, 1000, 1120], opacities: [0.34, 0.26, 0.26, 0.22, 0.2, 0.18] },
  slots: [
    { x: 220, y: 400, size: 172 },
    { x: 380, y: 230, size: 64 },
    { x: 443, y: 560, size: 64 },
    { x: 574, y: 300, size: 64 },
    { x: 693, y: 520, size: 64 },
    { x: 818, y: 340, size: 64 },
  ],
  frame: 240,
};

export type ChartPlanet = { id: string; hskLevel: number };

/**
 * Which slot each planet takes: the current planet in slot 0, the others in
 * HSK order after it. Planets beyond the layout's slots are dropped.
 */
export function assignSlots<T extends ChartPlanet>(planets: readonly T[], currentId: string | null, slotCount: number): { planet: T; slot: number }[] {
  const ordered = [...planets].sort((a, b) => a.hskLevel - b.hskLevel);
  const current = ordered.find((planet) => planet.id === currentId);
  const rest = ordered.filter((planet) => planet !== current);
  return [...(current ? [current] : []), ...rest].slice(0, slotCount).map((planet, slot) => ({ planet, slot }));
}

/** A stage coordinate as a percent of the stage's width or height. */
export const pct = (value: number, of: number) => `${Math.round((value / of) * 10000) / 100}%`;
