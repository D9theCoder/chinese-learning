import "server-only";
import { readFile, realpath } from "node:fs/promises";
import { createHash } from "node:crypto";
import { resolve, relative, isAbsolute, dirname } from "node:path";
import { object, records, text } from "./content";

export async function computeCorpusRevision(rootPath: string) {
  const root = await realpath(rootPath);
  async function bytes(path: string) {
    if (isAbsolute(path)) throw new Error("Corpus paths must be relative");
    const resolved = await realpath(resolve(root, path));
    const rel = relative(root, resolved);
    if (rel.startsWith("..") || isAbsolute(rel))
      throw new Error("Corpus revision path is outside its root");
    return readFile(resolved);
  }
  const manifestBytes = await bytes("manifest.json");
  const manifest = object(JSON.parse(manifestBytes.toString()));
  const bookReference = records(manifest.books).find(
    (book) => book.id === "dc2-ec1",
  );
  const bookPath = text(bookReference?.path);
  if (!bookPath) throw new Error("The source book is not mounted");
  const bookBytes = await bytes(bookPath);
  const book = object(JSON.parse(bookBytes.toString()));
  const files = [
    "manifest.json",
    bookPath,
    ...Object.values(object(manifest.schemas)).filter(
      (value): value is string => typeof value === "string",
    ),
    ...Object.values(object(manifest.generated_indexes)).filter(
      (value): value is string => typeof value === "string",
    ),
    ...records(book.lessons)
      .concat(records(book.appendices))
      .map((reference) => `${dirname(bookPath)}/${reference.file}`),
  ].sort();
  const documents = await Promise.all(
    files.map(async (path) => ({ path, data: await bytes(path) })),
  );
  const hash = createHash("sha256");
  for (const document of documents)
    hash.update(document.path).update("\0").update(document.data).update("\0");
  return hash.digest("hex");
}
