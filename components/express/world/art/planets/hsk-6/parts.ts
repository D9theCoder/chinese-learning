/**
 * Moon Archive (HSK 6), v2 planet art. Markup is the advisor's, pasted
 * verbatim (CLAUDE.md "Complex SVG work") from Lantern Haven's layers with a
 * dark charcoal sea, a cratered silver plateau holding a terraced archive bowl
 * with travelling gold sweeps, drifting silver dust, shelf lamps and a silver
 * ring; `P` in each id is replaced by a per-instance prefix. The greys are
 * literal neutrals between the light and dark `--control-edge` values.
 *
 * Paint order: RING_BACK, ATMOSPHERE, SPHERE, HATCH, LAND, DUST, SHADE,
 * LAMPS, RING_FRONT. Every surface layer clips to `url(#P-clip)`.
 */

export const MOON_ARCHIVE_VIEWBOX = "0 0 320 320";

const DEFS = `<defs>
  <clipPath id="P-clip"><circle cx="160" cy="160" r="112"/></clipPath>
  <radialGradient id="P-sea" gradientUnits="userSpaceOnUse" cx="118" cy="110" r="196">
    <stop offset="0" stop-color="#a39e94"/>
    <stop offset="0.3" stop-color="#68635a"/>
    <stop offset="0.62" stop-color="#3a3732"/>
    <stop offset="1" stop-color="#0a0908"/>
  </radialGradient>
  <radialGradient id="P-gloss">
    <stop offset="0" stop-color="#f4f4f0" stop-opacity="0.34"/>
    <stop offset="0.6" stop-color="#efefeb" stop-opacity="0.1"/>
    <stop offset="1" stop-color="#efefeb" stop-opacity="0"/>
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
    <stop offset="0.4" stop-color="#efefeb" stop-opacity="0.4"/>
    <stop offset="0.68" stop-color="#efefeb" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="P-air" gradientUnits="userSpaceOnUse" cx="150" cy="148" r="134">
    <stop offset="0.68" stop-color="#efefeb" stop-opacity="0"/>
    <stop offset="0.715" stop-color="#efefeb" stop-opacity="0.46"/>
    <stop offset="0.86" stop-color="#b8b3a8" stop-opacity="0.16"/>
    <stop offset="1" stop-color="#b8b3a8" stop-opacity="0"/>
  </radialGradient>
</defs>`;

/** Before ATMOSPHERE: the far half of the engraved brass ring, tilted -18deg with the equator. */
const RING_BACK = `<g data-part="ring" data-side="back" transform="translate(160 160) rotate(22)" opacity="0.78">
  <defs>
    <linearGradient id="P-silver" gradientUnits="userSpaceOnUse" x1="-148" y1="-30" x2="148" y2="30">
      <stop offset="0" stop-color="#f4f4f0"/>
      <stop offset="0.45" stop-color="#d9d5cc"/>
      <stop offset="1" stop-color="#b4872a"/>
    </linearGradient>
  </defs>
  <path data-part="ring-band" d="M148 0A148 32.56 0 0 0 -148 0L-134 0A134 29.48 0 0 1 134 0Z" fill="#d9d5cc" fill-opacity="0.2"/>
  <g data-part="ring-ticks" fill="none" transform="scale(1 0.22)">
    <path d="M141 0A141 141 0 0 0 -141 0" pathLength="120" stroke="#b4872a" stroke-width="8" stroke-dasharray="1 3"/>
    <path d="M141 0A141 141 0 0 0 -141 0" pathLength="120" stroke="#d9d5cc" stroke-width="12" stroke-dasharray="1.2 18.8"/>
  </g>
  <g data-part="ring-lines" fill="none" stroke="url(#P-silver)" stroke-width="1.6" stroke-linecap="round">
    <path d="M148 0A148 32.56 0 0 0 -148 0"/>
    <path d="M134 0A134 29.48 0 0 0 -134 0"/>
  </g>
</g>`;

/** Behind the sphere: offset glow (thick toward the light) and a fine outline. */
const ATMOSPHERE = `<g data-part="atmosphere">
  <circle cx="150" cy="148" r="134" fill="url(#P-air)"/>
  <circle cx="160" cy="160" r="112.75" fill="none" stroke="#b8b3a8" stroke-opacity="0.5" stroke-width="1.5"/>
</g>`;

const SPHERE = `<g data-part="sphere" clip-path="url(#P-clip)">
  <circle cx="160" cy="160" r="112" fill="url(#P-sea)"/>
  <ellipse data-part="gloss" cx="116" cy="106" rx="52" ry="36" transform="rotate(-38 116 106)" fill="url(#P-gloss)"/>
</g>`;

/** Between SPHERE and LAND: tilted latitude arcs and engraved penumbra hatching. */
const HATCH = `<g data-part="hatch" clip-path="url(#P-clip)" fill="none">
  <g data-part="graticule" transform="translate(160 160) rotate(22)" stroke-linecap="round">
    <defs>
      <g id="P-lat">
        <path d="M-85.8 -70.2A85.8 18.9 0 0 0 85.8 -70.2"/>
        <path d="M-112 0A112 24.6 0 0 0 112 0"/>
        <path d="M-85.8 70.2A85.8 18.9 0 0 0 85.8 70.2"/>
      </g>
    </defs>
    <use href="#P-lat" transform="translate(0 1.4)" stroke="#efefeb" stroke-opacity="0.22" stroke-width="0.9"/>
    <use href="#P-lat" stroke="#25231f" stroke-opacity="0.6" stroke-width="1.1"/>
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

/** A cratered silver plateau holding the archive (a terraced bowl, shelf arcs fanning to the night side), a west isle and islets. */
const LAND = `<g data-part="land" clip-path="url(#P-clip)">
  <defs>
    <linearGradient id="P-terrain" gradientUnits="userSpaceOnUse" x1="120" y1="100" x2="250" y2="240">
      <stop offset="0" stop-color="#f4f4f0"/>
      <stop offset="0.5" stop-color="#dedad2"/>
      <stop offset="1" stop-color="#b8b3a8"/>
    </linearGradient>
    <radialGradient id="P-bowl" gradientUnits="userSpaceOnUse" cx="178" cy="158" r="32">
      <stop offset="0" stop-color="#68635a"/>
      <stop offset="0.35" stop-color="#8a857c"/>
      <stop offset="0.75" stop-color="#b8b3a8"/>
      <stop offset="1" stop-color="#dedad2"/>
    </radialGradient>
    <pattern id="P-regolith" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(24)">
      <circle cx="2" cy="2.2" r="0.6" fill="#68635a" fill-opacity="0.34"/>
      <circle cx="6" cy="5.6" r="0.5" fill="#68635a" fill-opacity="0.24"/>
      <circle cx="5.4" cy="1.2" r="0.45" fill="#f4f4f0" fill-opacity="0.8"/>
    </pattern>
    <g id="P-landmass">
      <path d="M134 132C138 118 152 110 168 110C184 110 198 114 212 120C226 126 240 138 246 154C252 170 250 190 242 206C234 222 220 234 204 238C190 242 176 236 166 226C158 218 160 206 152 198C144 190 132 190 128 178C124 166 130 146 134 132Z"/>
      <path d="M88 124C91 116 102 113 109 118C115 123 114 133 107 137C99 141 89 137 87 130C86 128 87 126 88 124Z"/>
      <path d="M105 198C107 194 113 194 115 198C117 202 113 205 109 205C106 204 104 201 105 198Z"/>
      <path d="M124 213C125 210 130 210 132 213C133 216 130 218 127 218C125 217 123 215 124 213Z"/>
      <path d="M146 83C147 80 152 80 154 83C155 86 152 88 149 88C147 87 145 85 146 83Z"/>
    </g>
    <g id="P-craters">
      <circle cx="146" cy="134" r="5"/>
      <circle cx="186" cy="118" r="4"/>
      <circle cx="220" cy="140" r="5"/>
      <circle cx="140" cy="176" r="3.5"/>
      <circle cx="176" cy="214" r="4"/>
      <circle cx="98" cy="127" r="3"/>
    </g>
    <g id="P-terraces">
      <path id="P-terrace-a" pathLength="100" d="M210 158A32 32 0 1 1 146 158A32 32 0 1 1 210 158"/>
      <path id="P-terrace-b" pathLength="100" d="M203 158A25 25 0 1 1 153 158A25 25 0 1 1 203 158"/>
      <path id="P-terrace-c" pathLength="100" d="M196 158A18 18 0 1 1 160 158A18 18 0 1 1 196 158"/>
      <path id="P-terrace-d" pathLength="100" d="M189 158A11 11 0 1 1 167 158A11 11 0 1 1 189 158"/>
    </g>
  </defs>
  <use data-part="shallows" href="#P-landmass" fill="none" stroke="#b8b3a8" stroke-opacity="0.26" stroke-width="7" stroke-linejoin="round"/>
  <use data-part="terrain" href="#P-landmass" fill="url(#P-terrain)"/>
  <use data-part="regolith" href="#P-landmass" fill="url(#P-regolith)"/>
  <path data-part="shelves" fill="none" stroke="#68635a" stroke-opacity="0.7" stroke-width="1.1" stroke-linecap="round" d="M225.3 149.7A48 48 0 0 1 200.5 200.4M236.7 145.5A60 60 0 0 1 214.9 205.3M245.3 177.3A70 70 0 0 1 230 204.8"/>
  <use data-part="crater-rims" href="#P-craters" transform="translate(0.9 1.1)" fill="none" stroke="#f4f4f0" stroke-width="1.3"/>
  <use data-part="craters" href="#P-craters" fill="#8a857c" stroke="#25231f" stroke-opacity="0.7" stroke-width="0.9"/>
  <g data-part="archive" fill="none">
    <circle data-part="bowl" cx="178" cy="158" r="32" fill="url(#P-bowl)"/>
    <path data-part="aisles" stroke="#25231f" stroke-opacity="0.4" stroke-width="0.8" d="M188.6 160.8L208.9 166.3M180.8 168.6L186.3 188.9M170.2 165.8L155.4 180.6M167.4 155.2L147.1 149.7M175.2 147.4L169.7 127.1M185.8 150.2L200.6 135.4"/>
    <use href="#P-terraces" transform="translate(0.8 1)" stroke="#f4f4f0" stroke-opacity="0.75" stroke-width="1"/>
    <use href="#P-terraces" stroke="#25231f" stroke-opacity="0.6" stroke-width="1"/>
    <g stroke="#ffd27a" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="8 92">
      <use data-part="sweep" style="--i:0" href="#P-terrace-b" stroke-dashoffset="-12"/>
      <use data-part="sweep" style="--i:1" href="#P-terrace-c" stroke-dashoffset="-47"/>
      <use data-part="sweep" style="--i:2" href="#P-terrace-d" stroke-dashoffset="-78"/>
    </g>
  </g>
  <use data-part="coast" href="#P-landmass" fill="none" stroke="#25231f" stroke-width="1.5" stroke-linejoin="round"/>
</g>`;

/** Thin silver dust streaks and motes; a 240-unit tile drawn twice for a seamless drift. */
const DUST = `<g data-part="dust" clip-path="url(#P-clip)" transform="rotate(22 160 160)">
  <defs>
    <filter id="P-grain" filterUnits="userSpaceOnUse" x="36" y="40" width="248" height="240" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.03 0.16" numOctaves="2" seed="96" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feGaussianBlur in="d" stdDeviation="0.4"/>
    </filter>
    <g id="P-motes">
      <path d="M72 78Q108 73 150 76Q112 80 72 78Z"/>
      <path d="M160 96Q206 90 252 94Q208 99 160 96Z"/>
      <path d="M58 126Q92 121 130 124Q94 128 58 126Z"/>
      <path d="M176 142Q214 137 256 140Q216 145 176 142Z"/>
      <path d="M66 186Q100 181 138 184Q102 188 66 186Z"/>
      <path d="M150 206Q198 200 248 204Q200 209 150 206Z"/>
      <path d="M92 236Q126 231 164 234Q128 238 92 236Z"/>
      <path d="M170 252Q194 248 222 250.5Q196 254 170 252Z"/>
      <circle cx="84" cy="100" r="0.9"/>
      <circle cx="120" cy="108" r="0.7"/>
      <circle cx="204" cy="116" r="1"/>
      <circle cx="236" cy="128" r="0.8"/>
      <circle cx="100" cy="160" r="0.9"/>
      <circle cx="228" cy="176" r="0.7"/>
      <circle cx="88" cy="214" r="1"/>
      <circle cx="132" cy="246" r="0.8"/>
    </g>
    <g id="P-dusttile">
      <use data-part="mote-shadow" href="#P-motes" transform="translate(2 2.5)" fill="#0a0908" fill-opacity="0.2"/>
      <use data-part="motes" href="#P-motes" fill="#f4f4f0" fill-opacity="0.5"/>
    </g>
  </defs>
  <g data-part="dust-drift">
    <use href="#P-dusttile" filter="url(#P-grain)"/>
    <use href="#P-dusttile" transform="translate(-240 0)" filter="url(#P-grain)"/>
  </g>
</g>`;

/** Above SHADE: the archive's gold core, shelf lamps in three rows on the night side and two on the south shore. */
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
  <circle data-part="core" cx="178" cy="158" r="10" fill="url(#P-halo)"/>
  <circle cx="178" cy="158" r="2.6" fill="#ffd27a"/>
  <g data-part="lamp" style="--i:0"><circle cx="226" cy="158" r="5" fill="url(#P-halo)"/><circle cx="226" cy="158" r="1.4" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:1"><circle cx="223.1" cy="174.4" r="5.5" fill="url(#P-halo)"/><circle cx="223.1" cy="174.4" r="1.5" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:2"><circle cx="214.8" cy="188.9" r="6" fill="url(#P-halo)"/><circle cx="214.8" cy="188.9" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:3"><circle cx="202" cy="199.6" r="5" fill="url(#P-halo)"/><circle cx="202" cy="199.6" r="1.4" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:4"><circle cx="237.8" cy="152.8" r="5.5" fill="url(#P-halo)"/><circle cx="237.8" cy="152.8" r="1.5" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:5"><circle cx="236" cy="173.5" r="6" fill="url(#P-halo)"/><circle cx="236" cy="173.5" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:6"><circle cx="228.9" cy="189.8" r="7" fill="url(#P-halo-red)"/><circle cx="228.9" cy="189.8" r="2" fill="#e2665e"/></g>
  <g data-part="lamp" style="--i:7"><circle cx="217.4" cy="203.3" r="5.5" fill="url(#P-halo)"/><circle cx="217.4" cy="203.3" r="1.5" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:8"><circle cx="241.9" cy="186.5" r="6" fill="url(#P-halo)"/><circle cx="241.9" cy="186.5" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:9"><circle cx="231.6" cy="203" r="6.5" fill="url(#P-halo)"/><circle cx="231.6" cy="203" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:10"><circle cx="212" cy="228" r="6.5" fill="url(#P-halo)"/><circle cx="212" cy="228" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:11"><circle cx="196" cy="226" r="6" fill="url(#P-halo-red)"/><circle cx="196" cy="226" r="1.7" fill="#e2665e"/></g>
</g>`;

/** Above land and clouds: limb darkening, the night side, and the lit rim. */
const SHADE = `<g data-part="shade" clip-path="url(#P-clip)">
  <circle data-part="limb" cx="160" cy="160" r="112" fill="url(#P-limb)"/>
  <circle data-part="terminator" cx="160" cy="160" r="112" fill="url(#P-night)"/>
  <circle data-part="rim-light" cx="160" cy="160" r="110.25" fill="none" stroke="url(#P-rimlight)" stroke-width="3.5"/>
</g>`;

/** After LIGHTS: the near half of the ring, with a dark keyline so it reads over land. */
const RING_FRONT = `<g data-part="ring" data-side="front" transform="translate(160 160) rotate(22)">
  <g data-part="ring-keyline" opacity="0.5">
    <path d="M-148 0A148 32.56 0 0 0 148 0L134 0A134 29.48 0 0 1 -134 0Z" fill="#0e1420" stroke="#0e1420" stroke-width="3" stroke-linejoin="round"/>
  </g>
  <path data-part="ring-band" d="M-148 0A148 32.56 0 0 0 148 0L134 0A134 29.48 0 0 1 -134 0Z" fill="#d9d5cc" fill-opacity="0.2"/>
  <g data-part="ring-ticks" fill="none" transform="scale(1 0.22)">
    <path d="M-141 0A141 141 0 0 0 141 0" pathLength="120" stroke="#b4872a" stroke-width="8" stroke-dasharray="1 3"/>
    <path d="M-141 0A141 141 0 0 0 141 0" pathLength="120" stroke="#d9d5cc" stroke-width="12" stroke-dasharray="1.2 18.8"/>
  </g>
  <g data-part="ring-lines" fill="none" stroke="url(#P-silver)" stroke-width="1.6" stroke-linecap="round">
    <path d="M-148 0A148 32.56 0 0 0 148 0"/>
    <path d="M-134 0A134 29.48 0 0 0 134 0"/>
  </g>
</g>`;

const withPrefix = (markup: string, prefix: string) => markup.replace(/\bP-/g, `${prefix}-`);

/** The planet's inner markup with ids prefixed by `prefix` (letters, digits, hyphens). */
export function moonArchiveInner(prefix: string) {
  return withPrefix([DEFS, RING_BACK, ATMOSPHERE, SPHERE, HATCH, LAND, DUST, SHADE, LAMPS, RING_FRONT].join("\n"), prefix);
}
