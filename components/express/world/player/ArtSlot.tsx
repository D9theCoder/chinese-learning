"use client";

import { cn } from "cn";

export type ArtSlotProps = {
  /** Art slot identifier wired to `GeChanCompanion` / `BossMonster` at merge, e.g. `ge-chan:cheer`, `boss:hsk-1-r01:hit`. */
  name: string;
  variant?: "companion" | "boss";
  label?: string;
  className?: string;
};

/** Neutral placeholder container for advisor-drawn SVG art owned by the Art worker. */
export function ArtSlot({ name, variant = "companion", label, className }: ArtSlotProps) {
  return (
    <div
      data-art-slot={name}
      data-art-variant={variant}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "world-art-slot inline-flex items-center justify-center rounded-(--radius-control) border border-dashed border-border/70 bg-muted/40 text-muted-foreground select-none",
        variant === "boss" ? "min-h-14 min-w-14 px-3 py-1.5" : "h-10 min-w-10 px-2.5",
        className,
      )}
    >
      <span className="text-(length:--type-micro) font-medium tracking-wide opacity-80">
        {name}
      </span>
    </div>
  );
}
