/**
 * Bamboo Reach (HSK 2), v2 planet art. Markup is the advisor's, pasted
 * verbatim (CLAUDE.md "Complex SVG work") from Lantern Haven's layers with a
 * cinnabar-red sea (recoloured from celadon), one long grove continent, a
 * river, drifting mist and a rose-silver ring; `P` in each id is replaced by a per-instance prefix.
 *
 * Paint order: RING_BACK, ATMOSPHERE, SPHERE, HATCH, LAND, MIST, SHADE,
 * LAMPS, RING_FRONT. Every surface layer clips to `url(#P-clip)`.
 */

export const BAMBOO_REACH_VIEWBOX = "0 0 320 320";

const DEFS = `<defs>
  <clipPath id="P-clip"><circle cx="160" cy="160" r="112"/></clipPath>
  <radialGradient id="P-sea" gradientUnits="userSpaceOnUse" cx="118" cy="110" r="196">
    <stop offset="0" stop-color="#f4b3aa"/>
    <stop offset="0.25" stop-color="#e2665e"/>
    <stop offset="0.6" stop-color="#c8423b"/>
    <stop offset="1" stop-color="#7a2220"/>
  </radialGradient>
  <radialGradient id="P-gloss">
    <stop offset="0" stop-color="#f4f4f0" stop-opacity="0.34"/>
    <stop offset="0.6" stop-color="#f6d6cf" stop-opacity="0.1"/>
    <stop offset="1" stop-color="#f6d6cf" stop-opacity="0"/>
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
    <stop offset="0.4" stop-color="#f6d6cf" stop-opacity="0.4"/>
    <stop offset="0.68" stop-color="#f6d6cf" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="P-air" gradientUnits="userSpaceOnUse" cx="150" cy="148" r="134">
    <stop offset="0.68" stop-color="#f6d6cf" stop-opacity="0"/>
    <stop offset="0.715" stop-color="#f6d6cf" stop-opacity="0.46"/>
    <stop offset="0.86" stop-color="#e29a92" stop-opacity="0.16"/>
    <stop offset="1" stop-color="#e29a92" stop-opacity="0"/>
  </radialGradient>
</defs>`;

/** Before ATMOSPHERE: the far half of the engraved brass ring, tilted -18deg with the equator. */
const RING_BACK = `<g data-part="ring" data-side="back" transform="translate(160 160) rotate(14)" opacity="0.78">
  <defs>
    <linearGradient id="P-jade" gradientUnits="userSpaceOnUse" x1="-148" y1="-30" x2="148" y2="30">
      <stop offset="0" stop-color="#f4f4f0"/>
      <stop offset="0.45" stop-color="#f6d6cf"/>
      <stop offset="1" stop-color="#e29a92"/>
    </linearGradient>
  </defs>
  <path data-part="ring-band" d="M148 0A148 32.56 0 0 0 -148 0L-134 0A134 29.48 0 0 1 134 0Z" fill="#f6d6cf" fill-opacity="0.2"/>
  <g data-part="ring-ticks" fill="none" transform="scale(1 0.22)">
    <path d="M141 0A141 141 0 0 0 -141 0" pathLength="120" stroke="#e29a92" stroke-width="8" stroke-dasharray="1 3"/>
    <path d="M141 0A141 141 0 0 0 -141 0" pathLength="120" stroke="#f6d6cf" stroke-width="12" stroke-dasharray="1.2 18.8"/>
  </g>
  <g data-part="ring-lines" fill="none" stroke="url(#P-jade)" stroke-width="1.6" stroke-linecap="round">
    <path d="M148 0A148 32.56 0 0 0 -148 0"/>
    <path d="M134 0A134 29.48 0 0 0 -134 0"/>
  </g>
</g>`;

/** Behind the sphere: offset glow (thick toward the light) and a fine outline. */
const ATMOSPHERE = `<g data-part="atmosphere">
  <circle cx="150" cy="148" r="134" fill="url(#P-air)"/>
  <circle cx="160" cy="160" r="112.75" fill="none" stroke="#e29a92" stroke-opacity="0.5" stroke-width="1.5"/>
</g>`;

const SPHERE = `<g data-part="sphere" clip-path="url(#P-clip)">
  <circle cx="160" cy="160" r="112" fill="url(#P-sea)"/>
  <ellipse data-part="gloss" cx="116" cy="106" rx="52" ry="36" transform="rotate(-38 116 106)" fill="url(#P-gloss)"/>
</g>`;

/** Between SPHERE and LAND: tilted latitude arcs and engraved penumbra hatching. */
const HATCH = `<g data-part="hatch" clip-path="url(#P-clip)" fill="none">
  <g data-part="graticule" transform="translate(160 160) rotate(14)" stroke-linecap="round">
    <defs>
      <g id="P-lat">
        <path d="M-85.8 -70.2A85.8 18.9 0 0 0 85.8 -70.2"/>
        <path d="M-112 0A112 24.6 0 0 0 112 0"/>
        <path d="M-85.8 70.2A85.8 18.9 0 0 0 85.8 70.2"/>
      </g>
    </defs>
    <use href="#P-lat" transform="translate(0 1.4)" stroke="#f4f4f0" stroke-opacity="0.5" stroke-width="0.9"/>
    <use href="#P-lat" stroke="#5a1816" stroke-opacity="0.4" stroke-width="1.1"/>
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

/** One long diagonal continent (the Reach), a west isle and islets; grove hatching and a river. */
const LAND = `<g data-part="land" clip-path="url(#P-clip)">
  <defs>
    <linearGradient id="P-terrain" gradientUnits="userSpaceOnUse" x1="90" y1="70" x2="240" y2="250">
      <stop offset="0" stop-color="#6fb391"/>
      <stop offset="0.5" stop-color="#3f8f6b"/>
      <stop offset="1" stop-color="#27604a"/>
    </linearGradient>
    <pattern id="P-grove" patternUnits="userSpaceOnUse" width="7" height="18" patternTransform="rotate(-6)">
      <path d="M2 0V18M5.5 0V18" fill="none" stroke="#cfe9da" stroke-opacity="0.36" stroke-width="0.9"/>
      <path d="M0.9 6H3.1M4.4 14H6.6" fill="none" stroke="#173a2c" stroke-opacity="0.6" stroke-width="0.8"/>
    </pattern>
    <g id="P-landmass">
      <path d="M112 78C120 68 136 64 150 68C162 71 170 80 182 84C196 89 208 96 214 110C219 121 214 132 220 143C226 154 236 162 236 176C236 190 226 198 222 210C218 222 220 236 210 246C202 254 188 256 180 248C172 240 178 228 174 218C170 208 160 204 156 194C152 184 158 172 152 162C146 152 134 150 128 140C122 130 128 118 122 108C117 99 104 92 112 78Z"/>
      <path d="M82 168C86 158 98 156 106 162C114 168 112 178 118 186C124 194 130 202 124 212C118 222 104 222 96 214C88 206 92 196 86 188C81 181 79 175 82 168Z"/>
      <path d="M78 120C80 115 87 115 90 120C92 125 88 129 83 128C79 127 76 124 78 120Z"/>
      <path d="M128 232C131 227 139 228 142 233C144 238 140 242 135 241C130 240 126 237 128 232Z"/>
      <path d="M100 236C102 232 108 233 110 237C111 240 108 243 104 242C101 241 99 239 100 236Z"/>
    </g>
    <path id="P-river" d="M166 98C176 112 160 124 172 138C182 150 198 152 198 170C198 186 186 194 192 210C196 222 202 236 196 253M214 150C208 156 202 160 198 168"/>
  </defs>
  <use data-part="shallows" href="#P-landmass" fill="none" stroke="#e2665e" stroke-opacity="0.3" stroke-width="7" stroke-linejoin="round"/>
  <use data-part="terrain" href="#P-landmass" fill="url(#P-terrain)"/>
  <g data-part="ridges" fill="#173a2c" fill-opacity="0.3">
    <path d="M138 96C146 88 164 88 176 96C186 103 190 116 182 124C172 132 152 130 142 122C134 115 132 104 138 96Z"/>
    <path d="M184 164C192 156 210 158 218 168C226 178 222 194 212 200C200 206 186 200 180 190C175 181 178 171 184 164Z"/>
  </g>
  <use data-part="groves" href="#P-landmass" fill="url(#P-grove)"/>
  <g data-part="river" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <use href="#P-river" stroke="#173a2c" stroke-opacity="0.45" stroke-width="3.8"/>
    <use href="#P-river" stroke="#f4f4f0" stroke-opacity="0.92" stroke-width="2"/>
  </g>
  <use data-part="coast" href="#P-landmass" fill="none" stroke="#173a2c" stroke-width="1.5" stroke-linejoin="round"/>
</g>`;

/** Mist bands over the groves; a 240-unit tile drawn twice for a seamless drift. */
const MIST = `<g data-part="mist" clip-path="url(#P-clip)" transform="rotate(14 160 160)">
  <defs>
    <filter id="P-haze" filterUnits="userSpaceOnUse" x="36" y="40" width="248" height="240" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.02 0.09" numOctaves="2" seed="23" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feGaussianBlur in="d" stdDeviation="1.4"/>
    </filter>
    <g id="P-bands">
      <path d="M100 70Q118 65 138 67Q150 68 158 71Q142 75 122 74Q108 74 100 70Z"/>
      <path d="M70 96Q104 86 142 90Q170 91 186 97Q160 104 122 102Q90 102 70 96Z"/>
      <path d="M150 122Q186 112 226 116Q250 117 262 123Q236 129 200 128Q168 128 150 122Z"/>
      <path d="M58 150Q84 142 114 145Q136 146 148 151Q126 157 98 156Q72 156 58 150Z"/>
      <path d="M128 176Q166 166 208 170Q236 171 252 177Q224 184 184 183Q148 183 128 176Z"/>
      <path d="M76 206Q102 199 132 201.5Q152 202 164 207Q142 212 114 211Q90 211 76 206Z"/>
      <path d="M156 230Q184 222 214 225Q232 226 242 231Q222 236 194 235Q170 235 156 230Z"/>
    </g>
    <g id="P-misttile">
      <use data-part="mist-shadow" href="#P-bands" transform="translate(2 3)" fill="#5a1816" fill-opacity="0.2"/>
      <use data-part="bands" href="#P-bands" fill="#f4f4f0" fill-opacity="0.66"/>
    </g>
  </defs>
  <g data-part="mist-drift">
    <use href="#P-misttile" filter="url(#P-haze)"/>
    <use href="#P-misttile" transform="translate(-240 0)" filter="url(#P-haze)"/>
  </g>
</g>`;

/** Above SHADE: grove lamps on the night-side coast and river mouth. Part of the resting picture. */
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
  <g data-part="lamp" style="--i:0"><circle cx="232" cy="174" r="6" fill="url(#P-halo)"/><circle cx="232" cy="174" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:1"><circle cx="226" cy="192" r="6.5" fill="url(#P-halo)"/><circle cx="226" cy="192" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:2"><circle cx="218" cy="208" r="6" fill="url(#P-halo)"/><circle cx="218" cy="208" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:3"><circle cx="214" cy="224" r="7" fill="url(#P-halo-red)"/><circle cx="214" cy="224" r="2" fill="#e2665e"/></g>
  <g data-part="lamp" style="--i:4"><circle cx="204" cy="240" r="6.5" fill="url(#P-halo)"/><circle cx="204" cy="240" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:5"><circle cx="190" cy="244" r="6.5" fill="url(#P-halo)"/><circle cx="190" cy="244" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:6"><circle cx="184" cy="228" r="5.5" fill="url(#P-halo)"/><circle cx="184" cy="228" r="1.5" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:7"><circle cx="206" cy="186" r="5" fill="url(#P-halo)"/><circle cx="206" cy="186" r="1.4" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:8"><circle cx="135" cy="235" r="5" fill="url(#P-halo)"/><circle cx="135" cy="235" r="1.4" fill="#ffd27a"/></g>
</g>`;

/** Above land and clouds: limb darkening, the night side, and the lit rim. */
const SHADE = `<g data-part="shade" clip-path="url(#P-clip)">
  <circle data-part="limb" cx="160" cy="160" r="112" fill="url(#P-limb)"/>
  <circle data-part="terminator" cx="160" cy="160" r="112" fill="url(#P-night)"/>
  <circle data-part="rim-light" cx="160" cy="160" r="110.25" fill="none" stroke="url(#P-rimlight)" stroke-width="3.5"/>
</g>`;

/** After LIGHTS: the near half of the ring, with a dark keyline so it reads over land. */
const RING_FRONT = `<g data-part="ring" data-side="front" transform="translate(160 160) rotate(14)">
  <g data-part="ring-keyline" opacity="0.5">
    <path d="M-148 0A148 32.56 0 0 0 148 0L134 0A134 29.48 0 0 1 -134 0Z" fill="#0e1420" stroke="#0e1420" stroke-width="3" stroke-linejoin="round"/>
  </g>
  <path data-part="ring-band" d="M-148 0A148 32.56 0 0 0 148 0L134 0A134 29.48 0 0 1 -134 0Z" fill="#f6d6cf" fill-opacity="0.2"/>
  <g data-part="ring-ticks" fill="none" transform="scale(1 0.22)">
    <path d="M-141 0A141 141 0 0 0 141 0" pathLength="120" stroke="#e29a92" stroke-width="8" stroke-dasharray="1 3"/>
    <path d="M-141 0A141 141 0 0 0 141 0" pathLength="120" stroke="#f6d6cf" stroke-width="12" stroke-dasharray="1.2 18.8"/>
  </g>
  <g data-part="ring-lines" fill="none" stroke="url(#P-jade)" stroke-width="1.6" stroke-linecap="round">
    <path d="M-148 0A148 32.56 0 0 0 148 0"/>
    <path d="M-134 0A134 29.48 0 0 0 134 0"/>
  </g>
</g>`;

const withPrefix = (markup: string, prefix: string) => markup.replace(/\bP-/g, `${prefix}-`);

/** The planet's inner markup with ids prefixed by `prefix` (letters, digits, hyphens). */
export function bambooReachInner(prefix: string) {
  return withPrefix([DEFS, RING_BACK, ATMOSPHERE, SPHERE, HATCH, LAND, MIST, SHADE, LAMPS, RING_FRONT].join("\n"), prefix);
}
