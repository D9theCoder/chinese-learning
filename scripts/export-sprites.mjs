#!/usr/bin/env node
// Writes the static Ge-chan sprite SVGs from the component's single source.
// Usage: npm run sprites:export (add --check to fail when a file is stale).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { geChanSvgDocument } from "../components/express/world/art/ge-chan/parts.ts";

const root = resolve(import.meta.dirname, "..");
const dir = resolve(root, "public/sprites/ge-chan");
const check = process.argv.includes("--check");
const poseCss = readFileSync(resolve(root, "components/express/world/art/ge-chan/ge-chan-pose.css"), "utf8");
const files = {};
for (const mood of ["neutral", "cheer", "worried"]) {
  files[`ge-chan-${mood}.svg`] = geChanSvgDocument("paper", mood, poseCss);
  files[`ge-chan-${mood}-night.svg`] = geChanSvgDocument("night", mood, poseCss);
}
mkdirSync(dir, { recursive: true });
let stale = 0;
for (const [name, content] of Object.entries(files)) {
  const path = resolve(dir, name);
  let current = null;
  try { current = readFileSync(path, "utf8"); } catch {}
  if (current === content) continue;
  if (check) { console.error(`stale: public/sprites/ge-chan/${name}`); stale++; continue; }
  writeFileSync(path, content);
  console.log(`wrote public/sprites/ge-chan/${name}`);
}
if (stale) process.exit(1);
