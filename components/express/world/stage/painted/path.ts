/**
 * The path's ribbon: a smooth curve through the plan's control points, widened
 * in ground space so it foreshortens as the ground does. Pure.
 */
import { SQUASH, type Point } from "./layout";

export type Sample = {
  x: number;
  y: number;
  /** The curve parameter: whole numbers are the control points. */
  t: number;
  /** Distance walked on the ground so far, in px. */
  length: number;
  /** The unit normal in ground space. */
  nx: number;
  ny: number;
};

/** A Catmull-Rom curve through `points`, computed on the ground and projected back. */
export function samplePath(points: readonly Point[], perSegment = 20): Sample[] {
  if (points.length < 2) return [];
  const ground = points.map((p) => ({ x: p.x, y: p.y / SQUASH }));
  const at = (i: number) => {
    if (i < 0) return { x: 2 * ground[0].x - ground[1].x, y: 2 * ground[0].y - ground[1].y };
    const last = ground.length - 1;
    if (i > last) return { x: 2 * ground[last].x - ground[last - 1].x, y: 2 * ground[last].y - ground[last - 1].y };
    return ground[i];
  };
  const out: Sample[] = [];
  let length = 0;
  let before: Point | null = null;
  const segments = points.length - 1;
  for (let i = 0; i <= segments * perSegment; i++) {
    const segment = Math.min(segments - 1, Math.floor(i / perSegment));
    const u = i / perSegment - segment;
    const p0 = at(segment - 1);
    const p1 = at(segment);
    const p2 = at(segment + 1);
    const p3 = at(segment + 2);
    const curve = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
    const slope = (a: number, b: number, c: number, d: number) => 0.5 * (c - a + 2 * (2 * a - 5 * b + 4 * c - d) * u + 3 * (3 * b - a - 3 * c + d) * u * u);
    const x = curve(p0.x, p1.x, p2.x, p3.x);
    const y = curve(p0.y, p1.y, p2.y, p3.y);
    const dx = slope(p0.x, p1.x, p2.x, p3.x);
    const dy = slope(p0.y, p1.y, p2.y, p3.y);
    const norm = Math.hypot(dx, dy) || 1;
    if (before) length += Math.hypot(x - before.x, y - before.y);
    before = { x, y };
    out.push({ x, y: y * SQUASH, t: i / perSegment, length, nx: -dy / norm, ny: dx / norm });
  }
  return out;
}

/** The ribbon's two edges, `half` ground px either side of the curve, as x,y pairs. */
export function ribbonPositions(samples: readonly Sample[], half: number, out = new Float32Array(samples.length * 4)) {
  samples.forEach((s, i) => writePair(out, i, s, half));
  return out;
}

function writePair(out: Float32Array, i: number, s: Pick<Sample, "x" | "y" | "nx" | "ny">, half: number) {
  out[i * 4] = s.x + s.nx * half;
  out[i * 4 + 1] = s.y + s.ny * half * SQUASH;
  out[i * 4 + 2] = s.x - s.nx * half;
  out[i * 4 + 3] = s.y - s.ny * half * SQUASH;
}

/** Texture coordinates: along the ribbon by its ground length, across it between `v0` and `v1`. */
export function ribbonUvs(samples: readonly Sample[], period: number, v0: number, v1: number) {
  const out = new Float32Array(samples.length * 4);
  samples.forEach((s, i) => {
    out[i * 4] = s.length / period;
    out[i * 4 + 1] = v0;
    out[i * 4 + 2] = s.length / period;
    out[i * 4 + 3] = v1;
  });
  return out;
}

export function ribbonIndices(count: number) {
  const out = new Uint32Array(Math.max(0, count - 1) * 6);
  for (let i = 0; i + 1 < count; i++) {
    const a = i * 2;
    out.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6);
  }
  return out;
}

/**
 * The part of the ribbon walked up to parameter `reached`, written into `out`
 * (the full ribbon's size): later pairs fold onto the end, drawing nothing.
 */
export function walkedPositions(samples: readonly Sample[], half: number, reached: number, out: Float32Array) {
  let end: Pick<Sample, "x" | "y" | "nx" | "ny"> | null = null;
  samples.forEach((s, i) => {
    if (s.t <= reached) {
      writePair(out, i, s, half);
      return;
    }
    if (!end) {
      const a = samples[i - 1] ?? s;
      const k = s.t === a.t ? 0 : Math.max(0, (reached - a.t) / (s.t - a.t));
      end = { x: a.x + (s.x - a.x) * k, y: a.y + (s.y - a.y) * k, nx: a.nx + (s.nx - a.nx) * k, ny: a.ny + (s.ny - a.ny) * k };
    }
    writePair(out, i, end, half);
  });
  return out;
}
