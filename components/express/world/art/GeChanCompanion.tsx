import { useId, type ComponentProps, type CSSProperties } from "react";
import { cn } from "cn";

export type GeChanMood = "neutral" | "cheer" | "worried";

/* Head and ears are the BrandMark's own paths, so the companion stays the same character. */
const head = "M15 26 C15 13, 22 10, 32 10 C42 10, 49 13, 49 26 C49 33, 43 35, 32 35 C21 35, 15 33, 15 26 Z";
const earLeft = "M26 11 C21 4, 15 6, 18 13 C20 15, 24 14, 27 13 Z";
const earRight = "M38 11 C43 4, 49 6, 46 13 C44 15, 40 14, 37 13 Z";

const ink = "var(--world-gechan-ink)";
const line = "var(--world-art-ink)";
const paper = "var(--world-gechan-paper)";
const glow = "var(--world-gechan-glow)";
const leaf = "var(--world-gechan-leaf)";
const sprout = "var(--world-gechan-sprout)";
const seal = "var(--world-gechan-seal)";
const rim = "var(--world-gechan-rim)";

const spark = (i: number) => ({ "--i": i }) as CSSProperties;

/** Ge-chan as the floating companion: the BrandMark character, with its practice
 * cell as a hover pod. `mood` swaps the face, ears and hands. Decorative: callers
 * state the mood in text. Needs an `.express-world` ancestor. */
export function GeChanCompanion({
  mood = "neutral",
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { mood?: GeChanMood }) {
  const jet = `${useId()}-jet`;
  return (
    <svg
      viewBox="-8 -6 80 88"
      aria-hidden="true"
      focusable="false"
      data-mood={mood}
      className={cn("world-art gechan", className)}
      {...props}
    >
      <defs>
        <radialGradient id={jet}>
          <stop offset="0" stopColor={glow} stopOpacity="0.55" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="gechan-float">
        <g className="gechan-mood">
          {/* Twin jets: drawn first, so the pod hides their tops. */}
          <ellipse className="gechan-jet-glow" cx="32" cy="66" rx="22" ry="10" fill={`url(#${jet})`} />
          <g className="gechan-flame">
            <path d="M16.5 60Q16.5 66.5 20 73Q23.5 66.5 23.5 60Z" fill={glow} />
            <path d="M18.5 60Q18.5 64.5 20 68.5Q21.5 64.5 21.5 60Z" fill={paper} />
          </g>
          <g className="gechan-flame">
            <path d="M40.5 60Q40.5 66.5 44 73Q47.5 66.5 47.5 60Z" fill={glow} />
            <path d="M42.5 60Q42.5 64.5 44 68.5Q45.5 64.5 45.5 60Z" fill={paper} />
          </g>
          {/* Sticker rim, as on the BrandMark's night ground. */}
          <g fill={rim} stroke={rim} strokeLinejoin="round">
            <rect x="7" y="18" width="50" height="41" rx="7" strokeWidth="5.6" />
            <path className="gechan-ear gechan-ear-l" d={earLeft} strokeWidth="5" />
            <path className="gechan-ear gechan-ear-r" d={earRight} strokeWidth="5" />
            <path d={head} strokeWidth="5.4" />
          </g>
          {/* Practice cell. */}
          <rect x="7" y="18" width="50" height="41" rx="7" fill="var(--world-gechan-paper-warm)" stroke={line} strokeWidth="2.8" />
          <path d="M11 54 H51 Q54 54 54 51 V22 H55.5 V52 Q55.5 57.5 50 57.5 H11 Z" fill={sprout} />
          <g stroke={leaf} strokeWidth="2.2" strokeDasharray="4 3">
            <line x1="10" y1="39" x2="54" y2="39" />
            <line x1="32" y1="21" x2="32" y2="56" />
          </g>
          <rect x="40" y="43.5" width="11" height="11" rx="2.5" fill={seal} />
          <path d="M43 46.2 H48.2 L47.2 52.2 L45.6 51.2 M43.4 50.6 Q45.6 49.4 47.4 48.2" fill="none" stroke={glow} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14 51 Q21 44 27 49" fill="none" stroke={leaf} strokeWidth="3" strokeLinecap="round" />
          {/* Ears and head. */}
          <g stroke={line} strokeLinejoin="round">
            <path className="gechan-ear gechan-ear-l" d={earLeft} fill={leaf} strokeWidth="2.5" />
            <path className="gechan-ear gechan-ear-r" d={earRight} fill={leaf} strokeWidth="2.5" />
            <path d={head} fill={sprout} strokeWidth="3" />
          </g>
          <path d="M21 15 Q32 12 43 15" fill="none" stroke={paper} strokeWidth="2.4" strokeLinecap="round" />
          <g className="gechan-blush" fill={seal}>
            <ellipse cx="19.2" cy="27.8" rx="2.4" ry="1.3" />
            <ellipse cx="44.8" cy="27.8" rx="2.4" ry="1.3" />
          </g>
          {/* Faces: all three are drawn; data-mood shows one. */}
          <g className="gechan-face" data-face="neutral">
            <g className="gechan-eyes">
              <ellipse cx="24" cy="23.5" rx="3.3" ry="4.2" fill={ink} />
              <circle cx="22.9" cy="22" r="1.3" fill={paper} />
              <circle cx="25.1" cy="25.2" r="0.8" fill={glow} />
              <ellipse cx="40" cy="23.5" rx="3.3" ry="4.2" fill={ink} />
              <circle cx="38.9" cy="22" r="1.3" fill={paper} />
              <circle cx="41.1" cy="25.2" r="0.8" fill={glow} />
            </g>
            <path d="M29.5 27.5 Q32 30.8 34.5 27.5" fill="none" stroke={ink} strokeWidth="2.1" strokeLinecap="round" />
          </g>
          <g className="gechan-face" data-face="cheer">
            <path d="M20.5 25Q24 20.2 27.5 25M36.5 25Q40 20.2 43.5 25" fill="none" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
            <path d="M28.8 27.2H35.2Q34.8 32 32 32Q29.2 32 28.8 27.2Z" fill={ink} stroke={ink} strokeWidth="1.2" strokeLinejoin="round" />
            <ellipse cx="32" cy="30.9" rx="1.7" ry="0.9" fill={seal} />
          </g>
          <g className="gechan-face" data-face="worried">
            <path d="M20.5 19L26.8 17M43.5 19L37.2 17" fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
            <g className="gechan-eyes">
              <ellipse cx="24" cy="24.2" rx="2.9" ry="3.6" fill={ink} />
              <circle cx="23" cy="22.9" r="1.1" fill={paper} />
              <ellipse cx="40" cy="24.2" rx="2.9" ry="3.6" fill={ink} />
              <circle cx="39" cy="22.9" r="1.1" fill={paper} />
            </g>
            <path d="M29.4 29.6Q30.7 27.8 32 29.2Q33.3 30.6 34.6 28.8" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" />
          </g>
          <ellipse className="gechan-hand gechan-hand-l" cx="18" cy="35" rx="4.2" ry="2.8" fill={paper} stroke={line} strokeWidth="2.3" />
          <ellipse className="gechan-hand gechan-hand-r" cx="46" cy="35" rx="4.2" ry="2.8" fill={paper} stroke={line} strokeWidth="2.3" />
          {/* Worried only. */}
          <path className="gechan-drop" d="M56 5Q58.8 9 58.8 10.8A2.8 2.8 0 0 1 53.2 10.8Q53.2 9 56 5Z" fill="var(--world-gechan-drop)" stroke={line} strokeWidth="1.6" strokeLinejoin="round" />
        </g>
      </g>
      {/* Cheer only, and only while animating: hidden at rest. */}
      <g fill={glow}>
        <path className="gechan-sparkle" style={spark(0)} d="M2 7Q2 12 7 12Q2 12 2 17Q2 12 -3 12Q2 12 2 7Z" />
        <path className="gechan-sparkle" style={spark(1)} d="M63 -1Q63 3 67 3Q63 3 63 7Q63 3 59 3Q63 3 63 -1Z" />
        <path className="gechan-sparkle" style={spark(2)} d="M68 26.5Q68 30 71.5 30Q68 30 68 33.5Q68 30 64.5 30Q68 30 68 26.5Z" />
        <path className="gechan-sparkle" style={spark(3)} d="M-2 33Q-2 36 1 36Q-2 36 -2 39Q-2 36 -5 36Q-2 36 -2 33Z" />
      </g>
    </svg>
  );
}
