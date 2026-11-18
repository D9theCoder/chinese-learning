/**
 * Ink Spire (HSK 4), v2 planet art. Markup is the advisor's, pasted
 * verbatim (CLAUDE.md "Complex SVG work") from Lantern Haven's layers with a
 * warm parchment sea, a grey ink-wash massif with one tall spire and its cast
 * shadow, drifting brush-stroke wash, a pulsing cinnabar beacon and a grey
 * ink ring; `P` in each id is replaced by a per-instance prefix.
 *
 * Paint order: RING_BACK, ATMOSPHERE, SPHERE, HATCH, LAND, WASH, SHADE,
 * LAMPS, RING_FRONT. Every surface layer clips to `url(#P-clip)`.
 */

export const INK_SPIRE_VIEWBOX = "0 0 320 320";

const DEFS = `<defs>
  <clipPath id="P-clip"><circle cx="160" cy="160" r="112"/></clipPath>
  <radialGradient id="P-sea" gradientUnits="userSpaceOnUse" cx="118" cy="110" r="196">
    <stop offset="0" stop-color="#f4f4f0"/>
    <stop offset="0.25" stop-color="#f3e6bd"/>
    <stop offset="0.6" stop-color="#ecd08a"/>
    <stop offset="1" stop-color="#b4872a"/>
  </radialGradient>
  <radialGradient id="P-gloss">
    <stop offset="0" stop-color="#f4f4f0" stop-opacity="0.34"/>
    <stop offset="0.6" stop-color="#cfe9da" stop-opacity="0.1"/>
    <stop offset="1" stop-color="#cfe9da" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="P-limb" gradientUnits="userSpaceOnUse" cx="160" cy="160" r="112">
    <stop offset="0.72" stop-color="#0e1420" stop-opacity="0"/>
    <stop offset="1" stop-color="#0e1420" stop-opacity="0.42"/>
  </radialGradient>
  <radialGradient id="P-night" gradientUnits="userSpaceOnUse" cx="112" cy="104" r="190">
    <stop offset="0.48" stop-color="#0e1420" stop-opacity="0"/>
    <stop offset="0.62" stop-color="#0e1420" stop-opacity="0.38"/>
    <stop offset="0.76" stop-color="#0e1420" stop-opacity="0.78"/>
    <stop offset="1" stop-color="#0e1420" stop-opacity="0.9"/>
  </radialGradient>
  <linearGradient id="P-rimlight" gradientUnits="userSpaceOnUse" x1="78" y1="72" x2="206" y2="214">
    <stop offset="0" stop-color="#f4f4f0" stop-opacity="0.9"/>
    <stop offset="0.4" stop-color="#cfe9da" stop-opacity="0.4"/>
    <stop offset="0.68" stop-color="#cfe9da" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="P-air" gradientUnits="userSpaceOnUse" cx="150" cy="148" r="134">
    <stop offset="0.68" stop-color="#f3e6bd" stop-opacity="0"/>
    <stop offset="0.715" stop-color="#f3e6bd" stop-opacity="0.46"/>
    <stop offset="0.86" stop-color="#ecd08a" stop-opacity="0.16"/>
    <stop offset="1" stop-color="#ecd08a" stop-opacity="0"/>
  </radialGradient>
</defs>`;

/** Before ATMOSPHERE: the far half of the engraved brass ring, tilted -18deg with the equator. */
const RING_BACK = `<g data-part="ring" data-side="back" transform="translate(160 160) rotate(38)" opacity="0.78">
  <defs>
    <linearGradient id="P-ink" gradientUnits="userSpaceOnUse" x1="-148" y1="-30" x2="148" y2="30">
      <stop offset="0" stop-color="#f4f4f0"/>
      <stop offset="0.45" stop-color="#68635a"/>
      <stop offset="1" stop-color="#efefeb"/>
    </linearGradient>
  </defs>
  <path data-part="ring-band" d="M148 0A148 32.56 0 0 0 -148 0L-134 0A134 29.48 0 0 1 134 0Z" fill="#68635a" fill-opacity="0.2"/>
  <g data-part="ring-ticks" fill="none" transform="scale(1 0.22)">
    <path d="M141 0A141 141 0 0 0 -141 0" pathLength="120" stroke="#efefeb" stroke-width="8" stroke-dasharray="1 3"/>
    <path d="M141 0A141 141 0 0 0 -141 0" pathLength="120" stroke="#68635a" stroke-width="12" stroke-dasharray="1.2 18.8"/>
  </g>
  <g data-part="ring-lines" fill="none" stroke="url(#P-ink)" stroke-width="1.6" stroke-linecap="round">
    <path d="M148 0A148 32.56 0 0 0 -148 0"/>
    <path d="M134 0A134 29.48 0 0 0 -134 0"/>
  </g>
</g>`;

/** Behind the sphere: offset glow (thick toward the light) and a fine outline. */
const ATMOSPHERE = `<g data-part="atmosphere">
  <circle cx="150" cy="148" r="134" fill="url(#P-air)"/>
  <circle cx="160" cy="160" r="112.75" fill="none" stroke="#ecd08a" stroke-opacity="0.5" stroke-width="1.5"/>
</g>`;

const SPHERE = `<g data-part="sphere" clip-path="url(#P-clip)">
  <circle cx="160" cy="160" r="112" fill="url(#P-sea)"/>
  <ellipse data-part="gloss" cx="116" cy="106" rx="52" ry="36" transform="rotate(-38 116 106)" fill="url(#P-gloss)"/>
</g>`;

/** Between SPHERE and LAND: tilted latitude arcs and engraved penumbra hatching. */
const HATCH = `<g data-part="hatch" clip-path="url(#P-clip)" fill="none">
  <g data-part="graticule" transform="translate(160 160) rotate(38)" stroke-linecap="round">
    <defs>
      <g id="P-lat">
        <path d="M-85.8 -70.2A85.8 18.9 0 0 0 85.8 -70.2"/>
        <path d="M-112 0A112 24.6 0 0 0 112 0"/>
        <path d="M-85.8 70.2A85.8 18.9 0 0 0 85.8 70.2"/>
      </g>
    </defs>
    <use href="#P-lat" transform="translate(0 1.4)" stroke="#f4f4f0" stroke-opacity="0.5" stroke-width="0.9"/>
    <use href="#P-lat" stroke="#8a6520" stroke-opacity="0.5" stroke-width="1.1"/>
  </g>
  <g data-part="night-hatch" stroke="#0e1420" stroke-opacity="0.55" stroke-width="1">
    <circle cx="112" cy="104" r="86" stroke-opacity="0.12" stroke-width="0.6"/>
    <circle cx="112" cy="104" r="90.5" stroke-opacity="0.18" stroke-width="0.6"/>
    <circle cx="112" cy="104" r="95" stroke-opacity="0.24" stroke-width="0.7"/>
    <circle cx="112" cy="104" r="99.5" stroke-opacity="0.3" stroke-width="0.7"/>
    <circle cx="112" cy="104" r="104" stroke-opacity="0.36" stroke-width="0.8"/>
    <circle cx="112" cy="104" r="108.5" stroke-opacity="0.42" stroke-width="0.8"/>
    <circle cx="112" cy="104" r="113" stroke-opacity="0.48" stroke-width="0.9"/>
    <circle cx="112" cy="104" r="117.5" stroke-opacity="0.52" stroke-width="0.9"/>
    <circle cx="112" cy="104" r="122"/>
    <circle cx="112" cy="104" r="126.5"/>
    <circle cx="112" cy="104" r="131"/>
    <circle cx="112" cy="104" r="135.5"/>
    <circle cx="112" cy="104" r="140"/>
    <circle cx="112" cy="104" r="144.5"/>
    <circle cx="112" cy="104" r="149"/>
  </g>
</g>`;

/** A grey ink-wash massif with cross-hatched hills, the spire and its cast shadow; a night-side town isle, a west isle and ink-fleck islets. */
const LAND = `<g data-part="land" clip-path="url(#P-clip)">
  <defs>
    <linearGradient id="P-terrain" gradientUnits="userSpaceOnUse" x1="120" y1="100" x2="260" y2="270">
      <stop offset="0" stop-color="#68635a"/>
      <stop offset="0.4" stop-color="#68635a"/>
      <stop offset="0.7" stop-color="#25231f"/>
      <stop offset="1" stop-color="#0e1420"/>
    </linearGradient>
    <pattern id="P-crosshatch" patternUnits="userSpaceOnUse" width="6" height="6">
      <path d="M-1 1L1 -1M0 6L6 0M5 7L7 5" fill="none" stroke="#f4f4f0" stroke-opacity="0.32" stroke-width="0.7"/>
      <path d="M-1 5L1 7M0 0L6 6M5 -1L7 1" fill="none" stroke="#f4f4f0" stroke-opacity="0.16" stroke-width="0.7"/>
    </pattern>
    <g id="P-landmass">
      <path d="M118 126C120 112 134 102 150 100C164 98 176 104 188 102C202 100 214 108 218 122C221 134 212 142 214 154C216 166 208 178 194 180C182 182 174 172 162 172C150 172 142 182 130 178C118 174 112 162 114 150C115 141 117 134 118 126Z"/>
      <path d="M196 204C202 196 216 194 226 200C236 206 242 218 238 230C234 242 220 248 208 244C198 241 190 232 190 222C190 215 192 209 196 204Z"/>
      <path d="M88 186C91 178 102 176 108 182C114 188 112 198 104 201C96 204 86 196 88 186Z"/>
      <path d="M122 204C124 200 130 201 131 205C132 209 128 212 124 211C121 210 120 207 122 204Z"/>
      <path d="M139 216C141 213 146 214 147 217C148 220 145 222 142 222C140 221 138 219 139 216Z"/>
      <path d="M154 226C155 224 159 224 160 226C161 229 158 230 156 230C154 230 153 228 154 226Z"/>
    </g>
    <g id="P-hills">
      <path d="M132 120C138 110 156 108 166 114C174 119 174 130 166 136C156 142 140 140 133 133C129 128 129 124 132 120Z"/>
      <path d="M180 142C186 136 200 138 204 146C208 154 202 164 192 165C184 166 177 160 177 152C177 148 178 145 180 142Z"/>
    </g>
  </defs>
  <use data-part="bleed" href="#P-landmass" fill="none" stroke="#68635a" stroke-opacity="0.3" stroke-width="8" stroke-linejoin="round"/>
  <use data-part="terrain" href="#P-landmass" fill="url(#P-terrain)"/>
  <g data-part="hills">
    <use href="#P-hills" fill="#25231f" fill-opacity="0.8"/>
    <use href="#P-hills" fill="url(#P-crosshatch)"/>
  </g>
  <path data-part="ridges" fill="none" stroke="#0e1420" stroke-opacity="0.6" stroke-width="1.3" stroke-linecap="round" d="M120 146Q128 141 137 145M140 152Q150 147 160 151M150 164Q158 160 166 163M188 112Q196 108 204 113M198 128Q204 125 210 129M200 214Q208 210 216 214M94 188Q99 185 104 188"/>
  <use data-part="coast" href="#P-landmass" fill="none" stroke="#0e1420" stroke-width="1.5" stroke-linejoin="round"/>
  <g data-part="spire">
    <path data-part="spire-shadow" d="M169.6 129.8L210 150L174.4 122.2Z" fill="#0e1420" fill-opacity="0.42"/>
    <path d="M167.3 124.7L190.5 73L172 126.3Z" fill="#efefeb"/>
    <path d="M172 126.3L190.5 73L176.7 127.9Z" fill="#0e1420"/>
    <path d="M167.3 124.7L190.5 73L176.7 127.9Z" fill="none" stroke="#0e1420" stroke-width="1" stroke-linejoin="round"/>
    <path d="M171.9 111.4L181.3 114.6M177.8 98.4L184.8 100.9M182.9 87.1L187.8 88.8" fill="none" stroke="#b4872a" stroke-width="1.4" stroke-linecap="round"/>
  </g>
</g>`;

/** Ink-wash streaks (dark, with a pale underlight); a 240-unit tile drawn twice for a seamless drift. */
const WASH = `<g data-part="wash" clip-path="url(#P-clip)" transform="rotate(38 160 160)">
  <defs>
    <filter id="P-brush" filterUnits="userSpaceOnUse" x="36" y="40" width="248" height="240" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.07" numOctaves="2" seed="58" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="8" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feGaussianBlur in="d" stdDeviation="0.9"/>
    </filter>
    <g id="P-strokes">
      <path d="M70 84Q104 74 146 79Q168 81 178 86Q150 93 112 91Q86 90 70 84Z"/>
      <path d="M150 112Q190 103 232 107Q250 108 258 113Q232 119 196 118Q166 117 150 112Z"/>
      <path d="M58 140Q84 133 112 136Q128 137 136 141Q116 146 90 145Q70 145 58 140Z"/>
      <path d="M120 168Q160 158 204 162Q228 163 240 168Q212 175 172 174Q138 173 120 168Z"/>
      <path d="M66 198Q92 191 122 194Q140 195 150 199Q128 204 100 203Q78 203 66 198Z"/>
      <path d="M160 224Q190 217 222 220Q238 221 246 225Q224 230 196 229Q172 229 160 224Z"/>
      <path d="M110 246Q130 241 152 243.5Q138 247.5 110 246Z"/>
    </g>
    <g id="P-washtile">
      <use data-part="wash-light" href="#P-strokes" transform="translate(-2 -2.5)" fill="#f4f4f0" fill-opacity="0.3"/>
      <use data-part="strokes" href="#P-strokes" fill="#25231f" fill-opacity="0.42"/>
    </g>
  </defs>
  <g data-part="wash-drift">
    <use href="#P-washtile" filter="url(#P-brush)"/>
    <use href="#P-washtile" transform="translate(-240 0)" filter="url(#P-brush)"/>
  </g>
</g>`;

/** Above SHADE: the cinnabar beacon on the spire tip, three spire windows, shore lamps and the night-side town. */
const LAMPS = `<g data-part="lamps" clip-path="url(#P-clip)">
  <defs>
    <radialGradient id="P-halo">
      <stop offset="0" stop-color="#ffd27a" stop-opacity="0.75"/>
      <stop offset="0.45" stop-color="#ffd27a" stop-opacity="0.26"/>
      <stop offset="1" stop-color="#ffd27a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="P-halo-red">
      <stop offset="0" stop-color="#e2665e" stop-opacity="0.8"/>
      <stop offset="0.45" stop-color="#c8423b" stop-opacity="0.3"/>
      <stop offset="1" stop-color="#c8423b" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <circle data-part="beacon" cx="190.5" cy="73" r="11" fill="url(#P-halo-red)"/>
  <circle cx="190.5" cy="73" r="2" fill="#e2665e"/>
  <g data-part="lamp" style="--i:0"><circle cx="176.2" cy="120.6" r="3.4" fill="url(#P-halo)"/><circle cx="176.2" cy="120.6" r="1.1" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:1"><circle cx="180.3" cy="107.1" r="3.2" fill="url(#P-halo)"/><circle cx="180.3" cy="107.1" r="1" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:2"><circle cx="184.2" cy="94.1" r="2.8" fill="url(#P-halo)"/><circle cx="184.2" cy="94.1" r="0.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:3"><circle cx="214" cy="138" r="5" fill="url(#P-halo)"/><circle cx="214" cy="138" r="1.4" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:4"><circle cx="203" cy="172" r="5.5" fill="url(#P-halo)"/><circle cx="203" cy="172" r="1.5" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:5"><circle cx="224" cy="202" r="6.5" fill="url(#P-halo)"/><circle cx="224" cy="202" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:6"><circle cx="236" cy="214" r="6" fill="url(#P-halo)"/><circle cx="236" cy="214" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:7"><circle cx="238" cy="228" r="6.5" fill="url(#P-halo)"/><circle cx="238" cy="228" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:8"><circle cx="222" cy="222" r="7" fill="url(#P-halo-red)"/><circle cx="222" cy="222" r="2" fill="#e2665e"/></g>
  <g data-part="lamp" style="--i:9"><circle cx="208" cy="214" r="6" fill="url(#P-halo)"/><circle cx="208" cy="214" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:10"><circle cx="206" cy="203" r="5" fill="url(#P-halo)"/><circle cx="206" cy="203" r="1.4" fill="#ffd27a"/></g>
</g>`;

/** Above land and clouds: limb darkening, the night side, and the lit rim. */
const SHADE = `<g data-part="shade" clip-path="url(#P-clip)">
  <circle data-part="limb" cx="160" cy="160" r="112" fill="url(#P-limb)"/>
  <circle data-part="terminator" cx="160" cy="160" r="112" fill="url(#P-night)"/>
  <circle data-part="rim-light" cx="160" cy="160" r="110.25" fill="none" stroke="url(#P-rimlight)" stroke-width="3.5"/>
</g>`;

/** After LIGHTS: the near half of the ring, with a dark keyline so it reads over land. */
const RING_FRONT = `<g data-part="ring" data-side="front" transform="translate(160 160) rotate(38)">
  <g data-part="ring-keyline" opacity="0.5">
    <path d="M-148 0A148 32.56 0 0 0 148 0L134 0A134 29.48 0 0 1 -134 0Z" fill="#0e1420" stroke="#0e1420" stroke-width="3" stroke-linejoin="round"/>
  </g>
  <path data-part="ring-band" d="M-148 0A148 32.56 0 0 0 148 0L134 0A134 29.48 0 0 1 -134 0Z" fill="#68635a" fill-opacity="0.2"/>
  <g data-part="ring-ticks" fill="none" transform="scale(1 0.22)">
    <path d="M-141 0A141 141 0 0 0 141 0" pathLength="120" stroke="#efefeb" stroke-width="8" stroke-dasharray="1 3"/>
    <path d="M-141 0A141 141 0 0 0 141 0" pathLength="120" stroke="#68635a" stroke-width="12" stroke-dasharray="1.2 18.8"/>
  </g>
  <g data-part="ring-lines" fill="none" stroke="url(#P-ink)" stroke-width="1.6" stroke-linecap="round">
    <path d="M-148 0A148 32.56 0 0 0 148 0"/>
    <path d="M-134 0A134 29.48 0 0 0 134 0"/>
  </g>
</g>`;

const withPrefix = (markup: string, prefix: string) => markup.replace(/\bP-/g, `${prefix}-`);

/** The planet's inner markup with ids prefixed by `prefix` (letters, digits, hyphens). */
export function inkSpireInner(prefix: string) {
  return withPrefix([DEFS, RING_BACK, ATMOSPHERE, SPHERE, HATCH, LAND, WASH, SHADE, LAMPS, RING_FRONT].join("\n"), prefix);
}
