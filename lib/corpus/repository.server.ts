import "server-only";
import { resolve } from "node:path";
import { createRepository } from "./repository";
import { computeCorpusRevision } from "./version.server";
import { memoize } from "./helpers";
import { lessonBookId } from "./ids";

const root = resolve(process.env.CHINESE_CORPUS_ROOT || process.cwd());
// Static, immutable source snapshot only; no user or request state is shared.
// Restart after a canonical corpus update to publish its new revision.
// Lessons pass path/schema/identity checks before caching, and failures are
// evicted so a repaired corpus can load without a restart.
// No learner data, query results, or request state is retained.
const revisions = new Map<string, Promise<string>>();
/** The corpus revision for one root, computed once per process. */
export function corpusRevision(rootPath: string) {
  return memoize(revisions, rootPath, () => computeCorpusRevision(rootPath));
}

const repositories = new Map<string, ReturnType<typeof createRepository>>();
/** One validated repository per root, revision, and book. */
export function repositoryFor(rootPath: string, revision: string, bookId: string) {
  return memoize(repositories, `${rootPath}\0${revision}\0${bookId}`, () =>
    createRepository(rootPath, revision, bookId),
  );
}

/** The default book's repository, shared with any source that mounts the same corpus. */
export function getRepository() {
  return corpusRevision(root).then((revision) =>
    repositoryFor(root, revision, lessonBookId),
  );
}
