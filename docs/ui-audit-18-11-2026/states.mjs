import { chromium } from "/home/kevin/coding/chinese-learning/node_modules/playwright/index.mjs";
import fs from "node:fs";
const S = process.argv[2], BASE = "http://127.0.0.1:3112";
const browser = await chromium.launch();
const log = [];
const cs = (el, props) => el.evaluate((e, props) => { const c = getComputedStyle(e); const r = e.getBoundingClientRect(); const o = { w: Math.round(r.width), h: Math.round(r.height) }; props.forEach((p) => (o[p] = c[p])); return o; }, props);
for (const theme of ["light", "dark"]) for (const [sk, vp] of [["m", { width: 390, height: 844 }], ["d", { width: 1280, height: 800 }]]) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: sk === "m", isMobile: sk === "m" });
  await ctx.addInitScript((t) => { try { localStorage.setItem("theme-preference", t); localStorage.setItem("express-arrival-seen", "1"); localStorage.setItem("ge-chan-off","1"); } catch {} }, theme);
  const page = await ctx.newPage();
  const shot = (n) => page.screenshot({ path: `${S}/shots/s-${sk}-${theme}-${n}.png` });
  const step = async (n, fn) => { try { await fn(); await page.waitForTimeout(500); await shot(n); } catch (e) { log.push(`${sk}-${theme} ${n}: ${String(e).slice(0, 100)}`); } };
  // vocabulary sheet
  await step("vocab-sheet", async () => { await page.goto(BASE + "/vocabulary?q=你", { waitUntil: "networkidle" }); await page.locator('main button:has-text("你")').first().click(); await page.waitForSelector('[data-slot="sheet-content"],[data-slot="dialog-content"]'); const s = page.locator('[data-slot="sheet-content"],[data-slot="dialog-content"]').first(); log.push([sk, theme, "sheet", JSON.stringify(await cs(s, ["backgroundColor", "boxShadow", "borderTopLeftRadius", "overflowY"]))].join(" ")); const ov = page.locator('[data-slot="sheet-overlay"],[data-slot="dialog-overlay"]').first(); if (await ov.count()) log.push([sk, theme, "overlay", JSON.stringify(await cs(ov, ["backgroundColor"]))].join(" ")); });
  // settings select + segmented
  await step("settings", async () => { await page.goto(BASE + "/settings", { waitUntil: "networkidle" }); const seg = page.locator("[data-segmented]").first(); await seg.scrollIntoViewIfNeeded(); log.push([sk, theme, "segmented", JSON.stringify(await cs(seg, ["backgroundColor"]))].join(" ")); const th = page.locator("[data-segmented] [data-state=active], [data-segmented] [aria-selected=true], [data-segmented] [aria-pressed=true]").first(); if (await th.count()) log.push([sk, theme, "seg-selected", JSON.stringify(await cs(th, ["backgroundColor", "color", "borderBottomColor"]))].join(" ")); });
  // quiz chips
  await step("quiz-chip", async () => { await page.goto(BASE + "/quiz", { waitUntil: "networkidle" }); const chip = page.locator('.quiz-chip[aria-pressed="true"]').first(); if (await chip.count()) log.push([sk, theme, "quiz-chip-selected", JSON.stringify(await cs(chip, ["backgroundColor", "color"]))].join(" ")); });
  // review deck sheet
  await step("review-deck", async () => { await page.goto(BASE + "/review", { waitUntil: "networkidle" }); await page.getByRole("button", { name: /Deck/ }).first().click(); await page.waitForSelector('[data-slot="sheet-content"],[data-slot="dialog-content"]'); });
  // lesson reader view popover
  await step("reader-view", async () => { await page.goto(BASE + "/lessons/1", { waitUntil: "networkidle" }); await page.getByRole("button", { name: /View/ }).first().click(); });
  // classic runner: find a Practise this link
  await step("runner", async () => { await page.goto(BASE + "/lessons/1?view=source", { waitUntil: "networkidle" }); const href = await page.locator('a[href*="/express/lessons/1?item="]').first().getAttribute("href"); await page.goto(BASE + href, { waitUntil: "networkidle" }); const tile = page.locator('[data-slot="choice-tile"], [data-choice], button[aria-pressed]').first(); if (await tile.count()) { log.push([sk, theme, "choice", JSON.stringify(await cs(tile, ["backgroundColor", "color", "borderBottomColor", "borderTopColor", "borderBottomWidth"]))].join(" ")); await tile.click(); await page.waitForTimeout(300); } });
  // writing picker
  await step("writing", async () => { await page.goto(BASE + "/writing", { waitUntil: "networkidle" }); });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${S}/states.log`, log.join("\n"));
console.log(log.join("\n"));
