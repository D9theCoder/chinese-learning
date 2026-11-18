// Usage: node shots.mjs <label> [baseUrl]   (run from the repo root; shots go to /tmp/ui-fix-s1/<label>/)
import { chromium } from "playwright";
import fs from "node:fs";
const label = process.argv[2] ?? "before";
const BASE = process.argv[3] ?? "http://127.0.0.1:3131";
const OUT = `/tmp/ui-fix-s1/${label}`;
fs.mkdirSync(OUT, { recursive: true });
const sizes = { m: { width: 390, height: 844 }, d: { width: 1280, height: 800 } };
const routes = ["/", "/lessons", "/lessons/1", "/express/hsk-1/r01", "/express/hsk-1/r01/l1", "/express/hsk-1/r01/boss", "/quiz", "/review", "/settings?section=study", "/settings"];
const freeze = () => document.getAnimations().forEach((a) => { try { a.pause(); a.currentTime = 400; } catch {} });
const probe = () => {
  const q = (s) => [...document.querySelectorAll(s)].slice(0, 3).map((el) => {
    const c = getComputedStyle(el), r = el.getBoundingClientRect();
    return { s, w: Math.round(r.width), h: Math.round(r.height), bg: c.backgroundColor, color: c.color, bb: c.borderBottomWidth + " " + c.borderBottomColor, bl: c.borderLeftWidth + " " + c.borderLeftColor, shadow: c.boxShadow.slice(0, 60), radius: c.borderTopLeftRadius };
  });
  return {
    docH: document.documentElement.scrollHeight, vh: innerHeight, over: document.documentElement.scrollWidth - innerWidth,
    items: [".quiz-chip", ".quiz-stage", ".quiz-paper", ".quiz-choice", ".quiz-choice-key", ".quiz-rate", "[data-segmented] > .slide-indicator", "[data-segmented]", "[data-segmented] > [role=tab]", ".night-panel", "[data-slot=button][data-variant=secondary]", "[data-slot=choice-tile]", ".lesson-map-link", ".settings-toast", ".world-paper", ".world-player [data-slot=button]"].flatMap(q),
  };
};
const browser = await chromium.launch();
const res = [];
for (const [sk, vp] of Object.entries(sizes)) for (const theme of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: sk === "m", isMobile: sk === "m" });
  await ctx.addInitScript((t) => { try { localStorage.setItem("theme-preference", t); localStorage.setItem("express-arrival-seen:hsk-1", "1"); localStorage.setItem("ge-chan-off", "1"); } catch {} }, theme);
  const page = await ctx.newPage();
  const snap = async (name) => {
    await page.waitForTimeout(500); await page.evaluate(freeze);
    await page.screenshot({ path: `${OUT}/${sk}-${theme}-${name}.png` });
    res.push({ sk, theme, name, ...(await page.evaluate(probe)) });
  };
  for (const r of routes) {
    try { await page.goto(BASE + r, { waitUntil: "networkidle", timeout: 30000 }); await snap(r === "/" ? "home" : r.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "")); } catch (e) { console.log("ERR", r, String(e).slice(0, 100)); }
  }
  try {
    await page.goto(BASE + "/quiz", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Start quiz$/ }).first().click({ timeout: 4000 });
    await page.waitForTimeout(900); await snap("quiz-play");
    const c = page.locator(".quiz-choice").first();
    if (await c.count()) { await c.click(); await page.waitForTimeout(700); await snap("quiz-feedback"); }
  } catch (e) { console.log("ERR quiz play", String(e).slice(0, 100)); }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/probe.json`, JSON.stringify(res, null, 1));
console.log("done", res.length);
