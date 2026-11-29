import type { DioramaSpec } from "../planet-anchors";

/**
 * Which art a region trail wears (owner, 2026-11-29: painted 2.5D is on trial
 * beside the 3D). `?art=painted` or `?art=3d` picks one and this device keeps
 * the choice. Free of PixiJS, so the stage can ask without loading it.
 */
const KEY = "express-art";
const paintedPlanets = new Set(["hsk-1"]);
let seen: string | null = null;
let painted = false;
let failed = false;

function chosen() {
  const search = window.location.search;
  if (search === seen) return painted;
  seen = search;
  const asked = new URLSearchParams(search).get("art");
  try {
    if (asked === "painted" || asked === "3d") window.localStorage.setItem(KEY, asked);
    painted = (asked ?? window.localStorage.getItem(KEY)) === "painted";
  } catch {
    painted = asked === "painted";
  }
  return painted;
}

/** Whether the painted layer draws this trail. A planet's landing map stays 3D. */
export const paintedFor = (spec: DioramaSpec) => !failed && !spec.map && paintedPlanets.has(spec.planetId) && chosen();

/** The painted scene could not start: the 3D one takes over for this session. */
export function markPaintedFailed() {
  failed = true;
}
