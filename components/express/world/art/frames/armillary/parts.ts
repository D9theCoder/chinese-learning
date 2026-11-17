/**
 * Armillary frame (浑仪) for the star chart's planets, the v2 art item. Markup
 * is the advisor's, pasted verbatim (CLAUDE.md "Complex SVG work"). One layer
 * behind the planet: the planet sits in the window (radius 130 of the 400 box)
 * at 64% of the frame's width. No ids, gradients or filters, so no per-instance
 * prefix is needed. Colours are palette literals (gold, gold-deep, glow, night-deep).
 */

export const ARMILLARY_VIEWBOX = "0 0 400 400";

const RING = "M184 0A184 184 0 1 1-184 0A184 184 0 1 1 184 0";
const EQ = "M172 0A172 136 0 1 1-172 0A172 136 0 1 1 172 0";
const EC = "M172 0A172 152 0 1 1-172 0A172 152 0 1 1 172 0";

export const ARMILLARY_FRAME = `<g data-part="frame" transform="translate(200 200)" fill="none">
  <g data-part="equator" transform="rotate(30)">
    <path d="${EQ}" stroke="#141c2e" stroke-width="11"/>
    <path d="${EQ}" stroke="#e3b54f" stroke-width="8"/>
    <path d="${EQ}" stroke="#141c2e" stroke-width="5"/>
    <path d="${EQ}" stroke="#b4872a" stroke-width="5" opacity="0.35"/>
    <path data-part="equator-ticks" d="${EQ}" pathLength="360" stroke="#ffd27a" stroke-width="3" stroke-dasharray="0.6 9.4" stroke-dashoffset="0.3"/>
  </g>
  <g data-part="ecliptic" transform="rotate(-38)">
    <path d="${EC}" stroke="#141c2e" stroke-width="7"/>
    <path d="${EC}" stroke="#e3b54f" stroke-width="1.5"/>
    <path data-part="ecliptic-beads" d="${EC}" pathLength="360" stroke="#ffd27a" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="0.01 14.99"/>
  </g>
  <g data-part="meridian">
    <path d="${RING}" stroke="#e3b54f" stroke-width="12"/>
    <path d="${RING}" stroke="#141c2e" stroke-width="8.5"/>
    <path d="${RING}" stroke="#b4872a" stroke-width="8.5" opacity="0.3"/>
    <path data-part="meridian-ticks" d="${RING}" pathLength="360" stroke="#e3b54f" stroke-width="5" stroke-dasharray="0.5 4.5" stroke-dashoffset="0.25"/>
    <path data-part="meridian-hours" d="${RING}" pathLength="360" stroke="#ffd27a" stroke-width="8" stroke-dasharray="0.9 29.1" stroke-dashoffset="0.45"/>
  </g>
  <g data-part="pivots" transform="rotate(30)">
    <circle cy="-184" r="7" fill="#e3b54f" stroke="#141c2e" stroke-width="2"/>
    <circle cy="-184" r="2.5" fill="#141c2e"/>
    <circle cy="184" r="7" fill="#e3b54f" stroke="#141c2e" stroke-width="2"/>
    <circle cy="184" r="2.5" fill="#141c2e"/>
  </g>
  <path data-part="glint" transform="rotate(-150)" d="${RING}" pathLength="360" stroke="#ffd27a" stroke-width="3" stroke-linecap="round" stroke-dasharray="16 344" opacity="0"/>
</g>`;
