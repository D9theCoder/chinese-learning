import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const receipt = JSON.parse(await readFile(new URL("components/ui/registry-sources.json", root), "utf8"));
const results = await Promise.all(receipt.components.map(async (component) => {
  const source = await readFile(new URL(component.path, root));
  const hash = createHash("sha256").update(source).digest("hex");
  return { path: component.path, matches: hash === component.installedSha256 };
}));
const changed = results.filter((result) => !result.matches);
if (changed.length) {
  console.error("Registry source drift:");
  for (const component of changed) console.error(`  ${component.path}`);
  console.error("Keep theme and study compositions separate, or review and record an intentional registry update.");
  process.exitCode = 1;
} else {
  console.log(`${results.length} official ${receipt.registryStyle} components match their recorded registry installation.`);
}
