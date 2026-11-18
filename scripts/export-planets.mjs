#!/usr/bin/env node
// Exports each planet's resting picture to a small WebP in public/planets/ (spec §9,
// alternative A: the SVG in components/express/world/art/planets stays the source;
// the star chart and thumbnails show the WebP and only the focused planet is live).
// The drawing is rendered in headless Chromium (feTurbulence needs a real renderer),
// then encoded to WebP with alpha by the same page's canvas.
// Usage: npm run planets:export (add --check to fail when a WebP is missing or its
// source changed; the check needs no browser).
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { PLANET_SOURCES } from "./planet-sources.mjs";

const root = resolve(import.meta.dirname, "..");
const dir = resolve(root, "public/planets");
const manifestPath = resolve(dir, "planets.json");
const check = process.argv.includes("--check");
const SIZE = 360;

const hashOf = (svg) => createHash("sha256").update(svg).digest("hex").slice(0, 16);
const manifest = {};
const documents = {};
for (const source of PLANET_SOURCES) {
  const parts = await import(source.module);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${parts[source.viewBox]}" width="${SIZE}" height="${SIZE}">${parts[source.inner]("p")}</svg>`;
  documents[source.id] = svg;
  manifest[source.id] = { file: `${source.id}.webp`, source: hashOf(svg), size: SIZE };
}

let current = {};
try { current = JSON.parse(readFileSync(manifestPath, "utf8")); } catch {}
const stale = Object.keys(manifest).filter((id) => JSON.stringify(current[id]) !== JSON.stringify(manifest[id]));
if (check) {
  for (const id of stale) console.error(`stale: public/planets/${id}.webp (run npm run planets:export)`);
  process.exit(stale.length ? 1 : 0);
}

const { chromium } = await import("@playwright/test");
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
for (const id of Object.keys(manifest)) {
  if (!stale.includes(id)) continue;
  await page.setContent(`<!doctype html><body style="margin:0;background:transparent">${documents[id]}</body>`);
  const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: SIZE, height: SIZE } });
  const webp = await page.evaluate(async (b64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${b64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext("2d").drawImage(image, 0, 0);
    return canvas.toDataURL("image/webp", 0.9).split(",")[1];
  }, png.toString("base64"));
  const bytes = Buffer.from(webp, "base64");
  writeFileSync(resolve(dir, `${id}.webp`), bytes);
  console.log(`wrote public/planets/${id}.webp (${bytes.length} bytes)`);
}
await browser.close();
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
