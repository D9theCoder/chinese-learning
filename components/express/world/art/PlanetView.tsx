import type { ComponentProps } from "react";
import { PlanetLanternHaven } from "./planets/hsk-1/PlanetLanternHaven";

/**
 * A planet's v2 art by planet id. Only Lantern Haven (HSK 1) is drawn so far;
 * the HSK 2 to 6 planets are owed (docs/kanban/ongoing/express-world-v2-02-world-build.md §9).
 * `still` holds the planet at rest (thumbnails: only the focused planet is live).
 * Returns null for a planet without art, so a caller draws its own stand-in.
 */
export function PlanetView({ planetId, still = false, ...props }: { planetId: string; still?: boolean } & Omit<ComponentProps<"svg">, "children">) {
  if (planetId === "hsk-1") return <PlanetLanternHaven data-still={still ? "" : undefined} {...props} />;
  return null;
}

export const hasPlanetArt = (planetId: string) => planetId === "hsk-1";
