/**
 * The HSK 1 boss, a hollow paper-lantern spirit (v2 art; the owner has not
 * seen this design yet). Markup is the advisor's, pasted verbatim
 * (CLAUDE.md "Complex SVG work"); `P` in each id is replaced by a per-instance
 * prefix so several bosses can share a page. Palette: cinnabar, gold, glow,
 * paper and night-deep literals (no blue or purple).
 */

export const BOSS_HSK1_VIEWBOX = "0 0 240 240";

const DEFS = `<defs>
  <radialGradient id="P-paper" gradientUnits="userSpaceOnUse" cx="90" cy="92" r="136">
    <stop offset="0" stop-color="#e2665e"/>
    <stop offset="0.46" stop-color="#c8423b"/>
    <stop offset="1" stop-color="#8f2a27"/>
  </radialGradient>
  <radialGradient id="P-ember" gradientUnits="userSpaceOnUse" cx="120" cy="150" r="62">
    <stop offset="0" stop-color="#ffd27a" stop-opacity="0.62"/>
    <stop offset="0.55" stop-color="#e3b54f" stop-opacity="0.22"/>
    <stop offset="1" stop-color="#e3b54f" stop-opacity="0"/>
  </radialGradient>
  <clipPath id="P-body"><ellipse cx="120" cy="128" rx="84" ry="70"/></clipPath>
</defs>`;

const ARMS = `<g data-part="arm-left">
  <path d="M46 104C30 108 20 126 23 146" fill="none" stroke="#141c2e" stroke-width="7" stroke-linecap="round"/>
  <path d="M46 104C30 108 20 126 23 146" fill="none" stroke="#b4872a" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M16 157H30L33 182H13Z" fill="#e3b54f" stroke="#141c2e" stroke-width="3" stroke-linejoin="round"/>
  <path d="M20 160L18.5 179M23 160V179M26 160L27.5 179" fill="none" stroke="#b4872a" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="23" cy="151" r="6" fill="#e2665e" stroke="#141c2e" stroke-width="3"/>
</g>
<g data-part="arm-right">
  <path d="M194 104C210 108 220 126 217 146" fill="none" stroke="#141c2e" stroke-width="7" stroke-linecap="round"/>
  <path d="M194 104C210 108 220 126 217 146" fill="none" stroke="#b4872a" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M210 157H224L227 182H207Z" fill="#e3b54f" stroke="#141c2e" stroke-width="3" stroke-linejoin="round"/>
  <path d="M214 160L212.5 179M217 160V179M220 160L221.5 179" fill="none" stroke="#b4872a" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="217" cy="151" r="6" fill="#e2665e" stroke="#141c2e" stroke-width="3"/>
</g>`;

const HORNS = `<g data-part="horns">
  <g fill="#e3b54f" stroke="#141c2e" stroke-width="3" stroke-linejoin="round">
    <path d="M100 48C78 46 64 36 56 18C54 42 66 60 88 60Z"/>
    <path d="M140 48C162 46 176 36 184 18C186 42 174 60 152 60Z"/>
  </g>
  <path d="M92 55C74 54 60 42 57 24M148 55C166 54 180 42 183 24" fill="none" stroke="#b4872a" stroke-width="2.5" stroke-linecap="round"/>
</g>`;

const LOOP = `<g data-part="loop" fill="none">
  <circle cx="120" cy="38" r="8" stroke="#141c2e" stroke-width="7"/>
  <circle cx="120" cy="38" r="8" stroke="#e3b54f" stroke-width="3.5"/>
</g>`;

const BODY = `<g data-part="body">
  <ellipse cx="120" cy="128" rx="84" ry="70" fill="url(#P-paper)" stroke="#141c2e" stroke-width="3.5"/>
  <g clip-path="url(#P-body)">
    <circle data-part="ember" cx="120" cy="150" r="62" fill="url(#P-ember)"/>
    <g data-part="ribs" fill="none" stroke="#8f2a27" stroke-width="2.5" stroke-opacity="0.75">
      <path d="M120 58V198"/>
      <path d="M96 58C70 90 70 166 96 198"/>
      <path d="M144 58C170 90 170 166 144 198"/>
      <path d="M76 66C40 100 40 156 76 190"/>
      <path d="M164 66C200 100 200 156 164 190"/>
    </g>
  </g>
  <path data-part="rim-light" d="M46.7 106.1A78 64 0 0 1 93.3 67.9" fill="none" stroke="#f4f4f0" stroke-opacity="0.38" stroke-width="3" stroke-linecap="round"/>
  <g data-part="talisman">
    <path d="M109 56H131V98L125.5 93L120 98L114.5 93L109 98Z" fill="#f4f4f0" stroke="#141c2e" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M120 68L126.5 78L120 88L113.5 78Z" fill="none" stroke="#c8423b" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="120" cy="78" r="1.8" fill="#c8423b"/>
  </g>
</g>`;

const TASSEL = `<g data-part="tassel">
  <path d="M120 208V214" stroke="#141c2e" stroke-width="6" stroke-linecap="round"/>
  <path d="M120 208V214" stroke="#b4872a" stroke-width="3" stroke-linecap="round"/>
  <path d="M112 223H128L131 237H109Z" fill="#e3b54f" stroke="#141c2e" stroke-width="3" stroke-linejoin="round"/>
  <path d="M116.5 226L115.5 235M120 226V235M123.5 226L124.5 235" fill="none" stroke="#b4872a" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="120" cy="218" r="5.5" fill="#e2665e" stroke="#141c2e" stroke-width="3"/>
</g>`;

const CAPS = `<g data-part="caps">
  <rect x="86" y="46" width="68" height="16" rx="5" fill="#e3b54f" stroke="#141c2e" stroke-width="3"/>
  <rect x="92" y="194" width="56" height="14" rx="5" fill="#e3b54f" stroke="#141c2e" stroke-width="3"/>
  <path d="M91 57H149M97 203H143" fill="none" stroke="#b4872a" stroke-width="2.5" stroke-linecap="round"/>
</g>`;

const FACE_IDLE = `<g data-part="face" data-face="idle">
  <g data-part="eyes">
    <path d="M66 109L106 124C100 139 76 139 66 109Z" fill="#ffd27a" stroke="#141c2e" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="90" cy="127" rx="2.6" ry="5" fill="#141c2e"/>
    <path d="M174 109L134 124C140 139 164 139 174 109Z" fill="#ffd27a" stroke="#141c2e" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="150" cy="127" rx="2.6" ry="5" fill="#141c2e"/>
  </g>
  <g data-part="brows" fill="#141c2e">
    <path d="M58 94L110 112L107 124L60 107Z"/>
    <path d="M182 94L130 112L133 124L180 107Z"/>
  </g>
  <g data-part="mouth">
    <path d="M76 156L88 165L98 154L109 167L120 154L131 167L142 154L152 165L164 156C158 181 140 190 120 190C100 190 82 181 76 156Z" fill="#2a1416" stroke="#141c2e" stroke-width="3" stroke-linejoin="round"/>
    <path data-part="mouth-fire" d="M92 176C101 184 110 186.5 120 186.5C130 186.5 139 184 148 176C139 179 130 180 120 180C110 180 101 179 92 176Z" fill="#ffd27a"/>
  </g>
</g>`;

const FACE_DEFEATED = `<g data-part="face" data-face="defeated">
  <rect data-part="shade" x="36" y="63.5" width="168" height="129" fill="#2a1416" fill-opacity="0.34" clip-path="url(#P-body)"/>
  <g data-part="eyes" fill="none" stroke="#141c2e" stroke-width="5" stroke-linecap="round">
    <path d="M76 116L96 136M96 116L76 136"/>
    <path d="M144 116L164 136M164 116L144 136"/>
  </g>
  <g data-part="brows" fill="#141c2e">
    <path d="M60 105L102 91L105 100L63 114Z"/>
    <path d="M180 105L138 91L135 100L177 114Z"/>
  </g>
  <g data-part="mouth">
    <path d="M90 172L100 165L110 173L120 165L130 173L140 165L150 172" fill="none" stroke="#141c2e" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</g>`;

const FACE_TRIUMPHANT = `<g data-part="face" data-face="triumphant">
  <g data-part="eyes" fill="#ffd27a" stroke="#141c2e" stroke-width="3" stroke-linejoin="round">
    <path d="M66 128C74 116 100 124 105 141C96 133 78 129 66 128Z"/>
    <path d="M174 128C166 116 140 124 135 141C144 133 162 129 174 128Z"/>
  </g>
  <g data-part="brows" fill="#141c2e">
    <path d="M58 94L110 112L107 124L60 107Z"/>
    <path d="M182 94L130 112L133 124L180 107Z"/>
  </g>
  <g data-part="mouth">
    <path d="M70 148L84 160L96 147L108 162L120 147L132 162L144 147L156 160L170 148C165 178 143 190 120 190C97 190 75 178 70 148Z" fill="#2a1416" stroke="#141c2e" stroke-width="3" stroke-linejoin="round"/>
    <path data-part="mouth-fire" d="M88 173C98 184 109 186.5 120 186.5C131 186.5 142 184 152 173C142 177.5 131 179.5 120 179.5C109 179.5 98 177.5 88 173Z" fill="#ffd27a"/>
  </g>
</g>`;

export type BossHsk1State = "idle" | "defeated" | "triumphant";
const FACES: Record<BossHsk1State, string> = { idle: FACE_IDLE, defeated: FACE_DEFEATED, triumphant: FACE_TRIUMPHANT };

/** Paint order: arms, horns, loop, body, tassel, caps, face. Only the face changes per state; poses are CSS. */
export const bossHsk1Inner = (prefix: string, state: BossHsk1State = "idle") =>
  `${DEFS}<g data-part="sway">${ARMS}${HORNS}${LOOP}${BODY}${TASSEL}${CAPS}${FACES[state]}</g>`.replaceAll("P-", `${prefix}-`);
