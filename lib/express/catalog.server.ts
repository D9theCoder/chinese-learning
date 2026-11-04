import "server-only";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { cache } from "react";
import { createRepository } from "@/lib/corpus/repository";
import { computeCorpusRevision } from "@/lib/corpus/version.server";
import type { Language } from "@/lib/i18n";
import type { ExpressCatalog } from "./types";

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") return `{${Object.entries(value)
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, child]) => `${JSON.stringify(key)}:${canonicalJson(child)}`).join(",")}}`;
  return JSON.stringify(value);
}

export async function loadCatalog(root: string, appRoot: string, catalogPath: string) {
  const catalog: ExpressCatalog = JSON.parse(await readFile(catalogPath, "utf8"));
  const { express_revision: expectedRevision, ...inputs } = catalog;
  if (createHash("sha256").update(canonicalJson(inputs)).digest("hex") !== expectedRevision)
    throw new Error("Express catalog integrity check failed");
  if (catalog.version !== 1 || catalog.corpus_revision !== await computeCorpusRevision(root))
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
  const catalog = await loadCatalog(root, appRoot,
    resolve(process.env.CHINESE_EXPRESS_CATALOG || "generated/express-catalog.json"));
  const repositories = new Map<string, ReturnType<typeof createRepository>>();
  function repository(bookId: string) {
    if (!catalog.books.some((book) => book.id === bookId)) throw new Error("Unknown source book");
    let pending = repositories.get(bookId);
    if (!pending) {
      pending = createRepository(root, catalog.corpus_revision, bookId).catch((error: unknown) => {
        repositories.delete(bookId);
        throw error;
      });
      repositories.set(bookId, pending);
    }
    return pending;
  }
  async function curation(language: Language): Promise<Record<string, string>> {
    if (language === "en") return {};
    try {
      return JSON.parse(await readFile(resolve(appRoot, "lib/express/curation", `${language}.json`), "utf8"));
    } catch {
      return {};
    }
  }
  const curations = new Map<Language, Promise<Record<string, string>>>();
  return { catalog, repository, curation: (language: Language) => {
    let pending = curations.get(language);
    if (!pending) curations.set(language, pending = curation(language));
    return pending;
  } };
}
export type ExpressSource = Awaited<ReturnType<typeof openExpress>>;
// Immutable source snapshot only. Restart after intentional source/curation changes.
let pending: ReturnType<typeof openExpress> | undefined;
export const getExpressSource = cache(() => pending ??= openExpress().catch((error: unknown) => {
  pending = undefined;
  throw error;
}));
