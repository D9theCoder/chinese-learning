import Dexie, { type EntityTable } from "dexie";
import type { MessagePart, ModelInfo, Protocol } from "./types";

/**
 * Tutor data lives in its own IndexedDB database, apart from learner records:
 * backups and restores of study history never carry provider credentials,
 * and clearing the tutor never touches study progress. Credentials are stored
 * only in sealed form; this device cannot decrypt them.
 */
export type TutorProvider = {
  id: string;
  label: string;
  protocol: Protocol;
  baseUrl: string;
  credential: string;
  fingerprint: string;
  email?: string;
  models: ModelInfo[];
  enabled: string[];
  createdAt: string;
};

/** Models the tutor's picker offers: the learner's choice, or every listed model until they choose. */
export function shownModels(provider: TutorProvider): string[] {
  return provider.enabled.length ? provider.enabled : provider.models.map((model) => model.id);
}

export type ReasoningTrace = { raw: string; summary: string };

export type TutorMessage = {
  id: string;
  role: "user" | "assistant";
  parts: MessagePart[];
  reasoning?: ReasoningTrace;
  notices?: string[];
  error?: string;
  model?: string;
  providerId?: string;
  createdAt: string;
  durationMs?: number;
  reasoningMs?: number;
  /** Reasoning tokens the provider billed, which may exceed what it showed. */
  reasoningTokens?: number;
  stopped?: boolean;
};

export type TutorThread = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: TutorMessage[];
};

export class TutorDatabase extends Dexie {
  providers!: EntityTable<TutorProvider, "id">;
  threads!: EntityTable<TutorThread, "id">;

  constructor(name = "chinese-learning-tutor") {
    super(name);
    this.version(1).stores({
      providers: "&id,createdAt",
      threads: "&id,updatedAt",
    });
  }
}

export const tutorDb = new TutorDatabase();

export const maxThreads = 60;

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function threadTitle(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (!line) return "Image question";
  return line.length > 60 ? `${line.slice(0, 57)}…` : line;
}

export async function saveThread(thread: TutorThread, database: TutorDatabase = tutorDb) {
  await database.threads.put(thread);
  const count = await database.threads.count();
  if (count > maxThreads) {
    const oldest = await database.threads.orderBy("updatedAt").limit(count - maxThreads).primaryKeys();
    await database.threads.bulkDelete(oldest);
  }
}

/** Which reasoning to show: the model's raw chain of thought when the
 * provider exposes it, otherwise the provider's summary. */
export function visibleReasoning(trace?: ReasoningTrace): { kind: "raw" | "summary"; text: string } | null {
  if (!trace) return null;
  if (trace.raw.trim()) return { kind: "raw", text: trace.raw.trim() };
  if (trace.summary.trim()) return { kind: "summary", text: trace.summary.trim() };
  return null;
}
