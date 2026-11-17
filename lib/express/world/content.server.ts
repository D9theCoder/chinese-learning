import "server-only";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { memoize } from "@/lib/corpus/helpers";
import type { ExpressCast } from "./cast.generated";
import type { RegionContent } from "./items";
import { regionKey } from "./planets";

export type CastMember = ExpressCast["cast"][number];

/** Immutable snapshot of authored files, like the corpus: restart after editing content. */
const files = new Map<string, Promise<unknown>>();

async function readJson(appRoot: string, relative: string): Promise<unknown | null> {
  return memoize(files, relative, async () => {
    try {
      return JSON.parse(await readFile(resolve(appRoot, relative), "utf8"));
    } catch (error) {
      // An unwritten region is not an error; a corrupt file must surface.
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  });
}

/** The authored content of a region, or null while it is not written yet.
 * `scripts/validate-express-content.mjs` validates the files in full at build
 * time; this reads them and checks only that the file is the one asked for. */
export async function readRegionContent(planetId: string, order: number, appRoot = process.cwd()): Promise<RegionContent | null> {
  if (!/^hsk-[1-9]\d?$/u.test(planetId) || !Number.isInteger(order) || order < 1) return null;
  const data = await readJson(appRoot, `content/express/${planetId}/${regionKey(order)}.json`) as RegionContent | null;
  if (!data) return null;
  if (data.schemaVersion !== 1 || data.origin !== "authored" || data.planetId !== planetId || data.id !== `${planetId}-${regionKey(order)}`)
    throw new Error("Authored region content does not match its address");
  return data;
}

/** The app cast, in file order. */
export async function readCast(appRoot = process.cwd()): Promise<CastMember[]> {
  const data = await readJson(appRoot, "content/express/cast.json") as ExpressCast | null;
  return data?.cast ?? [];
}

/** Every vocabulary id a region quotes from the book. */
export function wordIdsOf(content: RegionContent): string[] {
  const ids = new Set<string>();
  for (const level of content.levels) for (const step of level.steps) if (step.kind === "word") ids.add(step.wordId);
  for (const item of content.pool) {
    if ("wordId" in item) ids.add(item.wordId);
    if (item.type === "match-pairs") for (const id of item.wordIds) ids.add(id);
  }
  return [...ids];
}
