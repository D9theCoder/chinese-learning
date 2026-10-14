import "server-only";
import { cache } from "react";
import { resolve } from "node:path";
import { createRepository } from "./repository";
import { computeCorpusRevision } from "./version.server";

const root = resolve(process.env.CHINESE_CORPUS_ROOT || process.cwd());
// Static, immutable source snapshot only; no user or request state is shared.
// Restart after a canonical corpus update to publish its new revision.
const sourceRevision = computeCorpusRevision(root);

// Request-scoped deduplication; user data never lives in module state.
export const getRepository = cache(async () =>
  createRepository(root, await sourceRevision),
);
