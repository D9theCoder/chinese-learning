import type { ReactNode } from "react";
import { cn } from "cn";

export type ArtFrameSize = "xs" | "sm" | "md" | "lg" | "xl";

/** Sizes the world art and carries its palette, so art renders the same inside or
 * outside an `.express-world` screen (the level and paper players sit outside one).
 * Decorative unless `label` is given. */
export function ArtFrame({
  size = "md",
  label,
  className,
  children,
}: {
  size?: ArtFrameSize;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      data-size={size}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("world-art-frame", className)}
    >
      {children}
    </span>
  );
}
