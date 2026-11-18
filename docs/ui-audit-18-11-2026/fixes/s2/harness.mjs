// Shared harness for the S2 layout fixes. Usage: import { open } from "./harness.mjs".
import { chromium } from "../../../../node_modules/playwright/index.mjs";
import { seedAll, waitForLearnerDatabase } from "./seed.mjs";

export const BASE = process.env.BASE ?? "http://127.0.0.1:3132";
export const OUT = process.env.OUT ?? "/tmp/ui-fix-s2";

/** Opens a seeded page. opts: { w, h, theme, zoom (px root font size), seed, quiet (suppress Ge-chan) }. */
export async function open(browser, { w = 390, h = 844, theme = "light", zoom = 0, seed = true, quiet = true, funFact = false } = {}) {
  const mobile = w < 760;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile });
  await ctx.addInitScript(({ t, quiet }) => {
    try {
      localStorage.setItem("theme-preference", t);
      localStorage.setItem("express-arrival-seen:hsk-1", "1");
      if (quiet) localStorage.setItem("ge-chan-off", "1");
    } catch {}
  }, { t: theme, quiet });
  const page = await ctx.newPage();
  if (zoom) await page.addInitScript((z) => {
    const s = document.createElement("style");
    s.textContent = `html{font-size:${z}px !important}`;
    document.addEventListener("DOMContentLoaded", () => document.head.appendChild(s));
  }, zoom);
  if (seed) {
    await page.goto(BASE + "/settings?section=reading", { waitUntil: "networkidle" });
    await waitForLearnerDatabase(page);
    const rev = (await (await page.request.get(BASE + "/api/corpus/items/dc2-ec1-l01-v001")).json()).corpus_revision || "dev";
    await seedAll(page, rev);
  }
  return { ctx, page };
}

export const freeze = (page) =>
  page.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch { a.pause(); } }));

export const rect = (page, sel) =>
  page.evaluate((s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom), r: Math.round(r.right) };
  }, sel);

export const launch = () => chromium.launch();
