import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";

export type RegionNodeState = "open" | "done" | "cleared" | "boss" | "assessment" | "assessment-done";

const line = "var(--world-art-ink)";

/* Boss horns, shared by `boss` and `cleared`. Drawn first, so the head hides their roots. */
const horns = (fill: string) => (
  <g className="region-node-horns" fill={fill} stroke={line} strokeWidth="2" strokeLinejoin="round">
    <path d="M14.2 19C12.6 14.5 11.8 11 9.5 7.5C14 9.2 18.6 12.2 21 16Z" />
    <path d="M33.8 19C35.4 14.5 36.2 11 38.5 7.5C34 9.2 29.4 12.2 27 16Z" />
  </g>
);

const shapes: Record<RegionNodeState, ReactNode> = {
  open: (
    <>
      <circle cx="24" cy="24" r="15" fill="var(--world-node-pad)" stroke="var(--world-node-line)" strokeWidth="2.5" />
      <circle cx="24" cy="24" r="9" fill="none" stroke="var(--world-node-line)" strokeWidth="1.5" pathLength={20} strokeDasharray="1.1 0.9" opacity="0.6" />
      <circle className="region-node-core" cx="24" cy="24" r="4" fill="var(--world-node-core)" />
    </>
  ),
  done: (
    <>
      <circle cx="24" cy="24" r="15" fill="var(--world-node-done)" stroke={line} strokeWidth="2.5" />
      <path d="M14 20.5A10.6 10.6 0 0 1 21.5 13.7" fill="none" stroke="var(--world-node-done-lit)" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <path d="M16.6 24.6L21.8 29.6L31.6 18.9" fill="none" stroke={line} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  assessment: (
    <>
      <rect x="11" y="11" width="26" height="26" rx="5" transform="rotate(45 24 24)" fill="var(--world-node-paper)" stroke={line} strokeWidth="2.5" />
      <path d="M17 19.5H31M17 24H31M17 28.5H24.5" fill="none" stroke={line} strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  "assessment-done": (
    <>
      <rect x="11" y="11" width="26" height="26" rx="5" transform="rotate(45 24 24)" fill="var(--world-node-paper-done)" stroke={line} strokeWidth="2.5" />
      <path d="M13.5 21L21 13.5" fill="none" stroke="var(--world-node-paper-lit)" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      <path d="M17.2 24.4L22 29L30.6 19.6" fill="none" stroke={line} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  boss: (
    <>
      {horns("var(--world-node-boss-horn)")}
      <circle cx="24" cy="26" r="14.5" fill="var(--world-node-boss)" stroke={line} strokeWidth="2.5" />
      <path d="M16.2 22.6L22.4 25.3Q22.4 29.2 19.3 29.2Q16.2 28.6 16.2 22.6ZM31.8 22.6L25.6 25.3Q25.6 29.2 28.7 29.2Q31.8 28.6 31.8 22.6Z" fill="var(--world-node-boss-eye)" />
      <ellipse cx="19.6" cy="26.6" rx="0.9" ry="1.7" fill={line} />
      <ellipse cx="28.4" cy="26.6" rx="0.9" ry="1.7" fill={line} />
      <path d="M15.2 21.4L22.8 24.8M32.8 21.4L25.2 24.8" fill="none" stroke={line} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M18 33Q24 35.6 30 33Q28.6 37.6 24 37.6Q19.4 37.6 18 33Z" fill="var(--world-node-boss-mouth)" stroke={line} strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M20.6 33.9L22 36.4L23.4 34.5ZM24.6 34.5L26 36.4L27.4 33.9Z" fill="var(--world-node-boss-tooth)" />
    </>
  ),
  cleared: (
    <>
      {horns("var(--world-node-husk-horn)")}
      <circle cx="24" cy="26" r="14.5" fill="var(--world-node-husk)" stroke={line} strokeWidth="2.5" />
      {/* The seal: a cinnabar square with 完, tilted like the app's .seal. */}
      <g className="region-node-seal">
        <g transform="rotate(-4 24 26)">
          <rect x="13" y="15" width="22" height="22" rx="1" fill="var(--world-node-seal)" />
          <path
            d="M24 18.8V20.6M17.3 24.5V22.3H30.7V24.5M20.6 25.9H27.4M17.8 28.9H30.2M22 28.9Q21.6 32 17.6 33.5M26 28.9V31.7Q26 33.3 27.6 33.3H30.9V31.9"
            fill="none"
            stroke="var(--world-node-seal-ink)"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </>
  ),
};

/** One stop on a region's path. The shape differs per state, so it never relies on
 * colour alone. Decorative: callers state the node's kind and status in text.
 * Needs an `.express-world` ancestor; a `data-world-host` control drives the reaction. */
export function RegionNode({
  state,
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { state: RegionNodeState }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      data-state={state}
      className={cn("world-art region-node", className)}
      {...props}
    >
      {/* Reaction only: hidden at rest. */}
      <circle className="region-node-halo" cx="24" cy="24" r="22" fill="var(--world-node-halo)" />
      <g className="region-node-react" key={state}>
        {shapes[state]}
      </g>
    </svg>
  );
}
