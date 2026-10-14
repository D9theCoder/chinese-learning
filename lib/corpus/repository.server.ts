import "server-only";
import { cache } from "react";
import { resolve } from "node:path";
import { createRepository } from "./repository";
import { computeCorpusRevision } from "./version.server";

const root = resolve(process.env.CHINESE_CORPUS_ROOT || process.cwd());
// Static, immutable source snapshot only; no user or request state is shared.
// Restart after a canonical corpus update to publish its new revision.
const sourceRevision = computeCorpusRevision(root);

// Reuse schema compilation and source metadata for this process's revision.
// Lesson files still pass path, schema, and identity checks on each read.
// No learner data or request state is retained in this source-only repository.
let sourceRepository: ReturnType<typeof createRepository> | undefined;
export const getRepository = cache(() =>
  (sourceRepository ??= sourceRevision.then((revision) =>
    createRepository(root, revision),
  )),
);
