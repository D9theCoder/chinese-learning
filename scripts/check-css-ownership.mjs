#!/usr/bin/env node
/**
 * Single-owner policy for shared UI primitives.
 *
 * Segmented controls, night panels, progress bars and list cards are styled
 * only in app/styles/ui.css. Feature CSS may place them (margin, grid area,
 * width) through its own classes but must not select them as the styled
 * subject, and feature components must use the shared components instead of
 * the raw class names or a hand-rolled progressbar.
 *
 * Usage: node scripts/check-css-ownership.mjs
 */
import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const OWNED = [".night-panel", ".hub-tile", "[data-segmented", '[data-slot="progress"]', '[data-slot="list-card"]'];
const OWNER_CSS = "app/styles/ui.css";
const TSX_BANS = [
  [/["'`\s]night-panel["'`\s]/, "use <NightPanel> from components/ui/night-panel"],
  [/["'`\s]list-card["'`\s]/, "use <ListCard> from components/ui/list-card"],
  [/["'`\s]hub-tile["'`\s]/, "use <HubTile> from components/ui/hub-tile"],
  [/role=["']progressbar["']/, "use <Progress> from components/ui/progress"],
];

async function walk(dir, exts, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (["node_modules", ".next", ".git"].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path, exts, out);
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(path);
  }
  return out;
}

const problems = [];
for (const file of await walk(join(ROOT, "app"), [".css"]).then(async (a) => a.concat(await walk(join(ROOT, "components"), [".css"])))) {
  const rel = relative(ROOT, file);
  if (rel === OWNER_CSS) continue;
  const css = (await readFile(file, "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");
  for (const match of css.matchAll(/([^{}@;]+)\{/g)) {
    for (const selector of match[1].split(",")) {
      // The last compound is the element being styled; ancestors are context.
      const subject = selector.trim().split(/[\s>+~]+/).pop() ?? "";
      const hit = OWNED.find((token) => subject.includes(token));
      if (hit) problems.push(`${rel}: "${selector.trim()}" restyles ${hit}; move it to ${OWNER_CSS}`);
    }
  }
}
for (const file of await walk(join(ROOT, "app"), [".tsx"]).then(async (a) => a.concat(await walk(join(ROOT, "components"), [".tsx"])))) {
  const rel = relative(ROOT, file);
  if (rel.startsWith("components/ui/")) continue;
  const source = await readFile(file, "utf8");
  for (const [pattern, advice] of TSX_BANS) if (pattern.test(source)) problems.push(`${rel}: ${advice}`);
}

if (problems.length) {
  console.error(`CSS ownership violations:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
console.log("CSS ownership: ok");
