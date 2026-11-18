import { useId, type ComponentProps } from "react";
import { cn } from "cn";
import { SILK_MEADOW_VIEWBOX, silkMeadowInner } from "./parts";

/**
 * Silk Meadow, the HSK 5 planet (v2 art). The art lives in `./parts.ts`;
 * this only frames it. Decorative: the planet's name and status are text
 * beside it.
 */
export function PlanetSilkMeadow({ className, ...props }: Omit<ComponentProps<"svg">, "children">) {
  const prefix = `${useId().replace(/[^a-zA-Z0-9-]/g, "")}-sm`;
  return (
    <svg
      viewBox={SILK_MEADOW_VIEWBOX}
      data-planet-art="silk-meadow"
      aria-hidden="true"
      focusable="false"
      className={cn("planet-silk-meadow", className)}
      dangerouslySetInnerHTML={{ __html: silkMeadowInner(prefix) }}
      {...props}
    />
  );
}
