import type { ExpressCast } from "./cast.generated";
import type { RegionContent } from "./items";
import type { ExpressPlanets } from "./planets.generated";

/** One entry of `planets.json` (validated by `schemas/express-planets.schema.json`). */
export type PlanetConfig = ExpressPlanets["planets"][number];
export type PlanetId = string;
export type CastMember = ExpressCast["cast"][number];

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

/** A book word joined into a region: what the level player shows and plays. */
export type RegionWord = {
  id: string;
  hanzi: string | null;
  pinyin: string | null;
  meaning: string | null;
  sourceHref: string | null;
  /** Words are read aloud by the device voice from their Hanzi. */
  audio: "device-voice";
};

export type RegionResponse = {
  planet: Pick<Planet, "id" | "hskLevel" | "title" | "status" | "artId">;
  region: RegionRef & { title: string | null; hook: string | null };
  /** `coming-soon` while the region has no authored content. */
  status: "authored" | "coming-soon";
  nodes: WorldNode[];
  content: RegionContent | null;
  /** Hash of the scored pool (see papers.ts); changes whenever authored items change, which `express_revision` does not track. */
  contentRevision: string | null;
  cast: CastMember[];
  words: Record<string, RegionWord>;
};
