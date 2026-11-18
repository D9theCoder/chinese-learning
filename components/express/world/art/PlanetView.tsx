import type { ComponentProps, ComponentType } from "react";
import { PlanetLanternHaven } from "./planets/hsk-1/PlanetLanternHaven";
import { PlanetBambooReach } from "./planets/hsk-2/PlanetBambooReach";
import { PlanetJadeHarbour } from "./planets/hsk-3/PlanetJadeHarbour";
import { PlanetInkSpire } from "./planets/hsk-4/PlanetInkSpire";
import { PlanetSilkMeadow } from "./planets/hsk-5/PlanetSilkMeadow";
import { PlanetMoonArchive } from "./planets/hsk-6/PlanetMoonArchive";

type PlanetArtProps = Omit<ComponentProps<"svg">, "children">;

/** The v2 art for each planet, by planet id (docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-02-world-build.md §9). */
const PLANET_ART: Record<string, ComponentType<PlanetArtProps>> = {
  "hsk-1": PlanetLanternHaven,
  "hsk-2": PlanetBambooReach,
  "hsk-3": PlanetJadeHarbour,
  "hsk-4": PlanetInkSpire,
  "hsk-5": PlanetSilkMeadow,
  "hsk-6": PlanetMoonArchive,
};

/**
 * A planet's v2 art by planet id. The live SVG (animated) is for the focused
 * planet; `still` shows its pre-rendered resting WebP instead (the star chart's
 * other planets and thumbnails; `npm run planets:export`, spec §9 alternative
 * A). Returns null for a planet without art, so a caller draws its own stand-in.
 */
export function PlanetView({ planetId, still = false, className, style }: { planetId: string; still?: boolean } & Pick<PlanetArtProps, "className" | "style">) {
  const Art = PLANET_ART[planetId];
  if (!Art) return null;
  if (still) {
    // A fixed, pre-sized asset: next/image's optimiser would add nothing.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/planets/${planetId}.webp`} alt="" aria-hidden="true" width={360} height={360} decoding="async" draggable={false} className={className} style={style} />;
  }
  return <Art className={className} style={style} />;
}

export const hasPlanetArt = (planetId: string) => planetId in PLANET_ART;
