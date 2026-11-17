/**
 * Lantern Haven (HSK 1), the v2 sample planet. Markup is the advisor's,
 * pasted verbatim (CLAUDE.md "Complex SVG work"); `P` in each id is replaced
 * by a per-instance prefix so several planets can share a page.
 *
 * Paint order: ATMOSPHERE, SPHERE, (land, clouds), SHADE, (lantern lights),
 * (ring). Every surface layer clips to `url(#P-clip)`.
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

/** Behind the sphere: offset glow (thick toward the light) and a fine outline. */
const ATMOSPHERE = `<g data-part="atmosphere">
  <circle cx="150" cy="148" r="134" fill="url(#P-air)"/>
  <circle cx="160" cy="160" r="112.75" fill="none" stroke="#8fc0a6" stroke-opacity="0.5" stroke-width="1.5"/>
</g>`;

const SPHERE = `<g data-part="sphere" clip-path="url(#P-clip)">
  <circle cx="160" cy="160" r="112" fill="url(#P-sea)"/>
  <ellipse data-part="gloss" cx="116" cy="106" rx="52" ry="36" transform="rotate(-38 116 106)" fill="url(#P-gloss)"/>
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
      <path d="M78 118C80 100 98 88 116 90C128 82 146 84 156 94C170 96 182 108 178 122C186 132 180 146 168 148C164 160 150 168 138 164C130 174 112 176 104 166C92 168 80 158 84 146C74 140 72 128 78 118Z"/>
      <path d="M172 190C176 178 192 172 204 178C216 170 234 178 236 192C248 198 250 214 240 222C242 236 228 248 214 244C204 252 186 248 184 234C172 230 166 216 174 208C168 202 168 194 172 190Z"/>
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
      <path d="M104 116C112 106 132 104 144 112C152 118 150 130 140 134C128 140 110 138 104 130C100 126 100 120 104 116Z"/>
      <path d="M196 196C204 188 222 192 226 202C230 212 222 224 210 224C198 226 190 216 192 206C192 202 194 198 196 196Z"/>
    </g>
    <g fill="none" stroke="#8a6520" stroke-opacity="0.75" stroke-width="1.4" stroke-linecap="round">
      <path d="M110 118Q120 110 132 114"/>
      <path d="M122 128Q132 122 142 124"/>
      <path d="M92 142Q102 136 112 140"/>
      <path d="M150 142Q158 138 166 140"/>
      <path d="M118 156Q126 152 134 156"/>
      <path d="M200 202Q208 196 218 200"/>
      <path d="M204 214Q212 210 220 214"/>
      <path d="M190 232Q198 228 206 234"/>
    </g>
  </g>
  <use data-part="coast" href="#P-landmass" fill="none" stroke="#173a2c" stroke-width="1.5" stroke-linejoin="round"/>
</g>`;

/** Between LAND and SHADE: brush-streak wisps; a 240-unit tile drawn twice for a seamless drift. */
const CLOUDS = `<g data-part="clouds" clip-path="url(#P-clip)">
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

const withPrefix = (markup: string, prefix: string) => markup.replace(/\bP-/g, `${prefix}-`);

/** The planet's inner markup with ids prefixed by `prefix` (letters, digits, hyphens). */
export function lanternHavenInner(prefix: string) {
  return withPrefix([DEFS, ATMOSPHERE, SPHERE, LAND, CLOUDS, SHADE, LIGHTS].join("\n"), prefix);
}
