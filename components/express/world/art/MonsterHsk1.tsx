import { useId, type ComponentProps } from "react";
import { cn } from "cn";

export type BossMonsterState = "idle" | "hit" | "defeated" | "triumphant";

const body = "M36 124C28 84 48 40 80 40C112 40 132 84 124 124Q117 136 110 124Q102 136 95 124Q87.5 136 80 124Q72.5 136 65 124Q58 136 50 124Q43 136 36 124Z";
const arm = "M44 100C28 102 16 90 22 72q1-6 7-6";
const line = "var(--world-art-ink)";

const armStrokes = (
  <>
    <path d={arm} stroke={line} strokeWidth="10" />
    <path d={arm} stroke="var(--world-hsk1-monster)" strokeWidth="5.5" />
  </>
);

/** HSK 1 boss: a tide lurker rising from a tide pool. `state` picks the pose,
 * face and arms. Decorative; needs an `.express-world` ancestor. */
export function MonsterHsk1({
  state = "idle",
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { state?: BossMonsterState }) {
  const id = useId();
  const skin = `${id}-skin`;
  const aura = `${id}-aura`;
  return (
    <svg
      viewBox="0 0 160 160"
      aria-hidden="true"
      focusable="false"
      data-monster="hsk-1"
      data-state={state}
      className={cn("world-art monster monster-hsk1", className)}
      {...props}
    >
      <defs>
        <radialGradient id={skin} cx="0.38" cy="0.3" r="0.85">
          <stop offset="0" stopColor="var(--world-hsk1-monster-lit)" />
          <stop offset="0.5" stopColor="var(--world-hsk1-monster)" />
          <stop offset="1" stopColor="var(--world-hsk1-monster-deep)" />
        </radialGradient>
        <radialGradient id={aura}>
          <stop offset="0.45" stopColor="var(--world-hsk1-monster-lit)" stopOpacity="0.7" />
          <stop offset="1" stopColor="var(--world-hsk1-monster-lit)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="monster-aura" cx="80" cy="84" r="72" fill={`url(#${aura})`} />
      {/* Tide pool: stays put while the monster moves. */}
      <ellipse cx="80" cy="131" rx="60" ry="9" fill="var(--world-hsk1-sea)" stroke={line} strokeWidth="2.5" />
      <path d="M27 132q5-3 11-2M122 130q6 0 11 2" fill="none" stroke="var(--world-hsk1-sea-lit)" strokeWidth="2" strokeLinecap="round" />
      <g className="monster-pose">
        <g className="monster-breath">
          {/* Arms and horns are drawn first, so the body hides their roots. */}
          <g className="monster-arm monster-arm-l" fill="none" strokeLinecap="round">{armStrokes}</g>
          <g className="monster-arm monster-arm-r" fill="none" strokeLinecap="round">
            <g transform="translate(160 0) scale(-1 1)">{armStrokes}</g>
          </g>
          <path d="M56 54C52 40 50 28 42 20C54 26 66 36 70 46ZM104 54C108 40 110 28 118 20C106 26 94 36 90 46Z" fill="var(--world-hsk1-monster-horn)" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
          <path d={body} fill={`url(#${skin})`} stroke={line} strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="76" cy="52" rx="7" ry="2.4" transform="rotate(-14 76 52)" fill="var(--world-hsk1-monster-lit)" opacity="0.55" />
          <g fill="var(--world-hsk1-monster-mark)" opacity="0.8">
            <ellipse cx="50" cy="104" rx="4" ry="2.5" />
            <ellipse cx="111" cy="98" rx="3.5" ry="2.2" />
            <ellipse cx="103" cy="58" rx="4" ry="2.5" />
          </g>
          {/* Faces: both are drawn; data-state shows one. */}
          <g data-eyes="open">
            <path d="M54 70L74 78Q75 89 65 90Q54 90 54 70ZM106 70L86 78Q85 89 95 90Q106 90 106 70Z" fill="var(--world-hsk1-monster-eye)" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
            <ellipse cx="66" cy="83" rx="2.2" ry="4.2" fill={line} />
            <ellipse cx="94" cy="83" rx="2.2" ry="4.2" fill={line} />
            <path d="M51 67L76 77M109 67L84 77" fill="none" stroke={line} strokeWidth="4" strokeLinecap="round" />
          </g>
          <path data-eyes="hurt" d="M56 74L70 81L56 88M104 74L90 81L104 88" fill="none" stroke={line} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <g data-mouth="grin">
            <path d="M56 100Q80 108 104 100Q98 117 80 117Q62 117 56 100Z" fill="var(--world-hsk1-monster-mouth)" stroke={line} strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M62 101.6L65.5 109L69 102.9ZM72 103.5L76 111.5L80 104ZM80 104L84 111.5L88 103.5ZM91 102.9L94.5 109L98 101.6Z" fill="var(--world-hsk1-monster-tooth)" stroke={line} strokeWidth="1.2" strokeLinejoin="round" />
          </g>
          <path data-mouth="frown" d="M63 110Q69 103 75 109T87 109T99 108" fill="none" stroke={line} strokeWidth="3.5" strokeLinecap="round" />
          {/* Hit only, and only while animating. */}
          <path className="monster-flash" d={body} fill="var(--world-hsk1-monster-tooth)" />
        </g>
      </g>
      {/* Hit only, and only while animating: hidden at rest. */}
      <g fill="var(--world-hsk1-glint)">
        <path className="monster-star" d="M126 31Q126 40 135 40Q126 40 126 49Q126 40 117 40Q126 40 126 31Z" />
        <path className="monster-star" d="M30 42Q30 48 36 48Q30 48 30 54Q30 48 24 48Q30 48 30 42Z" />
      </g>
    </svg>
  );
}
