/**
 * Silk Meadow (HSK 5), v2 planet art. Markup is the advisor's, pasted
 * verbatim (CLAUDE.md "Complex SVG work") from Lantern Haven's layers with a
 * plum-violet sea, a blush meadow continent crossed by three silk ribbons with
 * travelling sheen, drifting gauze, loom lamps and a silver-lilac ring; `P` in
 * each id is replaced by a per-instance prefix.
 *
 * Paint order: RING_BACK, ATMOSPHERE, SPHERE, HATCH, LAND, VEIL, SHADE,
 * LAMPS, RING_FRONT. Every surface layer clips to `url(#P-clip)`.
 */

export const SILK_MEADOW_VIEWBOX = "0 0 320 320";

const DEFS = `<defs>
  <clipPath id="P-clip"><circle cx="160" cy="160" r="112"/></clipPath>
  <radialGradient id="P-sea" gradientUnits="userSpaceOnUse" cx="118" cy="110" r="196">
    <stop offset="0" stop-color="#c9a6d6"/>
    <stop offset="0.3" stop-color="#8a5a9e"/>
    <stop offset="0.62" stop-color="#5a3470"/>
    <stop offset="1" stop-color="#2a1838"/>
  </radialGradient>
  <radialGradient id="P-gloss">
    <stop offset="0" stop-color="#f4f4f0" stop-opacity="0.34"/>
    <stop offset="0.6" stop-color="#e7d7f0" stop-opacity="0.1"/>
    <stop offset="1" stop-color="#e7d7f0" stop-opacity="0"/>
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
    <stop offset="0.4" stop-color="#e7d7f0" stop-opacity="0.4"/>
    <stop offset="0.68" stop-color="#e7d7f0" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="P-air" gradientUnits="userSpaceOnUse" cx="150" cy="148" r="134">
    <stop offset="0.68" stop-color="#e7d7f0" stop-opacity="0"/>
    <stop offset="0.715" stop-color="#e7d7f0" stop-opacity="0.46"/>
    <stop offset="0.86" stop-color="#b99ad0" stop-opacity="0.16"/>
    <stop offset="1" stop-color="#b99ad0" stop-opacity="0"/>
  </radialGradient>
</defs>`;

/** Before ATMOSPHERE: the far half of the engraved brass ring, tilted -18deg with the equator. */
const RING_BACK = `<g data-part="ring" data-side="back" transform="translate(160 160) rotate(-8)" opacity="0.78">
  <defs>
    <linearGradient id="P-lilac" gradientUnits="userSpaceOnUse" x1="-148" y1="-30" x2="148" y2="30">
      <stop offset="0" stop-color="#f4f4f0"/>
      <stop offset="0.45" stop-color="#d9c7e6"/>
      <stop offset="1" stop-color="#a78bbd"/>
    </linearGradient>
  </defs>
  <path data-part="ring-band" d="M148 0A148 32.56 0 0 0 -148 0L-134 0A134 29.48 0 0 1 134 0Z" fill="#d9c7e6" fill-opacity="0.2"/>
  <g data-part="ring-ticks" fill="none" transform="scale(1 0.22)">
    <path d="M141 0A141 141 0 0 0 -141 0" pathLength="120" stroke="#a78bbd" stroke-width="8" stroke-dasharray="1 3"/>
    <path d="M141 0A141 141 0 0 0 -141 0" pathLength="120" stroke="#d9c7e6" stroke-width="12" stroke-dasharray="1.2 18.8"/>
  </g>
  <g data-part="ring-lines" fill="none" stroke="url(#P-lilac)" stroke-width="1.6" stroke-linecap="round">
    <path d="M148 0A148 32.56 0 0 0 -148 0"/>
    <path d="M134 0A134 29.48 0 0 0 -134 0"/>
  </g>
</g>`;

/** Behind the sphere: offset glow (thick toward the light) and a fine outline. */
const ATMOSPHERE = `<g data-part="atmosphere">
  <circle cx="150" cy="148" r="134" fill="url(#P-air)"/>
  <circle cx="160" cy="160" r="112.75" fill="none" stroke="#b99ad0" stroke-opacity="0.5" stroke-width="1.5"/>
</g>`;

const SPHERE = `<g data-part="sphere" clip-path="url(#P-clip)">
  <circle cx="160" cy="160" r="112" fill="url(#P-sea)"/>
  <ellipse data-part="gloss" cx="116" cy="106" rx="52" ry="36" transform="rotate(-38 116 106)" fill="url(#P-gloss)"/>
</g>`;

/** Between SPHERE and LAND: tilted latitude arcs and engraved penumbra hatching. */
const HATCH = `<g data-part="hatch" clip-path="url(#P-clip)" fill="none">
  <g data-part="graticule" transform="translate(160 160) rotate(-8)" stroke-linecap="round">
    <defs>
      <g id="P-lat">
        <path d="M-85.8 -70.2A85.8 18.9 0 0 0 85.8 -70.2"/>
        <path d="M-112 0A112 24.6 0 0 0 112 0"/>
        <path d="M-85.8 70.2A85.8 18.9 0 0 0 85.8 70.2"/>
      </g>
    </defs>
    <use href="#P-lat" transform="translate(0 1.4)" stroke="#e7d7f0" stroke-opacity="0.22" stroke-width="0.9"/>
    <use href="#P-lat" stroke="#2a1838" stroke-opacity="0.6" stroke-width="1.1"/>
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

/** One broad meadow continent across the lower half with three silk ribbons, a north isle and two islets. */
const LAND = `<g data-part="land" clip-path="url(#P-clip)">
  <defs>
    <linearGradient id="P-terrain" gradientUnits="userSpaceOnUse" x1="80" y1="140" x2="250" y2="250">
      <stop offset="0" stop-color="#fbf1e4"/>
      <stop offset="0.5" stop-color="#f6dcd2"/>
      <stop offset="1" stop-color="#e7b9c4"/>
    </linearGradient>
    <pattern id="P-stipple" patternUnits="userSpaceOnUse" width="9" height="9" patternTransform="rotate(18)">
      <circle cx="2" cy="2.5" r="0.7" fill="#b96f8f" fill-opacity="0.5"/>
      <circle cx="6.5" cy="6.8" r="0.6" fill="#b96f8f" fill-opacity="0.35"/>
      <circle cx="6.8" cy="1.6" r="0.5" fill="#f4f4f0" fill-opacity="0.7"/>
    </pattern>
    <g id="P-landmass">
      <path d="M72 176C78 160 96 152 112 156C124 159 132 146 146 140C160 134 176 136 188 144C198 151 204 142 216 140C230 138 244 148 250 162C256 176 252 192 244 204C236 216 224 228 208 234C192 240 178 232 164 236C150 240 140 250 124 246C108 242 104 228 94 220C84 212 68 194 72 176Z"/>
      <path d="M112 96C116 88 128 86 136 91C143 96 143 106 136 111C128 116 116 114 112 107C110 103 110 99 112 96Z"/>
      <path d="M196 100C198 96 204 96 207 100C209 104 206 108 201 108C197 107 194 104 196 100Z"/>
      <path d="M214 114C216 111 221 112 222 115C223 118 220 120 217 120C215 119 213 117 214 114Z"/>
    </g>
    <g id="P-ribbons">
      <path id="P-ribbon-a" pathLength="100" d="M92 172C108 160 124 178 142 166C160 154 176 168 194 158C208 150 222 160 234 157"/>
      <path id="P-ribbon-b" pathLength="100" d="M98 212C114 204 130 220 150 212C168 205 184 216 204 206C216 200 226 202 236 194"/>
      <path id="P-ribbon-c" pathLength="100" d="M118 232C132 224 146 238 162 228C178 219 192 230 208 222C216 218 222 218 226 212"/>
    </g>
  </defs>
  <use data-part="shallows" href="#P-landmass" fill="none" stroke="#e7d7f0" stroke-opacity="0.32" stroke-width="7" stroke-linejoin="round"/>
  <use data-part="terrain" href="#P-landmass" fill="url(#P-terrain)"/>
  <g data-part="folds" fill="#c98aa3" fill-opacity="0.24">
    <path d="M108 176C120 168 140 172 148 182C154 190 146 198 134 198C122 198 110 194 104 186C102 182 104 178 108 176Z"/>
    <path d="M168 156C178 150 196 152 202 160C206 167 198 174 188 174C178 174 168 170 165 164C164 161 165 158 168 156Z"/>
    <path d="M130 214C140 208 156 210 162 218C166 225 158 232 148 232C138 232 128 228 126 222C125 219 127 216 130 214Z"/>
  </g>
  <use data-part="stipple" href="#P-landmass" fill="url(#P-stipple)"/>
  <g data-part="ribbons" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <use href="#P-ribbons" stroke="#5a3470" stroke-opacity="0.5" stroke-width="4.4"/>
    <use href="#P-ribbons" stroke="#c9a6d6" stroke-width="2.6"/>
    <g stroke="#f4f4f0" stroke-width="2.6" stroke-dasharray="14 86">
      <use data-part="sheen" style="--i:0" href="#P-ribbon-a" stroke-dashoffset="-22"/>
      <use data-part="sheen" style="--i:1" href="#P-ribbon-b" stroke-dashoffset="-58"/>
      <use data-part="sheen" style="--i:2" href="#P-ribbon-c" stroke-dashoffset="-36"/>
    </g>
  </g>
  <use data-part="coast" href="#P-landmass" fill="none" stroke="#2a1838" stroke-width="1.5" stroke-linejoin="round"/>
</g>`;

/** Long gauze drapes; a 240-unit tile drawn twice for a seamless drift. */
const VEIL = `<g data-part="veil" clip-path="url(#P-clip)" transform="rotate(-8 160 160)">
  <defs>
    <filter id="P-gauze" filterUnits="userSpaceOnUse" x="36" y="40" width="248" height="240" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.01 0.05" numOctaves="2" seed="73" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feGaussianBlur in="d" stdDeviation="1.1"/>
    </filter>
    <g id="P-drapes">
      <path d="M64 88Q110 76 160 82Q190 85 204 91Q166 99 118 97Q84 96 64 88Z"/>
      <path d="M140 118Q190 106 240 111Q256 113 264 118Q232 126 190 125Q158 124 140 118Z"/>
      <path d="M56 152Q90 143 128 146Q146 147 156 152Q130 158 96 157Q70 157 56 152Z"/>
      <path d="M150 184Q196 174 244 178Q258 179 264 184Q236 191 196 190Q166 189 150 184Z"/>
      <path d="M70 214Q104 206 140 209Q158 210 168 215Q142 221 108 220Q84 220 70 214Z"/>
      <path d="M150 244Q176 238 204 240.5Q186 245.5 150 244Z"/>
    </g>
    <g id="P-veiltile">
      <use data-part="drape-shadow" href="#P-drapes" transform="translate(2 3)" fill="#2a1838" fill-opacity="0.2"/>
      <use data-part="drapes" href="#P-drapes" fill="#f4f4f0" fill-opacity="0.45"/>
    </g>
  </defs>
  <g data-part="veil-drift">
    <use href="#P-veiltile" filter="url(#P-gauze)"/>
    <use href="#P-veiltile" transform="translate(-240 0)" filter="url(#P-gauze)"/>
  </g>
</g>`;

/** Above SHADE: loom lamps in rows between the ribbons on the dusk and night side. Part of the resting picture. */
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
  <g data-part="lamp" style="--i:0"><circle cx="238" cy="166" r="6" fill="url(#P-halo)"/><circle cx="238" cy="166" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:1"><circle cx="222" cy="169" r="5.5" fill="url(#P-halo)"/><circle cx="222" cy="169" r="1.5" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:2"><circle cx="206" cy="169" r="5" fill="url(#P-halo)"/><circle cx="206" cy="169" r="1.4" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:3"><circle cx="243" cy="186" r="6.5" fill="url(#P-halo)"/><circle cx="243" cy="186" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:4"><circle cx="228" cy="188" r="7" fill="url(#P-halo-red)"/><circle cx="228" cy="188" r="2" fill="#e2665e"/></g>
  <g data-part="lamp" style="--i:5"><circle cx="232" cy="206" r="6.5" fill="url(#P-halo)"/><circle cx="232" cy="206" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:6"><circle cx="213" cy="212" r="5.5" fill="url(#P-halo)"/><circle cx="213" cy="212" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:7"><circle cx="196" cy="217" r="5.5" fill="url(#P-halo)"/><circle cx="196" cy="217" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:8"><circle cx="176" cy="217" r="5.5" fill="url(#P-halo-red)"/><circle cx="176" cy="217" r="1.7" fill="#e2665e"/></g>
  <g data-part="lamp" style="--i:9"><circle cx="200" cy="196" r="5" fill="url(#P-halo)"/><circle cx="200" cy="196" r="1.4" fill="#ffd27a"/></g>
</g>`;

/** Above land and clouds: limb darkening, the night side, and the lit rim. */
const SHADE = `<g data-part="shade" clip-path="url(#P-clip)">
  <circle data-part="limb" cx="160" cy="160" r="112" fill="url(#P-limb)"/>
  <circle data-part="terminator" cx="160" cy="160" r="112" fill="url(#P-night)"/>
  <circle data-part="rim-light" cx="160" cy="160" r="110.25" fill="none" stroke="url(#P-rimlight)" stroke-width="3.5"/>
</g>`;

/** After LIGHTS: the near half of the ring, with a dark keyline so it reads over land. */
const RING_FRONT = `<g data-part="ring" data-side="front" transform="translate(160 160) rotate(-8)">
  <g data-part="ring-keyline" opacity="0.5">
    <path d="M-148 0A148 32.56 0 0 0 148 0L134 0A134 29.48 0 0 1 -134 0Z" fill="#0e1420" stroke="#0e1420" stroke-width="3" stroke-linejoin="round"/>
  </g>
  <path data-part="ring-band" d="M-148 0A148 32.56 0 0 0 148 0L134 0A134 29.48 0 0 1 -134 0Z" fill="#d9c7e6" fill-opacity="0.2"/>
  <g data-part="ring-ticks" fill="none" transform="scale(1 0.22)">
    <path d="M-141 0A141 141 0 0 0 141 0" pathLength="120" stroke="#a78bbd" stroke-width="8" stroke-dasharray="1 3"/>
    <path d="M-141 0A141 141 0 0 0 141 0" pathLength="120" stroke="#d9c7e6" stroke-width="12" stroke-dasharray="1.2 18.8"/>
  </g>
  <g data-part="ring-lines" fill="none" stroke="url(#P-lilac)" stroke-width="1.6" stroke-linecap="round">
    <path d="M-148 0A148 32.56 0 0 0 148 0"/>
    <path d="M-134 0A134 29.48 0 0 0 134 0"/>
  </g>
</g>`;

const withPrefix = (markup: string, prefix: string) => markup.replace(/\bP-/g, `${prefix}-`);

/** The planet's inner markup with ids prefixed by `prefix` (letters, digits, hyphens). */
export function silkMeadowInner(prefix: string) {
  return withPrefix([DEFS, RING_BACK, ATMOSPHERE, SPHERE, HATCH, LAND, VEIL, SHADE, LAMPS, RING_FRONT].join("\n"), prefix);
}
