/**
 * The HSK 1 boss's shadow, the opponent of a shadow duel: the boss's silhouette
 * as a dark lantern with a cinnabar edge, a red smoulder inside and its eyes
 * still lit. Markup is the advisor's, pasted verbatim (CLAUDE.md "Complex SVG
 * work"); `P` in each id is replaced by a per-instance prefix. Geometry is the
 * boss's (../bosses/hsk-1/parts.ts) so the two read as one character.
 * Palette literals only: night greys, cinnabar, glow (no blue or purple).
 */

export const BOSS_SHADOW_VIEWBOX = "0 0 240 240";

const DEFS = `<defs>
  <radialGradient id="P-smoke" gradientUnits="userSpaceOnUse" cx="90" cy="92" r="136">
    <stop offset="0" stop-color="#26304a"/>
    <stop offset="0.45" stop-color="#141c2e"/>
    <stop offset="1" stop-color="#0b1120"/>
  </radialGradient>
  <radialGradient id="P-ember" gradientUnits="userSpaceOnUse" cx="120" cy="150" r="62">
    <stop offset="0" stop-color="#e2665e" stop-opacity="0.62"/>
    <stop offset="0.55" stop-color="#c8423b" stop-opacity="0.24"/>
    <stop offset="1" stop-color="#c8423b" stop-opacity="0"/>
  </radialGradient>
  <clipPath id="P-body"><ellipse cx="120" cy="128" rx="84" ry="70"/></clipPath>
</defs>`;

/**
 * The boss's outline, part by part. It is drawn twice: wide in the edge colour,
 * then dark on top, so the shadow has one outer edge and no inner outlines.
 * `line` is the stroke width of the cords and the loop in that pass.
 */
const silhouette = (line: number, body = "") => `<g data-part="arm-left">
  <path d="M46 104C30 108 20 126 23 146" fill="none" stroke-width="${line}"/>
  <path d="M16 157H30L33 182H13Z"/>
  <circle cx="23" cy="151" r="6"/>
</g>
<g data-part="arm-right">
  <path d="M194 104C210 108 220 126 217 146" fill="none" stroke-width="${line}"/>
  <path d="M210 157H224L227 182H207Z"/>
  <circle cx="217" cy="151" r="6"/>
</g>
<path d="M100 48C78 46 64 36 56 18C54 42 66 60 88 60Z"/>
<path d="M140 48C162 46 176 36 184 18C186 42 174 60 152 60Z"/>
<circle cx="120" cy="38" r="8" fill="none" stroke-width="${line}"/>
<ellipse cx="120" cy="128" rx="84" ry="70"${body}/>
<g data-part="tassel">
  <path d="M120 208V214" fill="none" stroke-width="${line}"/>
  <path d="M112 223H128L131 237H109Z"/>
  <circle cx="120" cy="218" r="5.5"/>
</g>
<rect x="86" y="46" width="68" height="16" rx="5"/>
<rect x="92" y="194" width="56" height="14" rx="5"/>`;

const RIM = `<g data-part="rim" fill="#c8423b" stroke="#c8423b" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
${silhouette(10.5)}
</g>`;

const DARK = `<g data-part="dark" fill="#0b1120" stroke="#0b1120" stroke-width="1" stroke-linejoin="round" stroke-linecap="round">
${silhouette(5.5, ' fill="url(#P-smoke)"')}
</g>`;

const INNER = `<g clip-path="url(#P-body)">
  <circle data-part="ember" cx="120" cy="150" r="62" fill="url(#P-ember)"/>
  <g data-part="ribs" fill="none" stroke="#4a5470" stroke-width="2.5" stroke-opacity="0.4">
    <path d="M120 58V198"/>
    <path d="M96 58C70 90 70 166 96 198"/>
    <path d="M144 58C170 90 170 166 144 198"/>
    <path d="M76 66C40 100 40 156 76 190"/>
    <path d="M164 66C200 100 200 156 164 190"/>
  </g>
</g>
<g data-part="caps" fill="#0b1120">
  <rect x="86" y="46" width="68" height="16" rx="5"/>
  <rect x="92" y="194" width="56" height="14" rx="5"/>
</g>
<g data-part="talisman">
  <path d="M109 62H131V98L125.5 93L120 98L114.5 93L109 98Z" fill="#4a5470" fill-opacity="0.55"/>
  <path d="M120 68L126.5 78L120 88L113.5 78Z" fill="none" stroke="#c8423b" stroke-width="2.2" stroke-linejoin="round"/>
  <circle cx="120" cy="78" r="1.8" fill="#c8423b"/>
</g>`;

const FACE_IDLE = `<g data-part="face" data-face="idle">
  <g data-part="eyes" fill="#ffd27a">
    <path d="M66 109L106 124C100 139 76 139 66 109Z"/>
    <path d="M174 109L134 124C140 139 164 139 174 109Z"/>
  </g>
  <g data-part="brows" fill="#0b1120">
    <path d="M58 94L110 112L107 124L60 107Z"/>
    <path d="M182 94L130 112L133 124L180 107Z"/>
  </g>
  <g data-part="mouth">
    <path d="M76 156L88 165L98 154L109 167L120 154L131 167L142 154L152 165L164 156C158 181 140 190 120 190C100 190 82 181 76 156Z" fill="#0b1120"/>
    <path data-part="mouth-fire" d="M92 176C101 184 110 186.5 120 186.5C130 186.5 139 184 148 176C139 179 130 180 120 180C110 180 101 179 92 176Z" fill="#ffd27a"/>
  </g>
</g>`;

const FACE_DEFEATED = `<g data-part="face" data-face="defeated">
  <g data-part="eyes" fill="none" stroke="#b8b4ab" stroke-width="5" stroke-linecap="round">
    <path d="M76 116L96 136M96 116L76 136"/>
    <path d="M144 116L164 136M164 116L144 136"/>
  </g>
  <g data-part="mouth">
    <path d="M90 172L100 165L110 173L120 165L130 173L140 165L150 172" fill="none" stroke="#b8b4ab" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</g>`;

const FACE_TRIUMPHANT = `<g data-part="face" data-face="triumphant">
  <g data-part="eyes" fill="#ffd27a">
    <path d="M66 128C74 116 100 124 105 141C96 133 78 129 66 128Z"/>
    <path d="M174 128C166 116 140 124 135 141C144 133 162 129 174 128Z"/>
  </g>
  <g data-part="brows" fill="#0b1120">
    <path d="M58 94L110 112L107 124L60 107Z"/>
    <path d="M182 94L130 112L133 124L180 107Z"/>
  </g>
  <g data-part="mouth">
    <path d="M70 148L84 160L96 147L108 162L120 147L132 162L144 147L156 160L170 148C165 178 143 190 120 190C97 190 75 178 70 148Z" fill="#0b1120"/>
    <path data-part="mouth-fire" d="M88 173C98 184 109 186.5 120 186.5C131 186.5 142 184 152 173C142 177.5 131 179.5 120 179.5C109 179.5 98 177.5 88 173Z" fill="#ffd27a"/>
  </g>
</g>`;

export type BossShadowState = "idle" | "defeated" | "triumphant";
const FACES: Record<BossShadowState, string> = { idle: FACE_IDLE, defeated: FACE_DEFEATED, triumphant: FACE_TRIUMPHANT };

/** Paint order: edge pass, dark pass, smoulder and ribs, caps again, talisman, face. Only the face changes per state; poses are CSS. */
export const bossShadowInner = (prefix: string, state: BossShadowState = "idle") =>
  `${DEFS}<g data-part="sway">${RIM}${DARK}${INNER}${FACES[state]}</g>`.replaceAll("P-", `${prefix}-`);
