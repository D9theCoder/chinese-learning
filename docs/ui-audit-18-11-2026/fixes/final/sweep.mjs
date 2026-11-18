import { chromium } from "/home/kevin/coding/chinese-learning/node_modules/playwright/index.mjs";
import fs from "node:fs";

const S = "/home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/fixes/final";
const BASE = "http://127.0.0.1:3140";
const routes = [
  "/",
  "/lessons",
  "/lessons/1",
  "/express",
  "/express/chart",
  "/express/hsk-1/r01",
  "/express/hsk-1/r01/l1",
  "/express/hsk-1/r01/boss",
  "/express/words",
  "/express/grammar",
  "/vocabulary?q=你",
  "/writing",
  "/review",
  "/quiz",
  "/settings",
];
const sizes = { m: { width: 390, height: 844 }, d: { width: 1280, height: 800 } };
const out = [];

const probe = () => {
  const roles = {
    button: '[data-slot="button"]',
    choice: '[data-slot="choice-tile"], .choice-tile',
    card: '[data-slot="card"]',
    listcard: '[data-slot="list-card"], .list-card',
    input: "input:not([type=checkbox]):not([type=radio]), textarea, select",
    sheet: '[data-slot="sheet-content"], [data-slot="dialog-content"]',
    night: ".night-panel",
    badge: '[data-slot="badge"]',
    tab: '[role="tab"]',
    link: "a",
  };
  const rows = [];
  for (const [role, sel] of Object.entries(roles)) {
    document.querySelectorAll(sel).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      const c = getComputedStyle(el);
      rows.push({
        role,
        tag: el.tagName,
        cls: String(el.className).slice(0, 70),
        w: Math.round(r.width),
        h: Math.round(r.height),
        radius: c.borderTopLeftRadius,
        bt: c.borderTopWidth + " " + c.borderTopColor,
        bb: c.borderBottomWidth + " " + c.borderBottomColor,
        bg: c.backgroundColor,
        color: c.color,
        shadow: c.boxShadow === "none" ? "" : c.boxShadow.slice(0, 80),
        text: (el.textContent || "").trim().slice(0, 24),
      });
    });
  }
  const over = document.documentElement.scrollWidth - innerWidth;
  const small = [...document.querySelectorAll("a,button,[role=tab],input,select,summary")]
    .filter((el) => {
      const r = el.getBoundingClientRect();
      const c = getComputedStyle(el);
      return (
        r.width &&
        r.height &&
        c.visibility !== "hidden" &&
        c.display !== "none" &&
        (r.height < 44 || r.width < 44) &&
        !(el.tagName === "A" && el.closest("p,li,span,dd")?.textContent?.trim() !== el.textContent?.trim())
      );
    })
    .map((el) => ({
      tag: el.tagName,
      cls: String(el.className).slice(0, 50),
      name: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 35),
      w: Math.round(el.getBoundingClientRect().width),
      h: Math.round(el.getBoundingClientRect().height),
    }));
  return { rows, overflowX: over, small };
};

const browser = await chromium.launch();
for (const [sk, vp] of Object.entries(sizes)) {
  for (const theme of ["light", "dark"]) {
    const ctx = await browser.newContext({
      viewport: vp,
      deviceScaleFactor: 1,
      hasTouch: sk === "m",
      isMobile: sk === "m",
    });
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem("theme-preference", t);
        localStorage.setItem("express-arrival-seen:hsk-1", "1");
        localStorage.setItem("ge-chan-off", "1");
      } catch {}
    }, theme);
    const page = await ctx.newPage();
    for (const r of routes) {
      try {
        await page.goto(BASE + r, { waitUntil: "networkidle", timeout: 30000 });
        await page.waitForTimeout(700);
        const name = `${sk}-${theme}-` + (r === "/" ? "home" : r.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, ""));
        await page.screenshot({ path: `${S}/shots/${name}.png`, fullPage: false });
        const data = await page.evaluate(probe);
        out.push({
          sk,
          theme,
          route: r,
          theme_attr: await page.evaluate(() => document.documentElement.dataset.theme),
          ...data,
        });
      } catch (e) {
        out.push({ sk, theme, route: r, error: String(e).slice(0, 140) });
      }
    }
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${S}/sweep.json`, JSON.stringify(out, null, 2));
console.log("sweep done:", out.length, "entries,", out.filter((o) => o.error).length, "errors");
