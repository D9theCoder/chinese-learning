/**
 * Ge-chan's full-body sprite: the advisor-written SVG, pasted verbatim.
 * Logged in docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-art-log.md; rules in
 * docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-01-ge-chan-sprite.md.
 *
 * This file is the single source of the art. `GeChanSprite.tsx` renders it and
 * `npm run sprites:export` writes the static SVGs in public/sprites/ge-chan/.
 * Every part is a `<g data-part="…">`; paint order is SHADOW (outside the float
 * and rim wrappers), then BEHIND, BODY, ARMS, FRONT.
 */

export const GE_CHAN_VIEWBOX = "0 0 240 360";

/** Paper-warm rim drawn around the silhouette on night grounds, like BrandMark. */
export const GE_CHAN_RIM_COLOR = "#f4f4f0";
export const GE_CHAN_RIM_RADIUS = 3;

/** Ground shadow under the feet; stays still while she floats. */
export const GE_CHAN_SHADOW = `
<g data-part="shadow">
  <ellipse cx="120" cy="343" rx="46" ry="6" fill="#141c2e" opacity="0.3"/>
</g>
`;

/** Ears and back hair: painted behind the body. */
export const GE_CHAN_BEHIND = `
<g data-part="ear-left">
  <path d="M92 42C92 26 82 10 64 6C58 20 66 38 82 44Z" fill="#3f8f6b" stroke="#1f2a44" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M86 38Q78 20 66 9" fill="none" stroke="#cfe9da" stroke-width="2" stroke-linecap="round"/>
</g>
<g data-part="ear-right">
  <path d="M148 42C148 26 158 10 176 6C182 20 174 38 158 44Z" fill="#3f8f6b" stroke="#1f2a44" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M154 38Q162 20 174 9" fill="none" stroke="#cfe9da" stroke-width="2" stroke-linecap="round"/>
</g>
<g data-part="hair-back">
  <path d="M120 22C70 22 44 56 46 100C46 122 50 142 58 158C64 166 78 164 80 154C84 148 96 146 120 146C144 146 156 148 160 154C162 164 176 166 182 158C190 142 194 122 194 100C196 56 170 22 120 22Z" fill="#cfe9da" stroke="#1f2a44" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="M69 127C77 138 90 144 105 144.5C95 145 86 147 82 152C74 148 70 139 69 127Z" fill="#8fc0a6"/>
  <path d="M171 127C163 138 150 144 135 144.5C145 145 154 147 158 152C166 148 170 139 171 127Z" fill="#8fc0a6"/>
</g>
`;

/** Legs and shoes, neck, outfit (skirt with the 田字格 hem, jacket). */
export const GE_CHAN_BODY = `
<g data-part="body">
  <g fill="#f6dcc8" stroke="#1f2a44" stroke-width="2.6" stroke-linejoin="round">
    <path d="M98 276C98 292 99.5 308 100.5 322H114.5C115 308 115.5 292 115 276Z"/>
    <path d="M142 276C142 292 140.5 308 139.5 322H125.5C125 308 124.5 292 125 276Z"/>
  </g>
  <path d="M100 287H113.8V297Q107 300 100.4 297Z" fill="#e9bfa6"/>
  <path d="M140 287H126.2V297Q133 300 139.6 297Z" fill="#e9bfa6"/>
  <g fill="#3f8f6b" stroke="#1f2a44" stroke-width="2.6" stroke-linejoin="round">
    <path d="M100 320C97 327 94 334 97 339Q106 342 116 339C118 333 117 326 115 320Z"/>
    <path d="M140 320C143 327 146 334 143 339Q134 342 124 339C122 333 123 326 125 320Z"/>
  </g>
  <path d="M98.6 327Q107 330.5 115.6 327M141.4 327Q133 330.5 124.4 327" fill="none" stroke="#cfe9da" stroke-width="2" stroke-linecap="round"/>
</g>
<g data-part="neck">
  <path d="M109 138V172H131V138Z" fill="#f6dcc8" stroke="#1f2a44" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M110.3 139H129.7V156Q120 161 110.3 156Z" fill="#e9bfa6"/>
</g>
<g data-part="outfit">
  <path d="M93 222L72 284Q120 294 168 284L147 222Z" fill="#ffffff"/>
  <path d="M108 226L104 269M132 226L136 269" fill="none" stroke="#e8e5df" stroke-width="2" stroke-linecap="round"/>
  <path d="M78 266Q120 276 162 266L168 284Q120 294 72 284Z" fill="#f4f4f0"/>
  <g fill="none" stroke="#8fc0a6">
    <path d="M78 266Q120 276 162 266M92 268.8L88 286.8M106 270.4L104 288.4M120 271V289M134 270.4L136 288.4M148 268.8L152 286.8" stroke-width="1.8"/>
    <path d="M75 275Q120 285 165 275M85 267.5L80 285.5M99 269.8L96 287.8M113 270.9L112 288.9M127 270.9L128 288.9M141 269.8L144 287.8M155 267.5L160 285.5" stroke-width="1.1" stroke-dasharray="3 2.5"/>
  </g>
  <path d="M93 222L72 284Q120 294 168 284L147 222Z" fill="none" stroke="#1f2a44" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M107 163Q120 173 133 163L120 197Z" fill="#ffffff" stroke="#1f2a44" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M108 163C100 164 92 168 87 175C84 190 85 210 88 226Q120 235 152 226C155 210 156 190 153 175C148 168 140 164 132 163L120 196Z" fill="#1f2a44" stroke="#1f2a44" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M150 180C153 196 153 212 150.5 224.5Q141 226.5 131 228.5C140 216 146 198 150 180Z" fill="#141c2e"/>
  <g fill="none" stroke="#e3b54f" stroke-linecap="round" stroke-linejoin="round">
    <path d="M108 163L120 196L132 163" stroke-width="3"/>
    <path d="M89 221.5Q120 230.5 151 221.5" stroke-width="3"/>
    <path d="M120 198V228" stroke-width="1.6"/>
    <path d="M114 206H126M114 216.5H126" stroke-width="2.6"/>
  </g>
</g>
`;

/** Seal charm, then both arms; hands and the brush (`prop`) nest in the arms. */
export const GE_CHAN_ARMS = `
<g data-part="seal-charm">
  <path d="M98 224C99 230 96.5 236 97 243" fill="none" stroke="#c8423b" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="97" cy="243" r="2.2" fill="#e3b54f" stroke="#1f2a44" stroke-width="1.4"/>
  <rect x="91.5" y="245" width="11" height="11" rx="2.5" fill="#c8423b" stroke="#1f2a44" stroke-width="2"/>
  <path d="M94.5 247.7H99.7L98.7 253.7L97.1 252.7M94.9 252.1Q97.1 250.9 98.9 249.7" fill="none" stroke="#ffd27a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</g>
<g data-part="arm-left">
  <g data-part="hand-left">
    <path d="M72.5 226C70.5 234 71.5 242 76 245C81 247 85.5 243.5 86.2 237L86.6 229Z" fill="#f6dcc8" stroke="#1f2a44" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M82.5 236Q84.8 239 83 242" fill="none" stroke="#e9bfa6" stroke-width="1.6" stroke-linecap="round"/>
  </g>
  <path d="M97 168C90 165 81 168 78 177C74 192 72 207 71.5 222L86.5 225.5C88 213 91 201 95 190C96.5 183 97.5 175 97 168Z" fill="#1f2a44" stroke="#141c2e" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M75 204Q79.5 207 85 205" fill="none" stroke="#141c2e" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M70 221.5L88 225.7L87.3 232L69 227.8Z" fill="#e3b54f" stroke="#1f2a44" stroke-width="2.2" stroke-linejoin="round"/>
</g>
<g data-part="arm-right">
  <g data-part="prop">
    <g transform="rotate(-20 161 239)">
      <rect x="158.5" y="232" width="5" height="30.5" rx="2" fill="#e3b54f" stroke="#1f2a44" stroke-width="2"/>
      <rect x="157.3" y="261" width="7.4" height="6.5" rx="1.5" fill="#3f8f6b" stroke="#1f2a44" stroke-width="2"/>
      <path d="M157.6 267C156.4 274 158.6 280 161 285C163.4 280 165.6 274 164.4 267Z" fill="#f4f4f0" stroke="#1f2a44" stroke-width="2" stroke-linejoin="round"/>
      <path d="M158.9 277.5C159.6 280.5 160.3 283 161 285C161.7 283 162.4 280.5 163.1 277.5Q161 279 158.9 277.5Z" fill="#c8423b"/>
    </g>
  </g>
  <g data-part="hand-right">
    <path d="M167.5 226C169.5 234 168.5 242 164 245C159 247 154.5 243.5 153.8 237L153.4 229Z" fill="#f6dcc8" stroke="#1f2a44" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M157 238.5Q161 240.5 165.5 238.5" fill="none" stroke="#e9bfa6" stroke-width="1.6" stroke-linecap="round"/>
  </g>
  <path d="M143 168C150 165 159 168 162 177C166 192 168 207 168.5 222L153.5 225.5C152 213 149 201 145 190C143.5 183 142.5 175 143 168Z" fill="#1f2a44" stroke="#141c2e" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M165 204Q160.5 207 155 205" fill="none" stroke="#141c2e" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M170 221.5L152 225.7L152.7 232L171 227.8Z" fill="#e3b54f" stroke="#1f2a44" stroke-width="2.2" stroke-linejoin="round"/>
</g>
`;

/** Head, face (blush, eyes, eyelids, mouth), front hair, brows, then the
 * cheer and worried face parts (hidden unless the pose CSS shows them). */
export const GE_CHAN_FRONT = `
<g data-part="head">
  <path d="M64 86C62 112 82 142 120 150C158 142 178 112 176 86C176 56 152 40 120 40C88 40 64 56 64 86Z" fill="#f6dcc8" stroke="#1f2a44" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M64 86C64 58 90 42 120 42C150 42 176 58 176 86C172 72 150 70 120 72C90 70 68 72 64 86Z" fill="#e9bfa6"/>
</g>
<g data-part="face">
  <g data-part="blush" fill="#c8423b" opacity="0.28">
    <ellipse cx="84" cy="123" rx="8" ry="4.5"/>
    <ellipse cx="156" cy="123" rx="8" ry="4.5"/>
  </g>
  <path d="M119 119.5l2 2.5" fill="none" stroke="#e9bfa6" stroke-width="2" stroke-linecap="round"/>
  <g data-part="eyes">
    <path d="M80 99C85 89 103 89 108 100C107 112 101 118 93.5 118C86 118 80 110 80 99Z" fill="#ffffff"/>
    <ellipse cx="94" cy="105.5" rx="9.5" ry="11.5" fill="#3f8f6b"/>
    <path d="M85.1 101.5A9.5 11.5 0 0 1 102.9 101.5Z" fill="#1f2a44"/>
    <ellipse cx="94" cy="106.5" rx="3.8" ry="5.2" fill="#1f2a44"/>
    <circle cx="90" cy="100.5" r="3.2" fill="#ffffff"/>
    <circle cx="98" cy="111.5" r="1.7" fill="#ffd27a"/>
    <path d="M79 100C83 89 103 88 109 99" fill="none" stroke="#1f2a44" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M79 100L74.5 96.5" fill="none" stroke="#1f2a44" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M87 117.5Q94 120 101 117.5" fill="none" stroke="#1f2a44" stroke-width="1.4" stroke-linecap="round" opacity="0.7"/>
    <path d="M160 99C155 89 137 89 132 100C133 112 139 118 146.5 118C154 118 160 110 160 99Z" fill="#ffffff"/>
    <ellipse cx="146" cy="105.5" rx="9.5" ry="11.5" fill="#3f8f6b"/>
    <path d="M137.1 101.5A9.5 11.5 0 0 1 154.9 101.5Z" fill="#1f2a44"/>
    <ellipse cx="146" cy="106.5" rx="3.8" ry="5.2" fill="#1f2a44"/>
    <circle cx="142" cy="100.5" r="3.2" fill="#ffffff"/>
    <circle cx="150" cy="111.5" r="1.7" fill="#ffd27a"/>
    <path d="M161 100C157 89 137 88 131 99" fill="none" stroke="#1f2a44" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M161 100L165.5 96.5" fill="none" stroke="#1f2a44" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M139 117.5Q146 120 153 117.5" fill="none" stroke="#1f2a44" stroke-width="1.4" stroke-linecap="round" opacity="0.7"/>
  </g>
  <g data-part="eyelids" opacity="0" fill="none" stroke="#1f2a44" stroke-width="3.4" stroke-linecap="round">
    <path d="M80 106Q94 114 108 106"/>
    <path d="M132 106Q146 114 160 106"/>
  </g>
  <g data-part="mouth">
    <path d="M113 129Q120 135 127 129" fill="none" stroke="#1f2a44" stroke-width="2.6" stroke-linecap="round"/>
  </g>
</g>
<g data-part="hair-front">
  <path d="M46 100C44 56 70 22 120 22C170 22 196 56 194 100C194 114 184 124 174 132C170 112 170 92 166 76C165 80 160 83 153 84C151 78 146 68 138 62C136 72 130 80 122 83C120 74 114 64 104 58C102 70 96 80 88 84C85 80 80 77 74 76C70 92 70 112 66 132C56 124 46 114 46 100Z" fill="#cfe9da" stroke="#1f2a44" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="M72 54C90 42 150 42 168 54C150 47 90 47 72 54Z" fill="#ffffff" opacity="0.75"/>
  <path d="M118 23C114 38 108 50 104 58M124 23C130 38 136 52 138 62" fill="none" stroke="#1f2a44" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>
</g>
<g data-part="brows" fill="none" stroke="#1f2a44" stroke-width="2.6" stroke-linecap="round">
  <path d="M82 82Q92 78 103 81"/>
  <path d="M158 82Q148 78 137 81"/>
</g>
<g data-part="eyes-cheer" display="none" fill="none" stroke="#1f2a44" stroke-linecap="round">
  <path d="M80.5 109Q94 92 107.5 109M159.5 109Q146 92 132.5 109" stroke-width="3.8"/>
  <path d="M80.5 109L76.5 111M159.5 109L163.5 111" stroke-width="2.6"/>
</g>
<g data-part="mouth-cheer" display="none">
  <path d="M110.5 126.5H129.5Q129 140 120 140Q111 140 110.5 126.5Z" fill="#1f2a44" stroke="#1f2a44" stroke-width="2" stroke-linejoin="round"/>
  <path d="M114.5 137.2Q120 133 125.5 137.2Q123 139 120 139Q117 139 114.5 137.2Z" fill="#c8423b"/>
</g>
<g data-part="brows-cheer" display="none" fill="none" stroke="#1f2a44" stroke-width="2.6" stroke-linecap="round">
  <path d="M82 80Q92 73.5 104 78"/>
  <path d="M158 80Q148 73.5 136 78"/>
</g>
<g data-part="eyes-worried" display="none">
  <path d="M80 99C85 89 103 89 108 100C107 112 101 118 93.5 118C86 118 80 110 80 99ZM160 99C155 89 137 89 132 100C133 112 139 118 146.5 118C154 118 160 110 160 99Z" fill="#ffffff"/>
  <g fill="#3f8f6b"><ellipse cx="94" cy="108" rx="7.5" ry="9"/><ellipse cx="146" cy="108" rx="7.5" ry="9"/></g>
  <g fill="#1f2a44">
    <path d="M87.1 104.5A7.5 9 0 0 1 100.9 104.5ZM139.1 104.5A7.5 9 0 0 1 152.9 104.5Z"/>
    <ellipse cx="94" cy="109" rx="2.8" ry="3.8"/><ellipse cx="146" cy="109" rx="2.8" ry="3.8"/>
  </g>
  <g fill="#ffffff"><circle cx="91" cy="104.5" r="2.4"/><circle cx="143" cy="104.5" r="2.4"/></g>
  <g fill="#ffd27a"><circle cx="97" cy="113" r="1.3"/><circle cx="149" cy="113" r="1.3"/></g>
  <g fill="none" stroke="#1f2a44" stroke-linecap="round">
    <path d="M79 100C83 89 103 88 109 99M161 100C157 89 137 88 131 99" stroke-width="3.6"/>
    <path d="M79 100L75 102.5M161 100L165 102.5" stroke-width="2.6"/>
    <path d="M87 117.5Q94 120 101 117.5M139 117.5Q146 120 153 117.5" stroke-width="1.4" opacity="0.7"/>
  </g>
</g>
<g data-part="mouth-worried" display="none">
  <path d="M114 130Q117 128 120 130Q123 132 126 130Q126.5 136.5 120 136.5Q113.5 136.5 114 130Z" fill="#1f2a44" stroke="#1f2a44" stroke-width="1.6" stroke-linejoin="round"/>
</g>
<g data-part="brows-worried" display="none" fill="none" stroke="#1f2a44" stroke-width="2.6" stroke-linecap="round">
  <path d="M81 84.5Q91 80.5 103 76.5"/>
  <path d="M159 84.5Q149 80.5 137 76.5"/>
</g>
<g data-part="sweat" display="none">
  <path d="M178 52Q183 60 183 64A5 5 0 0 1 173 64Q173 60 178 52Z" fill="#ffffff" stroke="#1f2a44" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M175.8 64.5A2.4 2.4 0 0 0 178 66.8" fill="none" stroke="#8fc0a6" stroke-width="1.2" stroke-linecap="round"/>
</g>
`;

/**
 * The head (ears, hair, face) is lowered by this many units from where the
 * advisor drew it, so the neck is short (owner request). CSS transform
 * origins on head parts resolve inside this offset wrapper, so they use the
 * drawn coordinates (ears 87,42 and 153,42); only root-space measurements
 * (screenshots, hit areas) add the offset.
 */
export const GE_CHAN_HEAD_DROP = 9;
const headDrop = (markup: string) => `<g transform="translate(0 ${GE_CHAN_HEAD_DROP})">${markup}</g>`;

/** Cheer sparkles, in root coordinates: outside the rim and the float. Hidden at rest. */
export const GE_CHAN_SPARKLES = `
<g data-part="sparkles" fill="#e3b54f" stroke="#1f2a44" stroke-width="1.2" stroke-linejoin="round">
  <path data-part="sparkle" style="--i:0" opacity="0" d="M28 63Q28 72 37 72Q28 72 28 81Q28 72 19 72Q28 72 28 63Z"/>
  <path data-part="sparkle" style="--i:1" opacity="0" d="M212 43Q212 50 219 50Q212 50 212 57Q212 50 205 50Q212 50 212 43Z"/>
  <path data-part="sparkle" style="--i:2" opacity="0" d="M34 152.5Q34 158 39.5 158Q34 158 34 163.5Q34 158 28.5 158Q34 158 34 152.5Z"/>
  <path data-part="sparkle" style="--i:3" opacity="0" d="M210 191Q210 196 215 196Q210 196 210 201Q210 196 205 196Q210 196 210 191Z"/>
</g>
`;

export type GeChanMood = "neutral" | "cheer" | "worried";

export type GeChanGround = "paper" | "night";

/** The rim filter's markup for a given element id. */
export function geChanRimFilter(id: string): string {
  return `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="${GE_CHAN_RIM_RADIUS}" result="dilated"/><feFlood flood-color="${GE_CHAN_RIM_COLOR}"/><feComposite in2="dilated" operator="in" result="rim"/><feMerge><feMergeNode in="rim"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
}

/** The inner markup of the sprite: shadow, then the floating figure. */
export function geChanInner(ground: GeChanGround, rimId: string): string {
  const filter = ground === "night" ? ` filter="url(#${rimId})"` : "";
  const defs = ground === "night" ? `<defs>${geChanRimFilter(rimId)}</defs>` : "";
  return `${defs}${GE_CHAN_SHADOW}<g data-part="float"><g data-part="figure"${filter}>${headDrop(GE_CHAN_BEHIND)}${GE_CHAN_BODY}${GE_CHAN_ARMS}${headDrop(GE_CHAN_FRONT)}</g></g>${GE_CHAN_SPARKLES}`;
}

/** A standalone SVG document of the sprite (used by the static export). The
 * pose stylesheet (`ge-chan-pose.css`) is embedded so moods render without
 * the app's CSS. */
export function geChanSvgDocument(ground: GeChanGround, mood: GeChanMood, poseCss: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${GE_CHAN_VIEWBOX}" data-sprite="ge-chan" data-mood="${mood}" data-ground="${ground}"><style>${poseCss}</style>${geChanInner(ground, "ge-chan-rim")}</svg>\n`;
}
