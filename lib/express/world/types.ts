import type { ExpressPlanets } from "./planets.generated";

/** One entry of `planets.json` (validated by `schemas/express-planets.schema.json`). */
export type PlanetConfig = ExpressPlanets["planets"][number];
export type PlanetId = string;

/** A book as the Express catalog lists it: only what region derivation needs. */
export type BookShape = {
  id: string;
  chapters: readonly { lessonNumber: number; lessonId: string }[];
};

/** A region as derived from a mounted book lesson, before any authored content. */
export type RegionRef = {
  /** `hsk-1-r01`: planet id, then the region's order within the planet. */
  id: string;
  planetId: PlanetId;
  bookId: string;
  /** Canonical lesson id, for example `dc2-ec1-l01`. */
  lessonId: string;
  lessonNumber: number;
  /** 1-based position on the planet. */
  order: number;
};

export type Planet = {
  id: PlanetId;
  hskLevel: number;
  title: string;
  status: PlanetConfig["status"];
  bookIds: string[];
  artId: string;
  /** Empty for a locked planet. */
  regions: RegionRef[];
};

/** A stop on a region's path. Derived from the number of authored levels. */
export type WorldNode =
  | { kind: "level"; id: string; index: number }
  | { kind: "assessment"; id: string; afterLevel: number; index: number }
  | { kind: "boss"; id: string };

export type Region = RegionRef & {
  /** Authored region name; null while the region has no authored content. */
  title: string | null;
  nodes: WorldNode[];
};
