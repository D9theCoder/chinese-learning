/**
 * Lantern Haven (HSK 1), the v2 sample planet. Markup is the advisor's,
 * pasted verbatim (CLAUDE.md "Complex SVG work"); `P` in each id is replaced
 * by a per-instance prefix so several planets can share a page.
 *
 * Paint order: RING_BACK, ATMOSPHERE, SPHERE, HATCH, LAND, CLOUDS, SHADE,
 * LIGHTS, RING_FRONT. Every surface layer clips to `url(#P-clip)`.
 */

export const LANTERN_HAVEN_VIEWBOX = "0 0 320 320";

const DEFS = `<defs>
  <clipPath id="P-clip"><circle cx="160" cy="160" r="112"/></clipPath>
  <radialGradient id="P-sea" gradientUnits="userSpaceOnUse" cx="118" cy="110" r="196">
    <stop offset="0" stop-color="#6fb391"/>
    <stop offset="0.3" stop-color="#3f8f6b"/>
    <stop offset="0.62" stop-color="#27604a"/>
    <stop offset="1" stop-color="#173a2c"/>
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
    <stop offset="0.68" stop-color="#cfe9da" stop-opacity="0"/>
    <stop offset="0.715" stop-color="#cfe9da" stop-opacity="0.46"/>
    <stop offset="0.86" stop-color="#8fc0a6" stop-opacity="0.16"/>
    <stop offset="1" stop-color="#8fc0a6" stop-opacity="0"/>
  </radialGradient>
</defs>`;

/** Before ATMOSPHERE: the far half of the engraved brass ring, tilted -18deg with the equator. */
const RING_BACK = `<g data-part="ring" data-side="back" transform="translate(160 160) rotate(-18)" opacity="0.78">
  <defs>
    <linearGradient id="P-brass" gradientUnits="userSpaceOnUse" x1="-148" y1="-30" x2="148" y2="30">
      <stop offset="0" stop-color="#f3dc9a"/>
      <stop offset="0.45" stop-color="#e3b54f"/>
      <stop offset="1" stop-color="#b4872a"/>
    </linearGradient>
  </defs>
  <path data-part="ring-band" d="M148 0A148 32.56 0 0 0 -148 0L-134 0A134 29.48 0 0 1 134 0Z" fill="#e3b54f" fill-opacity="0.2"/>
  <g data-part="ring-ticks" fill="none" transform="scale(1 0.22)">
    <path d="M141 0A141 141 0 0 0 -141 0" pathLength="120" stroke="#b4872a" stroke-width="8" stroke-dasharray="1 3"/>
    <path d="M141 0A141 141 0 0 0 -141 0" pathLength="120" stroke="#e3b54f" stroke-width="12" stroke-dasharray="1.2 18.8"/>
  </g>
  <g data-part="ring-lines" fill="none" stroke="url(#P-brass)" stroke-width="1.6" stroke-linecap="round">
    <path d="M148 0A148 32.56 0 0 0 -148 0"/>
    <path d="M134 0A134 29.48 0 0 0 -134 0"/>
  </g>
</g>`;

/** Behind the sphere: offset glow (thick toward the light) and a fine outline. */
const ATMOSPHERE = `<g data-part="atmosphere">
  <circle cx="150" cy="148" r="134" fill="url(#P-air)"/>
  <circle cx="160" cy="160" r="112.75" fill="none" stroke="#8fc0a6" stroke-opacity="0.5" stroke-width="1.5"/>
</g>`;

const SPHERE = `<g data-part="sphere" clip-path="url(#P-clip)">
  <circle cx="160" cy="160" r="112" fill="url(#P-sea)"/>
  <ellipse data-part="gloss" cx="116" cy="106" rx="52" ry="36" transform="rotate(-38 116 106)" fill="url(#P-gloss)"/>
</g>`;

/** Between SPHERE and LAND: tilted latitude arcs and engraved penumbra hatching. */
const HATCH = `<g data-part="hatch" clip-path="url(#P-clip)" fill="none">
  <g data-part="graticule" transform="translate(160 160) rotate(-18)" stroke-linecap="round">
    <defs>
      <g id="P-lat">
        <path d="M-85.8 -70.2A85.8 18.9 0 0 0 85.8 -70.2"/>
        <path d="M-112 0A112 24.6 0 0 0 112 0"/>
        <path d="M-85.8 70.2A85.8 18.9 0 0 0 85.8 70.2"/>
      </g>
    </defs>
    <use href="#P-lat" transform="translate(0 1.4)" stroke="#cfe9da" stroke-opacity="0.22" stroke-width="0.9"/>
    <use href="#P-lat" stroke="#173a2c" stroke-opacity="0.6" stroke-width="1.1"/>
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

/** Between SPHERE and SHADE: two continents and an island chain, drawn once and reused. */
const LAND = `<g data-part="land" clip-path="url(#P-clip)">
  <defs>
    <linearGradient id="P-terrain" gradientUnits="userSpaceOnUse" x1="80" y1="90" x2="240" y2="250">
      <stop offset="0" stop-color="#f3e6bd"/>
      <stop offset="0.5" stop-color="#ecd08a"/>
      <stop offset="1" stop-color="#e3b54f"/>
    </linearGradient>
    <g id="P-landmass">
      <path d="M84 112C85 104 90 99 97 96C103 93 109 89 116 91C119 92 120 95 123 94C127 90 129 84 136 83C144 82 152 87 156 95C158 99 157 103 161 105C166 107 171 102 176 105C182 109 185 117 184 126C183 132 177 135 176 141C175 147 180 152 179 159C178 165 174 170 169 168C164 166 164 158 159 154C155 151 149 148 144 151C139 154 140 162 137 168C134 174 128 178 121 177C113 176 106 172 102 165C99 160 100 154 95 151C90 148 83 151 79 146C75 141 74 133 77 126C79 121 83 118 84 112Z"/>
      <path d="M230 166C237 165 243 170 248 176C255 181 264 181 274 186C282 200 280 226 272 240C264 254 252 262 237 266C222 271 205 270 193 262C188 259 187 254 182 252C177 250 176 245 178 241C180 237 175 234 171 231C166 227 164 221 167 216C169 212 174 213 172 208C170 203 163 202 160 197C157 192 160 188 166 189C172 190 176 194 179 199C182 204 184 210 190 210C196 210 197 202 200 196C203 190 207 186 211 181C214 176 216 171 221 168C224 166 227 166 230 166Z"/>
      <path d="M85 201C87 196 96 197 101 202C105 206 103 211 97 210C91 210 84 206 85 201Z"/>
      <path d="M102 215C104 211 111 213 114 217C116 221 113 224 108 223C104 222 101 219 102 215Z"/>
      <path d="M117 226C119 223 125 225 127 228C129 231 126 234 122 233C118 232 116 229 117 226Z"/>
      <path d="M131 235C133 233 138 234 140 236C141 239 138 241 135 240C132 240 130 237 131 235Z"/>
    </g>
  </defs>
  <use data-part="shallows" href="#P-landmass" fill="none" stroke="#cfe9da" stroke-opacity="0.3" stroke-width="7" stroke-linejoin="round"/>
  <use data-part="terrain" href="#P-landmass" fill="url(#P-terrain)"/>
  <g data-part="relief">
    <g fill="#b4872a" fill-opacity="0.38">
      <path d="M104 118C108 108 124 102 138 106C148 108 156 116 154 126C152 134 142 136 134 140C124 144 110 142 104 134C100 128 101 123 104 118Z"/>
      <path d="M206 212C211 204 226 202 236 208C244 213 246 226 240 234C232 242 216 241 208 233C203 227 202 218 206 212Z"/>
    </g>
    <g fill="none" stroke="#8a6520" stroke-opacity="0.75" stroke-width="1.4" stroke-linecap="round">
      <path d="M110 118Q120 110 132 114"/>
      <path d="M122 128Q132 122 142 124"/>
      <path d="M90 138Q100 132 110 136"/>
      <path d="M152 136Q160 132 168 135"/>
      <path d="M112 158Q120 153 129 157"/>
      <path d="M138 95Q145 92 151 97"/>
      <path d="M163 149Q168 146 172 149"/>
      <path d="M180 232Q188 227 197 231"/>
      <path d="M212 216Q220 211 229 215"/>
      <path d="M224 177Q231 173 238 177"/>
    </g>
  </g>
  <use data-part="coast" href="#P-landmass" fill="none" stroke="#173a2c" stroke-width="1.5" stroke-linejoin="round"/>
</g>`;

/** Between LAND and SHADE: brush-streak wisps; a 240-unit tile drawn twice for a seamless drift. */
const CLOUDS = `<g data-part="clouds" clip-path="url(#P-clip)" transform="rotate(-18 160 160)">
  <defs>
    <filter id="P-wisp" filterUnits="userSpaceOnUse" x="36" y="40" width="248" height="240" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.03 0.11" numOctaves="2" seed="7" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feGaussianBlur in="d" stdDeviation="0.7"/>
    </filter>
    <g id="P-wisps">
      <path d="M146 62Q158 55 172 58Q184 59 190 63Q176 67 162 65.5Q152 65 146 62Z"/>
      <path d="M82 77Q98 69 118 72Q134 73 142 77Q124 81.5 104 80Q90 80 82 77Z"/>
      <path d="M108 85Q120 82 134 84Q122 87 108 85Z"/>
      <path d="M162 99Q180 89 202 93Q220 94 230 99Q210 104.5 188 103Q172 103 162 99Z"/>
      <path d="M184 108Q198 105 214 107.5Q200 110.5 184 108Z"/>
      <path d="M66 133Q80 125 96 127.5Q110 128 118 132.5Q102 137 86 136Q74 136 66 133Z"/>
      <path d="M194 149Q208 141 226 144Q240 144.5 250 149Q234 153 216 152Q202 152 194 149Z"/>
      <path d="M54 168.5Q62 163.5 72 165Q80 165.5 86 168.5Q76 171.5 66 171Q58 171 54 168.5Z"/>
      <path d="M96 178Q106 175.5 118 177.5Q107 180 96 178Z"/>
      <path d="M108 187Q124 178 144 181Q162 181.5 172 187Q154 192 134 191Q118 191 108 187Z"/>
      <path d="M88 251Q102 243.5 120 246Q134 246.5 144 251Q128 255 110 254Q96 254 88 251Z"/>
    </g>
    <g id="P-cloudtile">
      <use data-part="cloud-shadow" href="#P-wisps" transform="translate(3 4)" fill="#173a2c" fill-opacity="0.26"/>
      <use data-part="wisps" href="#P-wisps" fill="#f4f4f0" fill-opacity="0.8"/>
    </g>
  </defs>
  <g data-part="cloud-drift">
    <use href="#P-cloudtile" filter="url(#P-wisp)"/>
    <use href="#P-cloudtile" transform="translate(-240 0)" filter="url(#P-wisp)"/>
  </g>
</g>`;

/** Above land and clouds: limb darkening, the night side, and the lit rim. */
const SHADE = `<g data-part="shade" clip-path="url(#P-clip)">
  <circle data-part="limb" cx="160" cy="160" r="112" fill="url(#P-limb)"/>
  <circle data-part="terminator" cx="160" cy="160" r="112" fill="url(#P-night)"/>
  <circle data-part="rim-light" cx="160" cy="160" r="110.25" fill="none" stroke="url(#P-rimlight)" stroke-width="3.5"/>
</g>`;

/** Above SHADE: lantern lights on the night-side coasts. Part of the resting picture. */
const LIGHTS = `<g data-part="lights" clip-path="url(#P-clip)">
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
  <g data-part="lantern" style="--i:0"><circle cx="228" cy="186" r="6.5" fill="url(#P-halo)"/><circle cx="228" cy="186" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lantern" style="--i:1"><circle cx="236" cy="197" r="6.5" fill="url(#P-halo)"/><circle cx="236" cy="197" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lantern" style="--i:2"><circle cx="241" cy="208" r="7" fill="url(#P-halo-red)"/><circle cx="241" cy="208" r="2" fill="#e2665e"/></g>
  <g data-part="lantern" style="--i:3"><circle cx="236" cy="220" r="6.5" fill="url(#P-halo)"/><circle cx="236" cy="220" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lantern" style="--i:4"><circle cx="230" cy="235" r="6.5" fill="url(#P-halo)"/><circle cx="230" cy="235" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lantern" style="--i:5"><circle cx="218" cy="240" r="7" fill="url(#P-halo-red)"/><circle cx="218" cy="240" r="2" fill="#e2665e"/></g>
  <g data-part="lantern" style="--i:6"><circle cx="204" cy="243" r="6.5" fill="url(#P-halo)"/><circle cx="204" cy="243" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lantern" style="--i:7"><circle cx="192" cy="239" r="6.5" fill="url(#P-halo)"/><circle cx="192" cy="239" r="1.8" fill="#ffd27a"/></g>
  <g data-part="lantern" style="--i:8"><circle cx="178" cy="222" r="5.5" fill="url(#P-halo)"/><circle cx="178" cy="222" r="1.5" fill="#ffd27a"/></g>
  <g data-part="lantern" style="--i:9"><circle cx="222" cy="224" r="5" fill="url(#P-halo)"/><circle cx="222" cy="224" r="1.4" fill="#ffd27a"/></g>
  <g data-part="lantern" style="--i:10"><circle cx="208" cy="231" r="6" fill="url(#P-halo-red)"/><circle cx="208" cy="231" r="1.7" fill="#e2665e"/></g>
  <g data-part="lantern" style="--i:11"><circle cx="212" cy="206" r="5" fill="url(#P-halo)"/><circle cx="212" cy="206" r="1.4" fill="#ffd27a"/></g>
  <g data-part="lantern" style="--i:12"><circle cx="136" cy="237" r="5" fill="url(#P-halo)"/><circle cx="136" cy="237" r="1.4" fill="#ffd27a"/></g>
</g>`;

/** After LIGHTS: the near half of the ring, with a dark keyline so it reads over land. */
const RING_FRONT = `<g data-part="ring" data-side="front" transform="translate(160 160) rotate(-18)">
  <g data-part="ring-keyline" opacity="0.5">
    <path d="M-148 0A148 32.56 0 0 0 148 0L134 0A134 29.48 0 0 1 -134 0Z" fill="#0e1420" stroke="#0e1420" stroke-width="3" stroke-linejoin="round"/>
  </g>
  <path data-part="ring-band" d="M-148 0A148 32.56 0 0 0 148 0L134 0A134 29.48 0 0 1 -134 0Z" fill="#e3b54f" fill-opacity="0.2"/>
  <g data-part="ring-ticks" fill="none" transform="scale(1 0.22)">
    <path d="M-141 0A141 141 0 0 0 141 0" pathLength="120" stroke="#b4872a" stroke-width="8" stroke-dasharray="1 3"/>
    <path d="M-141 0A141 141 0 0 0 141 0" pathLength="120" stroke="#e3b54f" stroke-width="12" stroke-dasharray="1.2 18.8"/>
  </g>
  <g data-part="ring-lines" fill="none" stroke="url(#P-brass)" stroke-width="1.6" stroke-linecap="round">
    <path d="M-148 0A148 32.56 0 0 0 148 0"/>
    <path d="M-134 0A134 29.48 0 0 0 134 0"/>
  </g>
</g>`;

const withPrefix = (markup: string, prefix: string) => markup.replace(/\bP-/g, `${prefix}-`);

/** The planet's inner markup with ids prefixed by `prefix` (letters, digits, hyphens). */
export function lanternHavenInner(prefix: string) {
  return withPrefix([DEFS, RING_BACK, ATMOSPHERE, SPHERE, HATCH, LAND, CLOUDS, SHADE, LIGHTS, RING_FRONT].join("\n"), prefix);
}
