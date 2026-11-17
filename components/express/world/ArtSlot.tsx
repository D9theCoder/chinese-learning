"use client";

import { cn } from "cn";

export type ArtSlotState =
  | "default"
  | "open"
  | "done"
  | "cleared"
  | "locked"
  | "untried"
  | "not-defeated"
  | "guide"
  | "boss";

export type ArtSlotSize = "xs" | "sm" | "md" | "lg";

/**
 * Neutral placeholder frame marking where advisor-drawn Express world art
 * (`PlanetArt`, `GeChanCompanion`, `BossMonster`, `RegionNode`, icons) will
 * be wired at merge. Draws zero SVG art.
 */
export function ArtSlot({
  name,
  state = "default",
  size = "md",
  label,
  className,
}: {
  name: string;
  state?: ArtSlotState;
  size?: ArtSlotSize;
  label?: string;
  className?: string;
}) {
  return (
    <span
      data-art-slot={name}
      data-art-state={state}
      data-art-size={size}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("world-art-slot", className)}
    >
      <span className="world-art-tag">{name}</span>
    </span>
  );
}
