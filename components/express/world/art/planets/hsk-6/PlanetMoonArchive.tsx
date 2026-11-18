import { useId, type ComponentProps } from "react";
import { cn } from "cn";
import { MOON_ARCHIVE_VIEWBOX, moonArchiveInner } from "./parts";

/**
 * Moon Archive, the HSK 6 planet (v2 art). The art lives in `./parts.ts`;
 * this only frames it. Decorative: the planet's name and status are text
 * beside it.
 */
export function PlanetMoonArchive({ className, ...props }: Omit<ComponentProps<"svg">, "children">) {
  const prefix = `${useId().replace(/[^a-zA-Z0-9-]/g, "")}-ma`;
  return (
    <svg
      viewBox={MOON_ARCHIVE_VIEWBOX}
      data-planet-art="moon-archive"
      aria-hidden="true"
      focusable="false"
      className={cn("planet-moon-archive", className)}
      dangerouslySetInnerHTML={{ __html: moonArchiveInner(prefix) }}
      {...props}
    />
  );
}
