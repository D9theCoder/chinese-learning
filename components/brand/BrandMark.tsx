import type { ComponentProps } from "react";

/** Brand ink. The mark is an illustration, so it keeps its own colours in both
 * themes; only the rim and the outline change with the ground it sits on. */
const ink = { night: "#1f2a44", nightDeep: "#141c2e", leaf: "#3f8f6b", sprout: "#cfe9da", grid: "#8fc0a6", seal: "#c8423b", glow: "#ffd27a", paper: "#ffffff", paperWarm: "#f4f4f0", rim: "#e8e5df" } as const;

const head = "M15 26 C15 13, 22 10, 32 10 C42 10, 49 13, 49 26 C49 33, 43 35, 32 35 C21 35, 15 33, 15 26 Z";
const earLeft = "M26 11 C21 4, 15 6, 18 13 C20 15, 24 14, 27 13 Z";
const earRight = "M38 11 C43 4, 49 6, 46 13 C44 15, 40 14, 37 13 Z";

type BrandMarkProps = Omit<ComponentProps<"svg">, "children"> & {
  /** Rendered size in px (square). */
  size?: number;
  /** `night` adds a light sticker rim for dark grounds (the header is always night). */
  ground?: "paper" | "night";
  /** `small` (16 to 24px): head and cell outline only; guides, stroke and seal drop out. */
  variant?: "full" | "small";
};

/**
 * Ge-chan, the EZ Chinese mark: a sprout-eared character peeking over a
 * copybook practice cell, with a practice stroke and a cinnabar seal.
 * Decorative by default; the wordmark or the link carries the name.
 */
export function BrandMark({ size = 36, ground = "paper", variant = "full", ...props }: BrandMarkProps) {
  const night = ground === "night";
  const outline = night ? ink.nightDeep : ink.night;
  const small = variant === "small";
  return (
    <svg
      data-slot="brand-mark"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {night ? (
        <g fill={ink.rim} stroke={ink.rim} strokeLinejoin="round">
          <rect x="7" y="18" width="50" height="41" rx="7" strokeWidth={small ? 6 : 5.6} />
          <path d={earLeft} strokeWidth="5" />
          <path d={earRight} strokeWidth="5" />
          <path d={head} strokeWidth="5.4" />
        </g>
      ) : null}
      <rect x="7" y="18" width="50" height="41" rx="7" fill={night ? ink.paperWarm : ink.paper} stroke={outline} strokeWidth={small ? 4 : night ? 2.8 : 3.2} />
      {small ? null : (
        <>
          <path d="M11 54 H51 Q54 54 54 51 V22 H55.5 V52 Q55.5 57.5 50 57.5 H11 Z" fill={ink.sprout} />
          <g stroke={night ? ink.leaf : ink.grid} strokeWidth="2.2" strokeDasharray="4 3">
            <line x1="10" y1="39" x2="54" y2="39" />
            <line x1="32" y1="21" x2="32" y2="56" />
          </g>
          <rect x="40" y="43.5" width="11" height="11" rx="2.5" fill={ink.seal} />
          <path d="M43 46.2 H48.2 L47.2 52.2 L45.6 51.2 M43.4 50.6 Q45.6 49.4 47.4 48.2" fill="none" stroke={ink.glow} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14 51 Q21 44 27 49" fill="none" stroke={ink.leaf} strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      <g stroke={outline} strokeLinejoin="round">
        <path d={earLeft} fill={ink.leaf} strokeWidth={small ? 3 : 2.5} />
        <path d={earRight} fill={ink.leaf} strokeWidth={small ? 3 : 2.5} />
        <path d={head} fill={ink.sprout} strokeWidth={small ? 3.4 : 3} />
      </g>
      {small ? (
        <g fill={ink.night}>
          <ellipse cx="24" cy="23.5" rx="3.6" ry="4.4" />
          <ellipse cx="40" cy="23.5" rx="3.6" ry="4.4" />
        </g>
      ) : (
        <>
          <path d="M21 15 Q32 12 43 15" fill="none" stroke={ink.paper} strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="24" cy="23.5" rx="3.3" ry="4.2" fill={ink.night} />
          <circle cx="22.9" cy="22" r="1.3" fill={ink.paper} />
          <circle cx="25.1" cy="25.2" r="0.8" fill={ink.glow} />
          <path d="M36 24.5 Q39.5 19.8 43 24.5" fill="none" stroke={ink.night} strokeWidth="2.8" strokeLinecap="round" />
          <ellipse cx="19.2" cy="27.8" rx="2.4" ry="1.3" fill={ink.seal} />
          <ellipse cx="44.8" cy="27.8" rx="2.4" ry="1.3" fill={ink.seal} />
          <path d="M29.5 27.5 Q32 30.8 34.5 27.5" fill="none" stroke={ink.night} strokeWidth="2.1" strokeLinecap="round" />
          <ellipse cx="18" cy="35" rx="4.2" ry="2.8" fill={ink.paper} stroke={outline} strokeWidth={night ? 2.3 : 2.4} />
          <ellipse cx="46" cy="35" rx="4.2" ry="2.8" fill={ink.paper} stroke={outline} strokeWidth={night ? 2.3 : 2.4} />
        </>
      )}
    </svg>
  );
}

/** The live-text wordmark beside the mark: **EZ** heavy in grid green, **Chinese**
 * quieter in the ground's ink. A proper noun, never translated. */
export function BrandWordmark({ ground = "paper", className }: { ground?: "paper" | "night"; className?: string }) {
  return (
    <span data-slot="brand-wordmark" data-ground={ground} className={className ? `brand-wordmark ${className}` : "brand-wordmark"}>
      <span className="brand-wordmark-ez">EZ</span> <span className="brand-wordmark-name">Chinese</span>
    </span>
  );
}

export const brandName = "EZ Chinese";
