"use client";

import {
  db as defaultDb,
  type LearningDatabase,
  type WorldAttempt,
  type WorldNodeRecord,
  type WorldSession,
} from "@/lib/storage/db.client";
import type { RegionContent } from "./items";
import {
  createPaperSession,
  gradePaperSession,
  toWorldSessionRecord,
  type GradedPaper,
  type PaperSession,
} from "./session";
import {
  clearSession,
  loadAttempts,
  loadSession,
  saveFinishedPaper,
  saveLevelDone,
  saveSession,
} from "./storage.client";
import type { NodeAddress } from "./progress";
import type { Stars } from "./stars";
import type { RegionWord } from "./types";

const LEVEL_DRAFT_PREFIX = "ez-world-level-draft:";

type LevelDraft = {
  stepIndex: number;
  /** Wrong practice answers so far, so a resumed run still earns the stars it deserves. */
  misses?: number;
  contentRevision: string;
  updatedAt: string;
};

export function loadLevelDraft(nodeId: string, expectedRevision: string): number | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(`${LEVEL_DRAFT_PREFIX}${nodeId}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<LevelDraft>;
    if (parsed.contentRevision !== expectedRevision) {
      window.localStorage.removeItem(`${LEVEL_DRAFT_PREFIX}${nodeId}`);
      return undefined;
    }
    if (typeof parsed.stepIndex !== "number" || !Number.isInteger(parsed.stepIndex) || parsed.stepIndex < 0) {
      return undefined;
    }
    return parsed.stepIndex;
  } catch {
    return undefined;
  }
}

/** Misses recorded in the saved draft; 0 when there is none or it is for other content. */
export function loadLevelDraftMisses(nodeId: string, expectedRevision: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(`${LEVEL_DRAFT_PREFIX}${nodeId}`);
    const parsed = raw ? (JSON.parse(raw) as Partial<LevelDraft>) : null;
    if (!parsed || parsed.contentRevision !== expectedRevision) return 0;
    return typeof parsed.misses === "number" && Number.isInteger(parsed.misses) && parsed.misses > 0 ? Math.min(parsed.misses, 99) : 0;
  } catch {
    return 0;
  }
}
export function saveLevelDraft(nodeId: string, stepIndex: number, contentRevision: string, misses = 0): void {
  if (typeof window === "undefined") return;
  try {
    const draft: LevelDraft = {
      stepIndex,
      misses,
      contentRevision,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(`${LEVEL_DRAFT_PREFIX}${nodeId}`, JSON.stringify(draft));
  } catch {
    // Storage quota or privacy mode must never block level play.
  }
}

export function clearLevelDraft(nodeId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${LEVEL_DRAFT_PREFIX}${nodeId}`);
  } catch {
    // Ignore unavailable storage.
  }
}

export async function recordWorldDestination(
  params: { href: string; label: string; position: number },
  database: LearningDatabase = defaultDb,
  now = new Date().toISOString(),
): Promise<void> {
  try {
    await database.studyDestinations.put({
      id: "express",
      href: params.href,
      label: params.label,
      position: params.position,
      updatedAt: now,
    });
  } catch {
    // Destination tracking is non-critical.
  }
}

export async function loadNodeAndSession(
  nodeId: string,
  database: LearningDatabase = defaultDb,
): Promise<{ node: WorldNodeRecord | undefined; session: WorldSession | undefined }> {
  const [node, session] = await Promise.all([
    database.worldNodes.get(nodeId).catch(() => undefined),
    loadSession(database).catch(() => undefined),
  ]);
  return { node, session };
}

export async function loadOrStartPaperSession(params: {
  region: RegionContent;
  planetId: string;
  kind: "assessment" | "boss";
  afterLevel?: number;
  seed?: string;
  database?: LearningDatabase;
  now?: string;
}): Promise<PaperSession> {
  const database = params.database ?? defaultDb;
  const seed = params.seed ?? (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);

  const nodeId =
    params.kind === "boss"
      ? `${params.region.id}-boss`
      : `${params.region.id}-a${Math.ceil((params.afterLevel ?? 3) / 3)}`;

  const { node, session: savedSession } = await loadNodeAndSession(nodeId, database);
  const paperSession = createPaperSession({
    region: params.region,
    planetId: params.planetId,
    kind: params.kind,
    afterLevel: params.afterLevel,
    seed,
    existingNode: node,
    savedSession,
    now: params.now,
  });

  if (!paperSession.resumed) {
    await saveSession(toWorldSessionRecord(paperSession), database, params.now).catch(() => {});
  }
  return paperSession;
}

export async function persistPaperProgress(
  session: PaperSession,
  database: LearningDatabase = defaultDb,
  now = new Date().toISOString(),
): Promise<void> {
  await saveSession(toWorldSessionRecord(session), database, now);
}

export async function submitPaperAttempt(
  session: PaperSession,
  words: Readonly<Record<string, RegionWord>>,
  database: LearningDatabase = defaultDb,
  now = new Date().toISOString(),
): Promise<{ graded: GradedPaper; attempt: WorldAttempt }> {
  const graded = gradePaperSession(session, words);
  const attempt = await saveFinishedPaper(
    {
      node: { id: session.nodeId, planetId: session.planetId, regionId: session.regionId },
      paper: session.paper,
      responses: graded.responses,
      results: graded.results,
    },
    database,
    now,
  );
  return { graded, attempt };
}

export async function completeLevelAttempt(
  node: NodeAddress & { stars?: Stars },
  database: LearningDatabase = defaultDb,
  now = new Date().toISOString(),
): Promise<void> {
  await saveLevelDone(node, database, now);
  clearLevelDraft(node.id);
}

export { clearSession, loadAttempts };
