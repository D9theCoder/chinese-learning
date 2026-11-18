import fs from "node:fs";
import { open, launch, freeze, BASE, OUT } from "./harness.mjs";
const TAG = process.env.TAG ?? "final";
const b = await launch(); const out = {};
async function band(page, label) {
  // answer: click the first tile/choice, then Check if present
  for (let i = 0; i < 6; i++) {
    if (await page.locator('[data-slot="result-band"]').count()) break;
    const tiles = page.locator('[data-slot="choice-tile"]:not([disabled])');
    const n = await tiles.count();
    for (let k = 0; k < Math.min(n, 3); k++) { await tiles.nth(k).click().catch(() => {}); await page.waitForTimeout(120); }
    const check = page.getByRole("button", { name: /Check/ }).first();
    if (await check.count()) await check.click().catch(() => {});
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(500); await freeze(page);
  const m = await page.evaluate(() => {
    const rb = document.querySelector('[data-slot="result-band"]'); if (!rb) return { band: null };
    const r = rb.getBoundingClientRect(); window.scrollTo(0, 99999);
    const btns = [...document.querySelectorAll("main button, main a")].filter((e) => !rb.contains(e) && e.getBoundingClientRect().width).map((e) => ({ t: (e.textContent || "").trim().slice(0, 14), b: Math.round(e.getBoundingClientRect().bottom) }));
    return { band: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, lowestBelowBand: btns.filter((e) => e.b > r.top).slice(0, 4), vw: innerWidth };
  });
  out[label] = m; console.log(label, JSON.stringify(m));
  await page.screenshot({ path: `${OUT}/${TAG}-band-${label}.png` });
}
for (const [label, w, h] of [["m390", 390, 844], ["d1280", 1280, 800], ["d1440", 1440, 900]]) {
  const { ctx, page } = await open(b, { w, h, seed: false });
  await page.goto(BASE + "/express/lessons/3?item=dc2-ec1-l03-ex01", { waitUntil: "networkidle" }); await page.waitForTimeout(900);
  await band(page, "classic-" + label);
  await ctx.close();
}
// world level player
{
  const { ctx, page } = await open(b, { w: 390, h: 844, seed: false });
  await page.goto(BASE + "/express/hsk-1/r01/l1", { waitUntil: "networkidle" }); await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${TAG}-world-level-m.png` });
  out.worldMainPad = await page.evaluate(() => getComputedStyle(document.querySelector("main")).paddingBottom);
  console.log("world main padding-bottom", out.worldMainPad);
  await ctx.close();
}
fs.writeFileSync(`${OUT}/${TAG}-probe8.json`, JSON.stringify(out, null, 1));
await b.close();
