import { readFile, writeFile, mkdir, cp, access } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { createHash } from "node:crypto";

const require = createRequire(import.meta.url);
const dataset = dirname(require.resolve("hanzi-writer-data/package.json"));
const corpus = resolve(process.env.CHINESE_CORPUS_ROOT || ".");
const manifest = JSON.parse(
  await readFile(resolve(corpus, "manifest.json"), "utf8"),
);
const characters = new Set();
const lessonFiles = [];
for (const { path } of manifest.books) {
  const bookPath = resolve(corpus, path);
  const book = JSON.parse(await readFile(bookPath, "utf8"));
  for (const { file } of book.lessons)
    lessonFiles.push(resolve(dirname(bookPath), file));
}
for (const file of lessonFiles) {
  const lesson = JSON.parse(await readFile(file, "utf8"));
  for (const section of lesson.sections) {
    const words =
      section.type === "vocabulary"
        ? (section.content.entries || []).map((entry) => entry.hanzi || "")
        : section.type === "character_writing"
          ? (section.content.practice_characters || []).map(
              (entry) => entry.character || "",
            )
          : [];
    for (const word of words)
      for (const character of word)
        if (/^\p{Script=Han}$/u.test(character)) characters.add(character);
  }
}
await mkdir("public/hanzi-data", { recursive: true });
const supported = [],
  unsupported = [],
  hash = createHash("sha256");
for (const character of [...characters].sort()) {
  const path = resolve(dataset, `${character}.json`);
  try {
    await access(path);
  } catch {
    unsupported.push(character);
    continue;
  }
  const data = await readFile(path);
  hash.update(character).update(data);
  await writeFile(`public/hanzi-data/${character}.json`, data);
  supported.push(character);
}
await cp(resolve(dataset, "ARPHICPL.TXT"), "public/hanzi-data/ARPHICPL.TXT");
const inventory = {
  revision: hash.digest("hex"),
  packageVersion: JSON.parse(
    await readFile(resolve(dataset, "package.json"), "utf8"),
  ).version,
  supported,
  unsupported,
  attribution: "Hanzi Writer Data / Make Me a Hanzi / Arphic Technology",
  license: "/hanzi-data/ARPHICPL.TXT",
};
await writeFile(
  "public/hanzi-data/inventory.json",
  JSON.stringify(inventory, null, 2),
);
await writeFile(
  "public/hanzi-data/ATTRIBUTION.md",
  "# Stroke geometry\n\nHanzi Writer Data, derived from Make Me a Hanzi and Arphic fonts.\nData is redistributed under the Arphic Public License; see ARPHICPL.TXT.\nHanzi Writer code is separately MIT licensed. These assets are not textbook diagrams.\n",
);
console.log(
  `${supported.length} selected characters prepared; ${unsupported.length} unsupported. Revision ${inventory.revision}`,
);
