import type { PlanetId } from "@/lib/express/world/types";
import { PlanetHsk1 } from "./PlanetHsk1";

/** A planet's portrait. Decorative; the planet's name and status are text beside it.
 * Needs an `.express-world` ancestor for its colours; a host control marked
 * `data-world-host` drives the hover, focus and press reaction. */
export function PlanetArt({ planetId, state }: { planetId: PlanetId; state: "published" | "locked" }) {
  if (planetId === "hsk-1") return <PlanetHsk1 state={state} />;
  return null;
}
