import { paintedPlanets } from "@/lib/express/world/art";
import { hasModels } from "../biomes";

/**
 * Which art a world screen wears. Painted is the look (owner, 2026-11-29: every
 * chapter its own painted style); Lantern Haven's earlier 3D models remain as
 * the fallback, and `?art=3d` or `?art=painted` picks one and this device keeps
 * the choice. Free of PixiJS, so the stage can ask without loading it.
 */
const KEY = "express-art";
let seen: string | null = null;
let painted = true;
let failed = false;

function chosen() {
  const search = window.location.search;
  if (search === seen) return painted;
  seen = search;
  const asked = new URLSearchParams(search).get("art");
  try {
    if (asked === "painted" || asked === "3d") window.localStorage.setItem(KEY, asked);
    painted = (asked ?? window.localStorage.getItem(KEY)) !== "3d";
  } catch {
    painted = asked !== "3d";
  }
  return painted;
}

/** Whether this planet's screens are painted. A world without 3D models always is. */
export const paintedPlanet = (planetId: string) => paintedPlanets.has(planetId) && (!hasModels(planetId) || (!failed && chosen()));

/** The painted art could not start or load: the 3D scene takes over for this session. */
export function markPaintedFailed() {
  failed = true;
}
