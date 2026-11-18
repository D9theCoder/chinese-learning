import { useId, type ComponentProps } from "react";
import { cn } from "cn";
import { JADE_HARBOUR_VIEWBOX, jadeHarbourInner } from "./parts";

/**
 * Jade Harbour, the HSK 3 planet (v2 art). The art lives in `./parts.ts`;
 * this only frames it. Decorative: the planet's name and status are text
 * beside it.
 */
export function PlanetJadeHarbour({ className, ...props }: Omit<ComponentProps<"svg">, "children">) {
  const prefix = `${useId().replace(/[^a-zA-Z0-9-]/g, "")}-jh`;
  return (
    <svg
      viewBox={JADE_HARBOUR_VIEWBOX}
      data-planet-art="jade-harbour"
      aria-hidden="true"
      focusable="false"
      className={cn("planet-jade-harbour", className)}
      dangerouslySetInnerHTML={{ __html: jadeHarbourInner(prefix) }}
      {...props}
    />
  );
}
