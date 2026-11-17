import type { ComponentProps } from "react";
import { cn } from "cn";
import { ARMILLARY_FRAME, ARMILLARY_VIEWBOX } from "./parts";

/**
 * The armillary frame (浑仪) that holds a planet on the star chart. The art
 * lives in `./parts.ts`; this only frames it. Decorative: the planet's name
 * and status are text beside it. Stack it behind the planet in a square
 * wrapper: frame at `absolute inset-0`, planet centred at `w-[64%]`.
 */
export function ArmillaryFrame({ className, ...props }: Omit<ComponentProps<"svg">, "children">) {
  return (
    <svg
      viewBox={ARMILLARY_VIEWBOX}
      data-frame-art="armillary"
      aria-hidden="true"
      focusable="false"
      className={cn("armillary-frame", className)}
      dangerouslySetInnerHTML={{ __html: ARMILLARY_FRAME }}
      {...props}
    />
  );
}
