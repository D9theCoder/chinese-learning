import type { ComponentProps } from "react";
import { PlanetLanternHaven } from "./planets/hsk-1/PlanetLanternHaven";
import { PlanetBambooReach } from "./planets/hsk-2/PlanetBambooReach";
import { PlanetJadeHarbour } from "./planets/hsk-3/PlanetJadeHarbour";

/**
 * A planet's v2 art by planet id. Lantern Haven, Bamboo Reach and Jade Harbour
 * (HSK 1 to 3) are drawn so far; the HSK 4 to 6 planets are owed (docs/kanban/ongoing/express-world-v2-02-world-build.md §9).
 * `still` holds the planet at rest (thumbnails: only the focused planet is live).
 * Returns null for a planet without art, so a caller draws its own stand-in.
 */
export function PlanetView({ planetId, still = false, ...props }: { planetId: string; still?: boolean } & Omit<ComponentProps<"svg">, "children">) {
  if (planetId === "hsk-1") return <PlanetLanternHaven data-still={still ? "" : undefined} {...props} />;
  if (planetId === "hsk-2") return <PlanetBambooReach data-still={still ? "" : undefined} {...props} />;
  if (planetId === "hsk-3") return <PlanetJadeHarbour data-still={still ? "" : undefined} {...props} />;
  return null;
}

export const hasPlanetArt = (planetId: string) => planetId === "hsk-1" || planetId === "hsk-2" || planetId === "hsk-3";
