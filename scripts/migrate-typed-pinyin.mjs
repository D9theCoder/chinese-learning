// Migrates Express region pool items from `typed-pinyin` to `pinyin-choice`.
// Boss sessions convert `pinyin-choice` back to typed recall at runtime.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const contentRoot = resolve("content/express");
let filesUpdated = 0;
let itemsMigrated = 0;

for (const entry of await readdir(contentRoot, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const dir = join(contentRoot, entry.name);
  for (const file of (await readdir(dir)).sort()) {
    if (!file.endsWith(".json")) continue;
    const filePath = join(dir, file);
    const original = await readFile(filePath, "utf8");
    const data = JSON.parse(original);
    let changed = 0;
    for (const item of data.pool ?? []) {
      if (item.type === "typed-pinyin") {
        item.type = "pinyin-choice";
        changed += 1;
      }
    }
    if (changed > 0) {
      // Preserve existing line formatting by replacing only `"type": "typed-pinyin"` inside pool items.
      const updated = original.replaceAll('"type": "typed-pinyin"', '"type": "pinyin-choice"');
      // Verify the text replacement matches the JSON mutation exactly.
      if (JSON.stringify(JSON.parse(updated)) !== JSON.stringify(data)) {
        throw new Error(`Unexpected diff in ${filePath}`);
      }
      await writeFile(filePath, updated, "utf8");
      filesUpdated += 1;
      itemsMigrated += changed;
    }
  }
}

console.log(`Migrated ${itemsMigrated} typed-pinyin item(s) to pinyin-choice across ${filesUpdated} file(s).`);
