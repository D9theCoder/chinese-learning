import { useId, type ComponentProps } from "react";
import { cn } from "cn";
import { INK_SPIRE_VIEWBOX, inkSpireInner } from "./parts";

/**
 * Ink Spire, the HSK 4 planet (v2 art). The art lives in `./parts.ts`;
 * this only frames it. Decorative: the planet's name and status are text
 * beside it.
 */
export function PlanetInkSpire({ className, ...props }: Omit<ComponentProps<"svg">, "children">) {
  const prefix = `${useId().replace(/[^a-zA-Z0-9-]/g, "")}-is`;
  return (
    <svg
      viewBox={INK_SPIRE_VIEWBOX}
      data-planet-art="ink-spire"
      aria-hidden="true"
      focusable="false"
      className={cn("planet-ink-spire", className)}
      dangerouslySetInnerHTML={{ __html: inkSpireInner(prefix) }}
      {...props}
    />
  );
}
