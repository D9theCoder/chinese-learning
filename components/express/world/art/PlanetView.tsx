import type { ComponentProps } from "react";
import { PlanetLanternHaven } from "./planets/hsk-1/PlanetLanternHaven";
import { PlanetBambooReach } from "./planets/hsk-2/PlanetBambooReach";
import { PlanetJadeHarbour } from "./planets/hsk-3/PlanetJadeHarbour";
import { PlanetInkSpire } from "./planets/hsk-4/PlanetInkSpire";
import { PlanetSilkMeadow } from "./planets/hsk-5/PlanetSilkMeadow";

/**
 * A planet's v2 art by planet id. HSK 1 to 5 are drawn so far (Lantern Haven,
 * Bamboo Reach, Jade Harbour, Ink Spire, Silk Meadow); the HSK 6 planet is owed (docs/kanban/ongoing/express-world-v2-02-world-build.md §9).
 * `still` holds the planet at rest (thumbnails: only the focused planet is live).
 * Returns null for a planet without art, so a caller draws its own stand-in.
 */
export function PlanetView({ planetId, still = false, ...props }: { planetId: string; still?: boolean } & Omit<ComponentProps<"svg">, "children">) {
  if (planetId === "hsk-1") return <PlanetLanternHaven data-still={still ? "" : undefined} {...props} />;
  if (planetId === "hsk-2") return <PlanetBambooReach data-still={still ? "" : undefined} {...props} />;
  if (planetId === "hsk-3") return <PlanetJadeHarbour data-still={still ? "" : undefined} {...props} />;
  if (planetId === "hsk-4") return <PlanetInkSpire data-still={still ? "" : undefined} {...props} />;
  if (planetId === "hsk-5") return <PlanetSilkMeadow data-still={still ? "" : undefined} {...props} />;
  return null;
}

export const hasPlanetArt = (planetId: string) => ["hsk-1", "hsk-2", "hsk-3", "hsk-4", "hsk-5"].includes(planetId) || planetId === "hsk-5";
