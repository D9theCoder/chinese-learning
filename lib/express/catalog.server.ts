import "server-only";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { computeCorpusRevision } from "@/lib/corpus/version.server";
import { corpusRevision, repositoryFor } from "@/lib/corpus/repository.server";
import { memoize } from "@/lib/corpus/helpers";
import { stableJson } from "@/lib/corpus/stable-json";
import type { Language } from "@/lib/i18n";
import type { ExpressCatalog } from "./types";

export async function loadCatalog(
  root: string,
  appRoot: string,
  catalogPath: string,
  revision?: string,
) {
  const catalog: ExpressCatalog = JSON.parse(await readFile(catalogPath, "utf8"));
  const { express_revision: expectedRevision, ...inputs } = catalog;
  if (createHash("sha256").update(stableJson(inputs)).digest("hex") !== expectedRevision)
    throw new Error("Express catalog integrity check failed");
  if (catalog.version !== 1 || catalog.corpus_revision !== (revision ?? await computeCorpusRevision(root)))
    throw new Error("Express catalog does not match the source revision. Rebuild the catalog.");
  for (const [path, expected] of Object.entries(catalog.app_inputs)) {
    // Generated file paths are app inputs, not request-controlled paths.
    if (!/^(lib\/express\/curation\/[a-z]+\.json|lib\/learning\/translations(?:\/l\d+)?\.ts|scripts\/build_express_catalog\.py)$/.test(path))
      throw new Error("Invalid Express input path");
    const actual = createHash("sha256").update(await readFile(resolve(appRoot, path))).digest("hex");
    if (actual !== expected) throw new Error("Express curation or aids changed. Rebuild the catalog.");
  }
  return catalog;
}

async function openExpress() {
  const appRoot = process.cwd();
  const root = resolve(process.env.CHINESE_CORPUS_ROOT || appRoot);
  const revision = await corpusRevision(root);
  const catalog = await loadCatalog(root, appRoot,
    resolve(process.env.CHINESE_EXPRESS_CATALOG || "generated/express-catalog.json"), revision);
  function repository(bookId: string) {
    if (!catalog.books.some((book) => book.id === bookId)) throw new Error("Unknown source book");
    return repositoryFor(root, catalog.corpus_revision, bookId);
  }
  const curations = new Map<Language, Promise<Record<string, string>>>();
  function curation(language: Language) {
    return memoize(curations, language, () =>
      language === "en"
        ? Promise.resolve({})
        : loadCuration(appRoot, language),
    );
  }
  return { catalog, repository, curation };
}

/** Reviewed Express strings for one language; only an absent file falls back to English. */
export async function loadCuration(
  appRoot: string,
  language: Language,
): Promise<Record<string, string>> {
  try {
    return JSON.parse(
      await readFile(resolve(appRoot, "lib/express/curation", `${language}.json`), "utf8"),
    );
  } catch (error) {
    // A corrupt curation file must surface rather than silently serving English.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}
export type ExpressSource = Awaited<ReturnType<typeof openExpress>>;
// Immutable source snapshot only. Restart after intentional source/curation changes.
const sources = new Map<string, ReturnType<typeof openExpress>>();
export const getExpressSource = () =>
  memoize(sources, "express", () => openExpress());
