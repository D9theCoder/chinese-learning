import { useId, type ComponentProps } from "react";
import { cn } from "cn";
import { LANTERN_HAVEN_VIEWBOX, lanternHavenInner } from "./parts";

/**
 * Lantern Haven, the HSK 1 planet (v2 art). The art lives in `./parts.ts`;
 * this only frames it. Decorative: the planet's name and status are text
 * beside it.
 */
export function PlanetLanternHaven({ className, ...props }: Omit<ComponentProps<"svg">, "children">) {
  const prefix = `${useId().replace(/[^a-zA-Z0-9-]/g, "")}-lh`;
  return (
    <svg
      viewBox={LANTERN_HAVEN_VIEWBOX}
      data-planet-art="lantern-haven"
      aria-hidden="true"
      focusable="false"
      className={cn("planet-lantern-haven", className)}
      dangerouslySetInnerHTML={{ __html: lanternHavenInner(prefix) }}
      {...props}
    />
  );
}
