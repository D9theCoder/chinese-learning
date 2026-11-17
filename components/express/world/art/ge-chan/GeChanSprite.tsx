import { useId, type ComponentProps } from "react";
import { cn } from "cn";
import { GE_CHAN_VIEWBOX, geChanInner, type GeChanGround } from "./parts";

export type { GeChanGround } from "./parts";

/**
 * Ge-chan, full body (anime style). The art lives in `./parts.ts`; this only
 * frames it. Decorative unless `label` is given. `ground="night"` adds the
 * paper rim that keeps her silhouette readable on dark grounds.
 */
export function GeChanSprite({
  ground = "paper",
  label,
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { ground?: GeChanGround; label?: string }) {
  const rimId = `${useId().replace(/:/g, "")}-ge-chan-rim`;
  return (
    <svg
      viewBox={GE_CHAN_VIEWBOX}
      data-sprite="ge-chan"
      data-mood="neutral"
      data-ground={ground}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      className={cn("ge-chan-sprite", className)}
      dangerouslySetInnerHTML={{ __html: geChanInner(ground, rimId) }}
      {...props}
    />
  );
}
