/**
 * The boss's shield: a ring of brass segments, one per question, cracking
 * clockwise from the top. It takes no answer data, so a right and a wrong
 * answer cannot look different. No ids.
 */
export const BOSS_SHIELD_VIEWBOX = "0 0 320 320";
/** The boss's 240 box sits centred at this share of the shield's box. */
export const BOSS_SHIELD_BOSS_SHARE = 0.75;

const CENTRE = 160;
const RADIUS = 146;
const GAP = 7;

const round = (value: number) => Math.round(value * 10) / 10;
/** A point at `radius` and `degrees` (clockwise from 3 o'clock), shifted `along` the tangent. */
function point(radius: number, degrees: number, along = 0): string {
  const a = (degrees * Math.PI) / 180;
  return `${round(CENTRE + radius * Math.cos(a) - along * Math.sin(a))} ${round(CENTRE + radius * Math.sin(a) + along * Math.cos(a))}`;
}
const arc = (from: number, to: number) =>
  `M${point(RADIUS, from)}A${RADIUS} ${RADIUS} 0 ${to - from > 180 ? 1 : 0} 1 ${point(RADIUS, to)}`;
const fissure = (mid: number) =>
  `M${point(RADIUS - 12, mid, -3)}L${point(RADIUS - 4, mid, 4.5)}L${point(RADIUS + 4, mid, -4.5)}L${point(RADIUS + 12, mid, 3)}`;

/** `cracked` segments from the top are cracked; `fresh` is the index that cracked just now, or null. */
export function bossShieldInner(count: number, cracked: number, fresh: number | null = null): string {
  const step = 360 / count;
  let markup = "";
  for (let k = 0; k < count; k++) {
    const from = -90 + k * step + GAP / 2;
    const to = -90 + (k + 1) * step - GAP / 2;
    const d = arc(from, to);
    markup += k < cracked
      ? `<g data-part="segment" data-state="cracked"${k === fresh ? ' data-fresh=""' : ""}>` +
        `<path d="${d}" fill="none" stroke="#4a5470" stroke-width="9" stroke-linecap="round"/>` +
        `<path data-part="fissure" d="${fissure((from + to) / 2)}" fill="none" stroke="#f4f4f0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path data-part="flash" d="${d}" fill="none" stroke="#ffd27a" stroke-width="11" stroke-linecap="round"/></g>`
      : `<g data-part="segment" data-state="intact">` +
        `<path d="${d}" fill="none" stroke="#b4872a" stroke-width="9" stroke-linecap="round"/>` +
        `<path d="${d}" fill="none" stroke="#e3b54f" stroke-width="5" stroke-linecap="round"/></g>`;
  }
  return markup;
}
