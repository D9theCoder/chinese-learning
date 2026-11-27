/**
 * Brush ring (笔圈) for the current planet on the star chart: one stroke of
 * gold ink around the planet, laid down by a brush that lands near eleven
 * o'clock, sweeps clockwise and lifts off in a dry, split tail (飞白), leaving
 * a gap. Owner, 2026-11-27: the old armillary frame looked too much like
 * Honkai: Star Rail's map rings; this is hand-made where that is machined.
 *
 * Everything is computed here from a width profile rather than drawn by hand,
 * in a 400 by 400 box centred on (200, 200). The planet disc has radius 92
 * and Lantern Haven's own ribbon reaches 164, so ink stays outside 168.
 */

export const BRUSH_RING_VIEWBOX = "0 0 400 400";
export const CENTRE = 200;
/** Where the brush lands (degrees, clockwise from three o'clock) and how far it travels. */
export const START = -118;
export const SWEEP = 322;
/** The innermost ink must clear the planet and its own ribbon. */
export const CLEAR_RADIUS = 168;

const TAU = Math.PI * 2;
const round = (value: number) => Math.round(value * 100) / 100;
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Angle in degrees at t (0 = where the brush lands, 1 = where the tail ends). */
export const angleAt = (t: number) => START + SWEEP * t;

/** Centreline radius: a slight outward spiral so the tail passes just outside the head. */
export const radiusAt = (t: number) => 182 + 5 * t + 1.6 * Math.sin(TAU * 2.3 * t + 0.7);

/** Full stroke width at t: a pressed, rounded landing, a steady body, then a taper. */
export function widthAt(t: number) {
  const cap = t < 0.03 ? Math.sqrt(Math.max(0, 1 - (1 - t / 0.03) ** 2)) : 1;
  const body = 16 - 4.5 * t + 1.8 * Math.sin(TAU * 3.1 * t + 1.3);
  const press = 6 * Math.exp(-(((t - 0.024) / 0.02) ** 2));
  const taper = (1 - smoothstep(0.8, 1, t)) ** 0.7;
  return Math.max(0, body * cap * taper + press * cap);
}

const point = (angle: number, radius: number) => {
  const a = (angle * Math.PI) / 180;
  return `${round(CENTRE + radius * Math.cos(a))} ${round(CENTRE + radius * Math.sin(a))}`;
};

/**
 * A closed band following the centreline from t0 to t1: `offset(t)` moves its
 * middle across the stroke (outward positive) and `half(t)` is its half width.
 */
function band(t0: number, t1: number, offset: (t: number) => number, half: (t: number) => number, steps = 96) {
  const outer: string[] = [];
  const inner: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = t0 + ((t1 - t0) * i) / steps;
    const r = radiusAt(t) + offset(t);
    const h = Math.max(0, half(t));
    outer.push(point(angleAt(t), r + h));
    inner.push(point(angleAt(t), r - h));
  }
  return `M${outer.join("L")}L${inner.reverse().join("L")}Z`;
}

/** The body of the stroke, up to where the bristles part. */
export const BODY = band(0, 0.78, () => 0, (t) => (widthAt(t) / 2) * Math.sqrt(1 - smoothstep(0.7, 0.78, t)), 220);

/**
 * The dry tail: three strands across the stroke that open out of the body and
 * end at different points, the outer one with a skip where the ink ran thin.
 */
const strand = (across: number, from: number, to: number) => {
  const open = (t: number) => smoothstep(0.7, 0.8, t);
  const end = (t: number) => Math.sqrt(Math.max(0, 1 - smoothstep(to - 0.07, to, t)));
  // A strand that starts after a skip picks the ink up again, rather than starting square.
  const begin = (t: number) => (from > 0.72 ? Math.sqrt(smoothstep(from, from + 0.025, t)) : 1);
  return band(
    from,
    to,
    (t) => across * widthAt(t) * open(t),
    (t) => (widthAt(t) / 2) * (1 - 0.74 * open(t)) * end(t) * begin(t),
    60,
  );
};
export const TAIL = [strand(-0.42, 0.7, 0.9), strand(0, 0.7, 1), strand(0.42, 0.7, 0.835), strand(0.42, 0.86, 0.955)];

/** A thin glow along the inside edge, where the brush loaded most ink. */
export const SHINE = band(0.035, 0.66, (t) => -widthAt(t) / 2 + 1.5, (t) => 0.8 * smoothstep(0.035, 0.1, t) * (1 - smoothstep(0.55, 0.66, t)));
/** Deeper gold along the outside edge, so the stroke reads round. */
export const SHADE = band(0.02, 0.76, (t) => widthAt(t) * 0.31, (t) => widthAt(t) * 0.17 * smoothstep(0.02, 0.08, t) * (1 - smoothstep(0.6, 0.76, t)));

/** The brush's path, clockwise from a little before it lands to a little past the tail. */
export function centreline(radius: number, before = 0, after = 0) {
  const from = START - before;
  const to = START + SWEEP + after;
  return `M${point(from, radius)}A${radius} ${radius} 0 1 1 ${point(to, radius)}`;
}

/** The seal sits on the ring at about half past four, tilted. */
export const SEAL = { x: 326, y: 318, rotate: -8, width: 40, height: 62 };

/** A worn stone edge: the seal's outline with small, fixed chips. */
export function sealOutline() {
  const { width, height } = SEAL;
  const w = width / 2;
  const h = height / 2;
  const corners = [
    [-w, -h],
    [w, -h],
    [w, h],
    [-w, h],
  ];
  const points: string[] = [];
  let k = 0;
  corners.forEach(([x0, y0], side) => {
    const [x1, y1] = corners[(side + 1) % 4];
    const steps = 9;
    for (let i = 0; i < steps; i++) {
      const f = i / steps;
      const wear = 0.7 * Math.sin(k * 2.17 + 0.4) + 0.45 * Math.sin(k * 5.3 + 1.1) - (k === 11 || k === 27 ? 1.6 : 0);
      // Pull the corners in a little, as stone wears.
      const corner = i === 0 ? 1.2 : 0;
      const nx = side === 1 ? 1 : side === 3 ? -1 : 0;
      const ny = side === 2 ? 1 : side === 0 ? -1 : 0;
      const x = x0 + (x1 - x0) * f + nx * wear - Math.sign(x0) * corner;
      const y = y0 + (y1 - y0) * f + ny * wear - Math.sign(y0) * corner;
      points.push(`${round(x)} ${round(y)}`);
      k++;
    }
  });
  return `M${points.join("L")}Z`;
}

const DIGITS = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
/** Chinese numerals for 1 to 99 (the planet schema's range): 一, 十, 十二, 二十, 二十一. */
export function numeral(n: number) {
  if (!Number.isInteger(n) || n < 1 || n > 99) return null;
  if (n < 10) return DIGITS[n];
  const tens = Math.floor(n / 10);
  return `${tens === 1 ? "" : DIGITS[tens]}十${DIGITS[n % 10]}`;
}
/** The seal's characters for an HSK level, read top to bottom: 一级 for level 1, 十二级 for 12. */
export function sealText(level: number) {
  const number = numeral(level);
  return number ? [...number, "级"] : null;
}
/** The seal's character size: two fill it; three or four shrink to fit its height. */
export const sealFontSize = (characters: number) => Math.min(23, 52 / characters);
