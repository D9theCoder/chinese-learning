import type { ComponentProps } from "react";
import { cn } from "cn";
import { BOSS_SHIELD_VIEWBOX, bossShieldInner } from "./parts";

/**
 * The shield around the boss: one segment per question, the first `cracked`
 * cracked. `fresh` is the segment that cracked just now (it flashes), and
 * `broken` removes the whole ring at the reveal. Decorative: progress is in
 * words beside it. The art lives in `./parts.ts`.
 */
export function BossShield({
  count,
  cracked,
  fresh = null,
  broken = false,
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { count: number; cracked: number; fresh?: number | null; broken?: boolean }) {
  return (
    <svg
      viewBox={BOSS_SHIELD_VIEWBOX}
      data-broken={broken ? "" : undefined}
      aria-hidden="true"
      focusable="false"
      className={cn("boss-shield", className)}
      dangerouslySetInnerHTML={{ __html: bossShieldInner(count, Math.min(cracked, count), broken ? null : fresh) }}
      {...props}
    />
  );
}
