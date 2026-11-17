import { useId, type ComponentProps } from "react";
import { cn } from "cn";
import { GE_CHAN_VIEWBOX, geChanInner, type GeChanGround, type GeChanMood } from "./parts";

export type { GeChanGround, GeChanMood } from "./parts";

/**
 * Ge-chan, full body (anime style). The art lives in `./parts.ts`; this only
 * frames it. Decorative unless `label` is given. `ground="night"` adds the
 * paper rim that keeps her silhouette readable on dark grounds. `mood` only
 * changes `data-mood`; the pose CSS swaps parts, so the idle loop survives a
 * mood change. Callers state the mood in words where it matters.
 */
export function GeChanSprite({
  ground = "paper",
  mood = "neutral",
  label,
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { ground?: GeChanGround; mood?: GeChanMood; label?: string }) {
  const rimId = `${useId().replace(/:/g, "")}-ge-chan-rim`;
  return (
    <svg
      viewBox={GE_CHAN_VIEWBOX}
      data-sprite="ge-chan"
      data-mood={mood}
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
