import { useId, type ComponentProps } from "react";
import { cn } from "cn";
import { BAMBOO_REACH_VIEWBOX, bambooReachInner } from "./parts";

/**
 * Bamboo Reach, the HSK 2 planet (v2 art). The art lives in `./parts.ts`;
 * this only frames it. Decorative: the planet's name and status are text
 * beside it.
 */
export function PlanetBambooReach({ className, ...props }: Omit<ComponentProps<"svg">, "children">) {
  const prefix = `${useId().replace(/[^a-zA-Z0-9-]/g, "")}-br`;
  return (
    <svg
      viewBox={BAMBOO_REACH_VIEWBOX}
      data-planet-art="bamboo-reach"
      aria-hidden="true"
      focusable="false"
      className={cn("planet-bamboo-reach", className)}
      dangerouslySetInnerHTML={{ __html: bambooReachInner(prefix) }}
      {...props}
    />
  );
}
