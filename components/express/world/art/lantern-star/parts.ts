/**
 * The region lantern star of the landing's constellation (v2 art). Markup is
 * the advisor's, pasted verbatim (CLAUDE.md "Complex SVG work"). Three states:
 * `dim` (region not started), `current` (the region to continue) and `lit`
 * (boss beaten). Drawn around (0, 0) inside a 44-unit box. Only `lit` has an id
 * (its halo gradient), written `P-halo` and prefixed per instance. The halo was
 * redrawn from two flat discs to a gradient after a render showed grey plates.
 */

export const LANTERN_STAR_VIEWBOX = "0 0 44 44";
export type LanternStarState = "dim" | "current" | "lit";

const DIM = `<circle data-part="core" r="5" fill="#4a5470" stroke="#b8b4ab" stroke-width="1"/>`;

const CURRENT = `<circle data-part="outer-ring" r="26" fill="none" stroke="#e3b54f" stroke-opacity="0.4" stroke-width="1"/>
  <circle data-part="core" r="10" fill="#f4f4f0"/>
  <circle data-part="ring" r="10.5" fill="none" stroke="#e3b54f" stroke-width="3"/>`;

const LIT = `<defs>
    <radialGradient id="P-halo">
      <stop offset="0.34" stop-color="#ffd27a" stop-opacity="0.55"/>
      <stop offset="0.58" stop-color="#ffd27a" stop-opacity="0.28"/>
      <stop offset="0.8" stop-color="#ffd27a" stop-opacity="0.1"/>
      <stop offset="1" stop-color="#ffd27a" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle data-part="halo" r="22" fill="url(#P-halo)"/>
  <g data-part="fittings" fill="#e3b54f" stroke="#e3b54f" stroke-linecap="round">
    <path d="M0 -13.6V-11" stroke-width="1"/>
    <path d="M0 11V15.2" stroke-width="1.2"/>
    <rect x="-2.6" y="-11.2" width="5.2" height="2.6" rx="0.9" stroke="none"/>
    <rect x="-2.6" y="8.6" width="5.2" height="2.6" rx="0.9" stroke="none"/>
  </g>
  <circle data-part="core" r="7.5" fill="#ffd27a"/>
  <circle data-part="flame" r="3.6" fill="#f4f4f0" fill-opacity="0.55"/>
  <path data-part="ribs" d="M0 -7V7M-3.4 -6.1Q-5.6 0 -3.4 6.1M3.4 -6.1Q5.6 0 3.4 6.1" fill="none" stroke="#b4872a" stroke-opacity="0.55" stroke-width="0.8"/>
  <circle data-part="ring" r="8" fill="none" stroke="#f4f4f0" stroke-width="2"/>`;

const STATES: Record<LanternStarState, string> = { dim: DIM, current: CURRENT, lit: LIT };

/** `prefix` makes the lit state's gradient id unique per instance (`P-` is replaced). */
export const lanternStarInner = (state: LanternStarState, prefix: string) =>
  `<g data-part="star" transform="translate(22 22)">${STATES[state].replaceAll("P-", `${prefix}-`)}</g>`;
