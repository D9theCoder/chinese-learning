/**
 * Jade Harbour (HSK 3), v2 planet art. Markup is the advisor's, pasted
 * verbatim (CLAUDE.md "Complex SVG work") from Lantern Haven's layers with a
 * deep blue sea (recoloured from jade), a pale stone continent curled round a harbour bay, thin
 * drifting cirrus, a sweeping lighthouse beam and a cinnabar-bronze ring; `P`
 * in each id is replaced by a per-instance prefix.
 *
 * Paint order: RING_BACK, ATMOSPHERE, SPHERE, HATCH, LAND, CIRRUS, SHADE,
 * LAMPS, RING_FRONT. Every surface layer clips to `url(#P-clip)`.
 */

export const JADE_HARBOUR_VIEWBOX = "0 0 320 320";

const DEFS = `<defs>
  <clipPath id="P-clip"><circle cx="160" cy="160" r="112"/></clipPath>
  <radialGradient id="P-sea" gradientUnits="userSpaceOnUse" cx="118" cy="110" r="196">
    <stop offset="0" stop-color="#4a7db5"/>
    <stop offset="0.3" stop-color="#2a5a92"/>
    <stop offset="0.62" stop-color="#12294a"/>
    <stop offset="1" stop-color="#0e1420"/>
  </radialGradient>
  <radialGradient id="P-gloss">
    <stop offset="0" stop-color="#f4f4f0" stop-opacity="0.34"/>
    <stop offset="0.6" stop-color="#d3e4f5" stop-opacity="0.1"/>
    <stop offset="1" stop-color="#d3e4f5" stop-opacity="0"/>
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
    <stop offset="0.4" stop-color="#d3e4f5" stop-opacity="0.4"/>
    <stop offset="0.68" stop-color="#d3e4f5" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="P-air" gradientUnits="userSpaceOnUse" cx="150" cy="148" r="134">
    <stop offset="0.68" stop-color="#d3e4f5" stop-opacity="0"/>
    <stop offset="0.715" stop-color="#d3e4f5" stop-opacity="0.46"/>
    <stop offset="0.86" stop-color="#8fb4de" stop-opacity="0.16"/>
    <stop offset="1" stop-color="#8fb4de" stop-opacity="0"/>
  </radialGradient>
</defs>`;

/** Before ATMOSPHERE: the far half of the engraved brass ring, tilted -18deg with the equator. */
const RING_BACK = `<g data-part="ring" data-side="back" transform="translate(160 160) rotate(-30)" opacity="0.78">
  <defs>
    <linearGradient id="P-bronze" gradientUnits="userSpaceOnUse" x1="-148" y1="-30" x2="148" y2="30">
      <stop offset="0" stop-color="#ecd08a"/>
      <stop offset="0.45" stop-color="#e2665e"/>
      <stop offset="1" stop-color="#c8423b"/>
    </linearGradient>
  </defs>
  <path data-part="ring-band" d="M148 0A148 32.56 0 0 0 -148 0L-134 0A134 29.48 0 0 1 134 0Z" fill="#e2665e" fill-opacity="0.2"/>
  <g data-part="ring-ticks" fill="none" transform="scale(1 0.22)">
    <path d="M141 0A141 141 0 0 0 -141 0" pathLength="120" stroke="#c8423b" stroke-width="8" stroke-dasharray="1 3"/>
    <path d="M141 0A141 141 0 0 0 -141 0" pathLength="120" stroke="#e2665e" stroke-width="12" stroke-dasharray="1.2 18.8"/>
  </g>
  <g data-part="ring-lines" fill="none" stroke="url(#P-bronze)" stroke-width="1.6" stroke-linecap="round">
    <path d="M148 0A148 32.56 0 0 0 -148 0"/>
    <path d="M134 0A134 29.48 0 0 0 -134 0"/>
  </g>
</g>`;

/** Behind the sphere: offset glow (thick toward the light) and a fine outline. */
const ATMOSPHERE = `<g data-part="atmosphere">
  <circle cx="150" cy="148" r="134" fill="url(#P-air)"/>
  <circle cx="160" cy="160" r="112.75" fill="none" stroke="#8fb4de" stroke-opacity="0.5" stroke-width="1.5"/>
</g>`;

const SPHERE = `<g data-part="sphere" clip-path="url(#P-clip)">
  <circle cx="160" cy="160" r="112" fill="url(#P-sea)"/>
  <ellipse data-part="gloss" cx="116" cy="106" rx="52" ry="36" transform="rotate(-38 116 106)" fill="url(#P-gloss)"/>
</g>`;

/** Between SPHERE and LAND: tilted latitude arcs and engraved penumbra hatching. */
const HATCH = `<g data-part="hatch" clip-path="url(#P-clip)" fill="none">
  <g data-part="graticule" transform="translate(160 160) rotate(-30)" stroke-linecap="round">
    <defs>
      <g id="P-lat">
        <path d="M-85.8 -70.2A85.8 18.9 0 0 0 85.8 -70.2"/>
        <path d="M-112 0A112 24.6 0 0 0 112 0"/>
        <path d="M-85.8 70.2A85.8 18.9 0 0 0 85.8 70.2"/>
      </g>
    </defs>
    <use href="#P-lat" transform="translate(0 1.4)" stroke="#d3e4f5" stroke-opacity="0.22" stroke-width="0.9"/>
    <use href="#P-lat" stroke="#12294a" stroke-opacity="0.6" stroke-width="1.1"/>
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

/** A stone continent curled round a harbour bay (mouth to the west), an isle and two breakwater islets. */
const LAND = `<g data-part="land" clip-path="url(#P-clip)">
  <defs>
    <linearGradient id="P-terrain" gradientUnits="userSpaceOnUse" x1="120" y1="110" x2="250" y2="240">
      <stop offset="0" stop-color="#f4f4f0"/>
      <stop offset="0.55" stop-color="#efefeb"/>
      <stop offset="1" stop-color="#d3e4f5"/>
    </linearGradient>
    <g id="P-landmass">
      <path d="M136 160C134 146 142 130 156 122C170 114 190 112 206 118C224 124 240 136 248 152C256 168 254 190 246 206C238 222 222 234 204 238C186 242 166 238 152 228C140 220 132 206 134 194C136 188 146 188 154 190C162 193 176 204 186 202C200 200 210 190 210 176C210 162 200 152 186 150C174 148 164 152 158 160C152 166 142 166 136 160Z"/>
      <path d="M84 112C88 102 102 98 112 104C120 109 122 120 116 128C110 136 96 136 88 130C82 125 81 118 84 112Z"/>
      <path d="M108 166C110 162 117 163 119 167C120 171 116 174 112 173C109 172 107 169 108 166Z"/>
      <path d="M110 192C112 188 119 189 121 193C122 197 118 200 114 199C111 198 109 195 110 192Z"/>
    </g>
  </defs>
  <g data-part="bay" fill="#7fb0dd" fill-opacity="0.55">
    <circle cx="184" cy="176" r="30"/>
    <ellipse cx="146" cy="176" rx="18" ry="13"/>
  </g>
  <path data-part="waves" fill="none" stroke="#d3e4f5" stroke-opacity="0.4" stroke-width="1" stroke-linecap="round" d="M62 150q5 -3 10 0M80 162q5 -3 10 0M64 178q5 -3 10 0M84 186q5 -3 10 0M76 202q5 -3 10 0M96 214q5 -3 10 0M116 236q5 -3 10 0M134 98q5 -3 10 0M176 96q5 -3 10 0M124 180q4 -2.5 8 0M168 172q5 -3 10 0M186 186q5 -3 10 0M190 164q5 -3 10 0"/>
  <use data-part="shallows" href="#P-landmass" fill="none" stroke="#8fb4de" stroke-opacity="0.4" stroke-width="8" stroke-linejoin="round"/>
  <use data-part="terrain" href="#P-landmass" fill="url(#P-terrain)"/>
  <path data-part="terraces" fill="none" stroke="#8fb4de" stroke-opacity="0.9" stroke-width="1.1" stroke-linecap="round" d="M162.2 144.9A38 38 0 1 1 162.2 207.1M159 132.7A50 50 0 1 1 159 219.3M234.2 147A58 58 0 0 1 213 226.2M90 122Q100 116 112 120"/>
  <g data-part="roofs">
    <path fill="#c8423b" d="M171.2 143.5h3v3h-3zM182.5 141.5h3v3h-3zM193.8 143.5h3v3h-3zM205.8 151.2h3v3h-3zM148.5 140.5h3v3h-3zM152.5 129.5h3v3h-3zM98.5 114.5h3v3h-3z"/>
    <path fill="#b4872a" d="M171.1 132h3v3h-3zM190.1 131.2h3v3h-3zM207.7 138.5h3v3h-3zM220.6 152.5h3v3h-3z"/>
  </g>
  <use data-part="coast" href="#P-landmass" fill="none" stroke="#12294a" stroke-width="1.5" stroke-linejoin="round"/>
</g>`;

/** High thin cirrus; a 240-unit tile drawn twice for a seamless drift. */
const CIRRUS = `<g data-part="cirrus" clip-path="url(#P-clip)" transform="rotate(-30 160 160)">
  <defs>
    <filter id="P-veil" filterUnits="userSpaceOnUse" x="36" y="40" width="248" height="240" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.015 0.14" numOctaves="2" seed="41" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feGaussianBlur in="d" stdDeviation="0.5"/>
    </filter>
    <g id="P-streaks">
      <path d="M96 66Q126 60 160 63Q130 67 96 66Z"/>
      <path d="M150 84Q196 76 244 81Q200 87 150 84Z"/>
      <path d="M60 108Q96 101 136 105Q100 110 60 108Z"/>
      <path d="M170 126Q210 119 254 123Q214 129 170 126Z"/>
      <path d="M84 150Q112 145 142 148Q114 152 84 150Z"/>
      <path d="M150 196Q196 189 246 193Q200 199 150 196Z"/>
      <path d="M70 222Q104 216 140 219Q106 224 70 222Z"/>
      <path d="M140 250Q170 245 204 248Q172 252 140 250Z"/>
    </g>
    <g id="P-cirrustile">
      <use data-part="streak-shadow" href="#P-streaks" transform="translate(2 3)" fill="#0e1420" fill-opacity="0.22"/>
      <use data-part="streaks" href="#P-streaks" fill="#f4f4f0" fill-opacity="0.6"/>
    </g>
  </defs>
  <g data-part="cirrus-drift">
    <use href="#P-cirrustile" filter="url(#P-veil)"/>
    <use href="#P-cirrustile" transform="translate(-240 0)" filter="url(#P-veil)"/>
  </g>
</g>`;

/** Above SHADE: the lighthouse and its beam on the north arm, harbour lamps on the dusk and night shore. */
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
    <linearGradient id="P-beam">
      <stop offset="0" stop-color="#ffd27a" stop-opacity="0.7"/>
      <stop offset="1" stop-color="#ffd27a" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <g data-part="lighthouse" transform="translate(143 154)">
    <g data-part="beam"><path transform="rotate(28)" d="M0 0L64 -9A64.63 64.63 0 0 1 64 9Z" fill="url(#P-beam)"/></g>
    <circle r="5.5" fill="url(#P-halo)"/>
    <circle r="2.2" fill="#f4f4f0"/>
  </g>
  <g data-part="lamp" style="--i:0"><circle cx="215" cy="176" r="6" fill="url(#P-halo)"/><circle cx="215" cy="176" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:1"><circle cx="211" cy="195" r="6.5" fill="url(#P-halo)"/><circle cx="211" cy="195" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:2"><circle cx="196" cy="207" r="7" fill="url(#P-halo-red)"/><circle cx="196" cy="207" r="2" fill="#e2665e"/></g>
  <g data-part="lamp" style="--i:3"><circle cx="174" cy="208" r="6" fill="url(#P-halo)"/><circle cx="174" cy="208" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:4"><circle cx="244" cy="186" r="5.5" fill="url(#P-halo)"/><circle cx="244" cy="186" r="1.5" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:5"><circle cx="236" cy="206" r="6.5" fill="url(#P-halo)"/><circle cx="236" cy="206" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:6"><circle cx="222" cy="218" r="7" fill="url(#P-halo-red)"/><circle cx="222" cy="218" r="2" fill="#e2665e"/></g>
  <g data-part="lamp" style="--i:7"><circle cx="206" cy="228" r="6.5" fill="url(#P-halo)"/><circle cx="206" cy="228" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:8"><circle cx="186" cy="230" r="6" fill="url(#P-halo)"/><circle cx="186" cy="230" r="1.6" fill="#ffd27a"/></g>
  <g data-part="lamp" style="--i:9"><circle cx="232" cy="170" r="5" fill="url(#P-halo)"/><circle cx="232" cy="170" r="1.4" fill="#ffd27a"/></g>
</g>`;

/** Above land and clouds: limb darkening, the night side, and the lit rim. */
const SHADE = `<g data-part="shade" clip-path="url(#P-clip)">
  <circle data-part="limb" cx="160" cy="160" r="112" fill="url(#P-limb)"/>
  <circle data-part="terminator" cx="160" cy="160" r="112" fill="url(#P-night)"/>
  <circle data-part="rim-light" cx="160" cy="160" r="110.25" fill="none" stroke="url(#P-rimlight)" stroke-width="3.5"/>
</g>`;

/** After LIGHTS: the near half of the ring, with a dark keyline so it reads over land. */
const RING_FRONT = `<g data-part="ring" data-side="front" transform="translate(160 160) rotate(-30)">
  <g data-part="ring-keyline" opacity="0.5">
    <path d="M-148 0A148 32.56 0 0 0 148 0L134 0A134 29.48 0 0 1 -134 0Z" fill="#0e1420" stroke="#0e1420" stroke-width="3" stroke-linejoin="round"/>
  </g>
  <path data-part="ring-band" d="M-148 0A148 32.56 0 0 0 148 0L134 0A134 29.48 0 0 1 -134 0Z" fill="#e2665e" fill-opacity="0.2"/>
  <g data-part="ring-ticks" fill="none" transform="scale(1 0.22)">
    <path d="M-141 0A141 141 0 0 0 141 0" pathLength="120" stroke="#c8423b" stroke-width="8" stroke-dasharray="1 3"/>
    <path d="M-141 0A141 141 0 0 0 141 0" pathLength="120" stroke="#e2665e" stroke-width="12" stroke-dasharray="1.2 18.8"/>
  </g>
  <g data-part="ring-lines" fill="none" stroke="url(#P-bronze)" stroke-width="1.6" stroke-linecap="round">
    <path d="M-148 0A148 32.56 0 0 0 148 0"/>
    <path d="M-134 0A134 29.48 0 0 0 134 0"/>
  </g>
</g>`;

const withPrefix = (markup: string, prefix: string) => markup.replace(/\bP-/g, `${prefix}-`);

/** The planet's inner markup with ids prefixed by `prefix` (letters, digits, hyphens). */
export function jadeHarbourInner(prefix: string) {
  return withPrefix([DEFS, RING_BACK, ATMOSPHERE, SPHERE, HATCH, LAND, CIRRUS, SHADE, LAMPS, RING_FRONT].join("\n"), prefix);
}
