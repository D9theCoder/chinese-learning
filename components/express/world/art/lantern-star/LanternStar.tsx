import { useId, type ComponentProps } from "react";
import { cn } from "cn";
import { LANTERN_STAR_VIEWBOX, lanternStarInner, type LanternStarState } from "./parts";

export type { LanternStarState } from "./parts";

/**
 * A region's star in the landing constellation. The art lives in
 * `./parts.ts`; this only frames it. Decorative: the region's name and state
 * are the accessible name of the control that holds it. Size it at 44px and
 * set `--i` to the region's index so the lanterns do not flicker in step. The
 * current star's outer ring is wider than the box, hence `overflow-visible`.
 */
export function LanternStar({ state, className, ...props }: Omit<ComponentProps<"svg">, "children"> & { state: LanternStarState }) {
  const prefix = `${useId().replace(/[^a-zA-Z0-9-]/g, "")}-ls`;
  return (
    <svg
      viewBox={LANTERN_STAR_VIEWBOX}
      data-lantern-star=""
      data-state={state}
      aria-hidden="true"
      focusable="false"
      className={cn("lantern-star overflow-visible", className)}
      dangerouslySetInnerHTML={{ __html: lanternStarInner(state, prefix) }}
      {...props}
    />
  );
}
