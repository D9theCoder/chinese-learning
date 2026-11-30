/**
 * A planet's landing as a map of one invented country (owner, 2026-11-27:
 * "it shows a map, like provinces within a nation"): each region is a
 * province, its capital the link, and a road joins the capitals in order.
 *
 * Pure layout, shared by the HTML links, the flat drawing and the world
 * stage's painted map. Capitals sit on a snake through a grid, region 1 at the
 * bottom left; provinces are the capitals' Voronoi cells clipped to a rounded
 * island; borders wobble, keyed by edge so neighbours share every point; the
 * coast swells into bays and capes along one continuous field. Output x is a
 * percent of the width and y is px from the top, like the region trail.
 */

export type MapPoint = { x: number; y: number };

export type ProvinceLayout = {
  /** Total height in px. */
  height: number;
  /** One per region, in order: where its link and the painted capital stand. */
  capitals: MapPoint[];
  /** One closed outline per region (the last point joins the first). */
  provinces: MapPoint[][];
  /** The island's outline. */
  coast: MapPoint[];
};

export type ProvinceMapOptions = {
  count: number;
  /** The map's width in px; the outline is laid out for it, then stored in percent. */
  width: number;
  /** Desktop: the height available, so the map fits the screen. Phone maps scroll. */
  height?: number;
  desktop: boolean;
  seed?: string;
};

/** Phone: rows of three that scroll; the bottom stays sea under Continue. */
export const PHONE_MAP = { columns: 3, top: 36, row: 136, bottom: 250, side: 22, land: 58, corner: 70, coast: 15, border: 8 } as const;
/** Desktop: rows of five that fit the screen; the bottom strip is sea under Continue. */
export const DESKTOP_MAP = { columns: 5, top: 136, row: { min: 110, max: 210 }, bottom: 250, inset: 0.1, land: 80, corner: 150, coast: 34, border: 14 } as const;

/** How far below a capital its plaque reaches, plus half a badge: the least gap between rows. */
export const PLAQUE_CLEARANCE = 92;
/** A name plaque's width (`w-32`, 128px) plus a gap: the least distance between capitals in a row. */
export const PLAQUE_ROOM = 140;

export function provinceMap({ count, width, height, desktop, seed = "map" }: ProvinceMapOptions): ProvinceLayout {
  const random = seeded(`${seed}:${desktop ? "d" : "p"}:${count}`);
  const columns = Math.max(1, Math.min(desktop ? DESKTOP_MAP.columns : PHONE_MAP.columns, count));
  const rows = Math.max(1, Math.ceil(count / columns));
  const top = desktop ? DESKTOP_MAP.top : PHONE_MAP.top;
  const bottom = desktop ? DESKTOP_MAP.bottom : PHONE_MAP.bottom;
  const row = desktop
    ? clamp(((height ?? 0) - top - bottom) / rows, DESKTOP_MAP.row.min, DESKTOP_MAP.row.max)
    : PHONE_MAP.row;
  const total = desktop ? Math.max(height ?? 0, top + rows * row + bottom) : top + rows * row + bottom;
  // A narrow desktop gives the capitals more of its width, so the plaques in a row never touch.
  const inset = Math.max(0.03, Math.min(DESKTOP_MAP.inset, (1 - (DESKTOP_MAP.columns * PLAQUE_ROOM) / width) / 2));
  const left = desktop ? width * inset : PHONE_MAP.side;
  const span = desktop ? width * (1 - 2 * inset) : width - 2 * PHONE_MAP.side;
  const cell = span / columns;
  // How far capitals stray from their slots. A desktop names every province, so neighbours in a row stay
  // a plaque apart. A wide phone layout (a tablet) strays no further than a phone's: with rows only 136px
  // apart, wider swings would cut provinces in a row off from each other.
  const reach = desktop ? cell : Math.min(cell, PHONE_MAP.row);
  // Wherever plaques fit side by side (every desktop; a phone layout from a tablet's 545px map up),
  // capitals in a row stay a plaque apart. A narrower phone names one province, so it may sway freely.
  const sway = desktop || cell >= PLAQUE_ROOM ? Math.max(0, Math.min(0.3 * reach, cell - PLAQUE_ROOM)) : 0.3 * reach;

  // Capitals: a snake through the rows, from the bottom left up.
  const capitals: MapPoint[] = [];
  for (let r = 0; r < rows; r++) {
    const inRow = Math.min(columns, count - r * columns);
    const y = top + (rows - 1 - r + 0.5) * row;
    for (let k = 0; k < inRow; k++) {
      // A short last row starts where the snake turns, so each province still borders the next.
      const slot = r % 2 === 0 ? k : columns - 1 - k;
      // Rows sit offset like bricks, so provinces come out six-sided rather than square.
      const brick = (r % 2 === 0 ? -0.17 : 0.17) * reach;
      capitals.push({
        x: left + (slot + 0.5) * cell + brick + (random() - 0.5) * sway,
        // A plaque (76px below its capital) must never cover a badge: on a desktop the jitter stays
        // under the gap to the next row; on a phone, where neighbours in a row are close, rows stay level.
        y: y + (random() - 0.5) * 2 * (desktop ? Math.min(0.18 * row, Math.max(0, (row - PLAQUE_CLEARANCE) / 2)) : 4),
      });
    }
  }

  // The island: a rounded box around the capitals.
  const margin = desktop ? DESKTOP_MAP.land : PHONE_MAP.land;
  const xs = capitals.map((p) => p.x);
  const ys = capitals.map((p) => p.y);
  const box = {
    x0: desktop ? Math.min(...xs) - margin : Math.max(6, Math.min(...xs) - margin),
    x1: desktop ? Math.max(...xs) + margin : Math.min(width - 6, Math.max(...xs) + margin),
    y0: Math.min(...ys) - margin * 0.9,
    y1: Math.max(...ys) + margin * 0.9,
  };
  const land = roundedBox(box, desktop ? DESKTOP_MAP.corner : PHONE_MAP.corner);

  // Voronoi cells clipped to the island; each is convex and shares exact corners after snapping.
  const cells = capitals.map((site, i) => {
    let polygon = land;
    capitals.forEach((other, j) => {
      if (j !== i) polygon = clipHalfPlane(polygon, site, other);
    });
    return polygon;
  });

  const vertices: MapPoint[] = [];
  const idOf = (p: MapPoint) => {
    const found = vertices.findIndex((v) => Math.abs(v.x - p.x) < 0.75 && Math.abs(v.y - p.y) < 0.75);
    if (found >= 0) return found;
    vertices.push({ x: p.x, y: p.y });
    return vertices.length - 1;
  };
  const cellIds = cells.map((cell) => {
    const ids = cell.map(idOf);
    return ids.filter((id, k) => id !== ids[(k + 1) % ids.length]);
  });

  // Which edges are coast: no other capital is as near as this one along the whole edge. (Testing
  // only the midpoint misreads a tiny coast edge beside a corner where three provinces meet.)
  const coastEdge = (i: number, a: number, b: number) => {
    const along = [vertices[a], mid(vertices[a], vertices[b]), vertices[b]];
    return !capitals.some((other, j) => j !== i && along.every((p) => Math.abs(dist(p, other) - dist(p, capitals[i])) < 0.6));
  };

  // The coast swells in and out along one field around the island's centre.
  const centre = { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 };
  const half = { x: (box.x1 - box.x0) / 2, y: (box.y1 - box.y0) / 2 };
  const phases = Array.from({ length: 4 }, () => random() * Math.PI * 2);
  const coastAmp = desktop ? DESKTOP_MAP.coast : PHONE_MAP.coast;
  const swell = (p: MapPoint): MapPoint => {
    const dx = (p.x - centre.x) / half.x;
    const dy = (p.y - centre.y) / half.y;
    const theta = Math.atan2(dy, dx);
    const amount =
      coastAmp *
      (0.5 * Math.sin(2 * theta + phases[0]) +
        0.45 * Math.sin(3 * theta + phases[1]) +
        0.3 * Math.sin(5 * theta + phases[2]) +
        0.16 * Math.sin(9 * theta + phases[3]));
    // The outward normal of a squarish box: nearly straight out of each side.
    const nx = Math.sign(dx) * Math.abs(dx) ** 3 / half.x;
    const ny = Math.sign(dy) * Math.abs(dy) ** 3 / half.y;
    const length = Math.hypot(nx, ny) || 1;
    // Never past the screen's sides or into the strip under Continue.
    return {
      x: clamp(p.x + (nx / length) * amount, 4, width - 4),
      y: clamp(p.y + (ny / length) * amount, 4, total - bottom + 36),
    };
  };
  const onCoast = new Set<number>();
  cellIds.forEach((ids, i) =>
    ids.forEach((a, k) => {
      const b = ids[(k + 1) % ids.length];
      if (!coastEdge(i, a, b)) return;
      onCoast.add(a);
      onCoast.add(b);
    }),
  );
  const moved = vertices.map((v, id) => (onCoast.has(id) ? swell(v) : v));

  // Edge outlines, made once per edge and walked either way.
  const borderAmp = desktop ? DESKTOP_MAP.border : PHONE_MAP.border;
  const edges = new Map<string, MapPoint[]>();
  const edgeLine = (a: number, b: number, coast: boolean): MapPoint[] => {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const key = `${lo}-${hi}`;
    let line = edges.get(key);
    if (!line) {
      const p = moved[lo];
      const q = moved[hi];
      if (coast) {
        // Straight in the box, then out along the field point by point.
        const from = vertices[lo];
        const to = vertices[hi];
        const steps = Math.max(1, Math.ceil(dist(from, to) / 12));
        line = Array.from({ length: steps + 1 }, (_, s) => (s === 0 ? p : s === steps ? q : swell(lerp(from, to, s / steps))));
      } else {
        const local = seeded(`${seed}:${key}`);
        const phase = local() * Math.PI * 2;
        const phase2 = local() * Math.PI * 2;
        const length = dist(p, q);
        const steps = Math.max(1, Math.ceil(length / 15));
        const nx = -(q.y - p.y) / (length || 1);
        const ny = (q.x - p.x) / (length || 1);
        line = Array.from({ length: steps + 1 }, (_, s) => {
          const t = s / steps;
          const at = lerp(p, q, t);
          const wobble = borderAmp * Math.sin(Math.PI * t) * (0.7 * Math.sin(2 * Math.PI * t + phase) + 0.3 * Math.sin(4.6 * Math.PI * t + phase2));
          return { x: at.x + nx * wobble, y: at.y + ny * wobble };
        });
      }
      edges.set(key, line);
    }
    return a === lo ? line : [...line].reverse();
  };

  const provinces = cellIds.map((ids, i) => {
    const outline: MapPoint[] = [];
    ids.forEach((a, k) => {
      const b = ids[(k + 1) % ids.length];
      outline.push(...edgeLine(a, b, coastEdge(i, a, b)).slice(0, -1));
    });
    return outline;
  });

  // The coast: every outline segment no other province shares, chained end to start.
  const pointKey = (p: MapPoint) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`;
  const segments = provinces.flatMap((outline) => outline.map((p, k) => [p, outline[(k + 1) % outline.length]] as const));
  const shared = new Set(segments.map(([p, q]) => `${pointKey(p)}>${pointKey(q)}`));
  const byStart = new Map<string, readonly [MapPoint, MapPoint]>();
  for (const segment of segments) {
    const [p, q] = segment;
    if (!shared.has(`${pointKey(q)}>${pointKey(p)}`)) byStart.set(pointKey(p), segment);
  }
  const coast: MapPoint[] = [];
  const first = byStart.values().next().value;
  if (first) {
    let segment: readonly [MapPoint, MapPoint] | undefined = first;
    for (let guard = 0; segment && guard <= byStart.size; guard++) {
      coast.push(segment[0]);
      segment = byStart.get(pointKey(segment[1]));
      if (segment === first) break;
    }
  }

  const percent = (p: MapPoint): MapPoint => ({ x: round((p.x / width) * 100), y: round(p.y) });
  return {
    height: Math.round(total),
    capitals: capitals.map(percent),
    provinces: provinces.map((outline) => outline.map(percent)),
    coast: coast.map(percent),
  };
}

/** An SVG path of a closed outline, in the outline's own units. */
export function outlinePath(points: readonly MapPoint[]): string {
  if (!points.length) return "";
  return `M${points.map((p) => `${p.x} ${p.y}`).join("L")}Z`;
}

/** True when the point is inside the closed outline (even-odd). */
export function insideOutline(point: MapPoint, outline: readonly MapPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i];
    const b = outline[j];
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function roundedBox(box: { x0: number; y0: number; x1: number; y1: number }, radius: number): MapPoint[] {
  const r = Math.min(radius, (box.x1 - box.x0) / 2 - 1, (box.y1 - box.y0) / 2 - 1);
  const corners = [
    { x: box.x1 - r, y: box.y1 - r, from: 0 },
    { x: box.x0 + r, y: box.y1 - r, from: Math.PI / 2 },
    { x: box.x0 + r, y: box.y0 + r, from: Math.PI },
    { x: box.x1 - r, y: box.y0 + r, from: (3 * Math.PI) / 2 },
  ];
  const points: MapPoint[] = [];
  for (const corner of corners) {
    for (let s = 0; s <= 6; s++) {
      const angle = corner.from + (s / 6) * (Math.PI / 2);
      points.push({ x: corner.x + Math.cos(angle) * r, y: corner.y + Math.sin(angle) * r });
    }
  }
  return points;
}

/** Keeps the part of a convex polygon nearer `site` than `other` (Sutherland-Hodgman). */
function clipHalfPlane(polygon: MapPoint[], site: MapPoint, other: MapPoint): MapPoint[] {
  const m = mid(site, other);
  const n = { x: other.x - site.x, y: other.y - site.y };
  const side = (p: MapPoint) => (p.x - m.x) * n.x + (p.y - m.y) * n.y;
  const out: MapPoint[] = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const sa = side(a);
    const sb = side(b);
    if (sa <= 0) out.push(a);
    if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) out.push(lerp(a, b, sa / (sa - sb)));
  }
  return out;
}

const mid = (a: MapPoint, b: MapPoint): MapPoint => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const lerp = (a: MapPoint, b: MapPoint, t: number): MapPoint => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const dist = (a: MapPoint, b: MapPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));
const round = (value: number) => Math.round(value * 100) / 100;

/** A small seeded generator (mulberry32 over an FNV-1a hash of the seed). */
function seeded(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
