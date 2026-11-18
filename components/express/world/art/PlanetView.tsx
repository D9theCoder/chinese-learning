import type { ComponentProps, ComponentType } from "react";
import { PlanetLanternHaven } from "./planets/hsk-1/PlanetLanternHaven";
import { PlanetBambooReach } from "./planets/hsk-2/PlanetBambooReach";
import { PlanetJadeHarbour } from "./planets/hsk-3/PlanetJadeHarbour";
import { PlanetInkSpire } from "./planets/hsk-4/PlanetInkSpire";
import { PlanetSilkMeadow } from "./planets/hsk-5/PlanetSilkMeadow";
import { PlanetMoonArchive } from "./planets/hsk-6/PlanetMoonArchive";

type PlanetArtProps = Omit<ComponentProps<"svg">, "children">;

/** The v2 art for each planet, by planet id (docs/kanban/ongoing/express-world-v2-02-world-build.md §9). */
const PLANET_ART: Record<string, ComponentType<PlanetArtProps>> = {
  "hsk-1": PlanetLanternHaven,
  "hsk-2": PlanetBambooReach,
  "hsk-3": PlanetJadeHarbour,
  "hsk-4": PlanetInkSpire,
  "hsk-5": PlanetSilkMeadow,
  "hsk-6": PlanetMoonArchive,
};

/**
 * A planet's v2 art by planet id. `still` holds the planet at rest (thumbnails:
 * only the focused planet is live). Returns null for a planet without art, so a
 * caller draws its own stand-in.
 */
export function PlanetView({ planetId, still = false, ...props }: { planetId: string; still?: boolean } & PlanetArtProps) {
  const Art = PLANET_ART[planetId];
  return Art ? <Art data-still={still ? "" : undefined} {...props} /> : null;
}

export const hasPlanetArt = (planetId: string) => planetId in PLANET_ART;
