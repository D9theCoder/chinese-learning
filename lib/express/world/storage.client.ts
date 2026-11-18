"use client";

import { db as defaultDb, type LearningDatabase, type WorldAttempt, type WorldNodeRecord, type WorldSession } from "@/lib/storage/db.client";
import type { Paper } from "./papers";
import { markLevelDone, recordAttempt, type NodeAddress } from "./progress";
import type { Stars } from "./stars";
import { passesBoss, scorePaper, type ItemResponse, type ItemResult } from "./scoring";

/** Marks a level done with the run's stars. Replays bump the attempt count and keep the best stars. */
export async function saveLevelDone(node: NodeAddress & { stars?: Stars }, database: LearningDatabase = defaultDb, now = new Date().toISOString()) {
  await database.transaction("rw", database.worldNodes, async () => {
    await database.worldNodes.put(markLevelDone(await database.worldNodes.get(node.id), node, now, node.stars));
  });
}

export type FinishedPaper = {
  node: NodeAddress;
  paper: Paper;
  responses: Record<string, ItemResponse>;
  results: readonly ItemResult[];
};

/** Stores a finished assessment or boss paper, folds it into the node's best
 * score and clears the resumable session for that node. Returns the attempt. */
export async function saveFinishedPaper(finished: FinishedPaper, database: LearningDatabase = defaultDb, now = new Date().toISOString()): Promise<WorldAttempt> {
  const total = scorePaper(finished.results);
  const attempt: WorldAttempt = {
    id: crypto.randomUUID(),
    nodeId: finished.node.id, regionId: finished.node.regionId, planetId: finished.node.planetId,
    kind: finished.paper.kind, seed: finished.paper.seed, contentRevision: finished.paper.contentRevision,
    itemIds: finished.paper.itemIds, responses: finished.responses, results: [...finished.results],
    earnedUnits: total.earnedUnits, maxUnits: total.maxUnits, score: total.percent,
    ...(finished.paper.kind === "boss" ? { passed: passesBoss(total.percent) } : {}),
    finishedAt: now,
  };
  await database.transaction("rw", [database.worldAttempts, database.worldNodes, database.worldSessions], async () => {
    await database.worldAttempts.add(attempt);
    await database.worldNodes.put(recordAttempt(await database.worldNodes.get(attempt.nodeId), attempt));
    const session = await database.worldSessions.get("current");
    if (session?.nodeId === attempt.nodeId) await database.worldSessions.delete("current");
  });
  return attempt;
}

/** Saves the paper in progress so a reload resumes the same paper at the same item. */
export async function saveSession(session: Omit<WorldSession, "id" | "updatedAt">, database: LearningDatabase = defaultDb, now = new Date().toISOString()) {
  await database.worldSessions.put({ ...session, id: "current", updatedAt: now });
}
export const loadSession = (database: LearningDatabase = defaultDb) => database.worldSessions.get("current");
export const clearSession = (database: LearningDatabase = defaultDb) => database.worldSessions.delete("current");

/** All stored node rows, optionally for one planet. */
export function loadNodes(planetId?: string, database: LearningDatabase = defaultDb): Promise<WorldNodeRecord[]> {
  return planetId ? database.worldNodes.where("planetId").equals(planetId).toArray() : database.worldNodes.toArray();
}

/** Finished attempts of a node, newest first, for the answer key and history. */
export async function loadAttempts(nodeId: string, database: LearningDatabase = defaultDb): Promise<WorldAttempt[]> {
  return (await database.worldAttempts.where("nodeId").equals(nodeId).sortBy("finishedAt")).reverse();
}
