/**
 * Reveal effects over the boss, in the shield's 320 box (the boss's 240 box
 * sits at 40 to 280). `hit` is a brush slash through the boss with a burst,
 * `partial` a thinner slash glancing off its upper right with a small burst,
 * `miss` a swish that passes around it. Every part is invisible at rest. No ids.
 */
export const BOSS_FX_VIEWBOX = "0 0 320 320";
export type BossFxKind = "hit" | "partial" | "miss";

const OUTLINE = `stroke="#141c2e" stroke-width="3" stroke-linejoin="round"`;
const SPARK = `fill="none" stroke="#e3b54f" stroke-width="4" stroke-linecap="round"`;

const HIT = `<path data-part="slash" d="M84 96Q170 157 240 236Q154 175 84 96Z" fill="#f4f4f0"/>
<circle data-part="ring" cx="160" cy="168" r="60" fill="none" stroke="#f4f4f0" stroke-width="4"/>
<g data-part="burst">
  <path d="M160 122L167.7 149.5L192.5 135.5L178.5 160.3L206 168L178.5 175.7L192.5 200.5L167.7 186.5L160 214L152.3 186.5L127.5 200.5L141.5 175.7L114 168L141.5 160.3L127.5 135.5L152.3 149.5Z" fill="#ffd27a" ${OUTLINE}/>
  <circle cx="160" cy="168" r="12" fill="#f4f4f0"/>
</g>
<path data-part="sparks" d="M189 117.8L197 103.9M217.1 157.9L232.9 155.2M204.4 205.3L216.7 215.6M131 218.2L123 232.1M102.9 178.1L87.1 180.8M122.7 123.6L112.4 111.3" ${SPARK}/>`;

const PARTIAL = `<path data-part="slash" d="M168 50Q232.7 104.4 286 170Q221.3 115.6 168 50Z" fill="#e3b54f"/>
<g data-part="burst">
  <path d="M228 86L233.5 102.5L250.5 99L239 112L250.5 125L233.5 121.5L228 138L222.5 121.5L205.5 125L217 112L205.5 99L222.5 102.5Z" fill="#e3b54f" ${OUTLINE}/>
</g>
<path data-part="sparks" d="M222.1 78.5L220 66.7M259.9 100.4L271.2 96.3M245 141.4L251 151.8" ${SPARK}/>`;

const MISS = `<path data-part="swish" pathLength="1" d="M22.8 110.1A146 146 0 0 1 253.8 48.2" fill="none" stroke="#b8b4ab" stroke-width="6" stroke-linecap="round"/>
<path data-part="swish-trail" pathLength="1" d="M24 87.7A154 154 0 0 1 241.6 29.4" fill="none" stroke="#b8b4ab" stroke-opacity="0.6" stroke-width="3" stroke-linecap="round"/>`;

const MARKUP: Record<BossFxKind, string> = { hit: HIT, partial: PARTIAL, miss: MISS };
export const bossFxInner = (kind: BossFxKind) => MARKUP[kind];
