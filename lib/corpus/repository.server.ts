import "server-only";
import { cache } from "react";
import { resolve } from "node:path";
import { createRepository } from "./repository";
import { computeCorpusRevision } from "./version.server";

const root = resolve(process.env.CHINESE_CORPUS_ROOT || process.cwd());
// Static, immutable source snapshot only; no user or request state is shared.
// Restart after a canonical corpus update to publish its new revision.
// Reuse validated lessons, parsed indexes, and prepared search data for this
// process's revision. Lessons pass path/schema/identity checks before caching.
// No learner data, query results, or request state is retained.
let sourceRepository: ReturnType<typeof createRepository> | undefined;
export const getRepository = cache(() =>
  (sourceRepository ??= computeCorpusRevision(root)
    .then((revision) => createRepository(root, revision))
    .catch((error: unknown) => {
      sourceRepository = undefined;
      throw error;
    })),
);
