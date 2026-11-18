import { open, launch, BASE } from "./harness.mjs";
const b = await launch(); const { page } = await open(b, { w: 390, h: 844, seed: false });
await page.goto(BASE + "/vocabulary?q=你", { waitUntil: "networkidle" }); await page.waitForTimeout(600);
console.log(await page.evaluate(() => [...document.querySelectorAll(".search-result-tabs [role=tab]")].map((e) => Math.round(e.getBoundingClientRect().height))));
await b.close();
