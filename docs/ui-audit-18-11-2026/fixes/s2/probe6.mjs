import { open, launch, freeze, BASE, OUT } from "./harness.mjs";
const b = await launch();
const { ctx, page } = await open(b, { w: 390, h: 844, seed: false });
await page.goto(BASE + "/express/words", { waitUntil: "networkidle" }); await page.waitForTimeout(500);
await page.getByRole("button", { name: "Filters" }).click(); await page.waitForTimeout(400);
await page.locator("#word-go-to").click(); await page.waitForTimeout(600); await freeze(page);
console.log(await page.evaluate(() => { const c = document.querySelector('[data-slot="select-content"]'); const r = c.getBoundingClientRect(); const cs = getComputedStyle(c); const w = c.closest("[data-radix-popper-content-wrapper]"); return { top: Math.round(r.top), bottom: Math.round(r.bottom), navTop: Math.round(document.querySelector(".bottom-nav").getBoundingClientRect().top), z: cs.zIndex, wrapperZ: w && getComputedStyle(w).zIndex, maxH: cs.maxHeight, avail: cs.getPropertyValue("--radix-select-content-available-height") }; }));
await page.screenshot({ path: `${OUT}/final-select-open-m.png` });
await b.close();
