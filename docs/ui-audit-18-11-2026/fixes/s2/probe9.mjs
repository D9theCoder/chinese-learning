import { open, launch, freeze, BASE, OUT } from "./harness.mjs";
const b = await launch();
const inject = () => { const m = document.querySelector("main"); const d = document.createElement("div"); d.setAttribute("data-slot", "result-band"); d.setAttribute("data-outcome", "incorrect"); d.innerHTML = '<div class="result-band-inner"><div class="result-band-body"><div class="result-band-copy"><p class="result-band-heading">Not quite</p><p class="result-band-message">The answer is 你好. A long explanation goes here so the band grows a little taller than a single line of text.</p></div></div><div class="result-band-actions"><button data-slot="button">Try again</button><button data-slot="button">Continue</button></div></div>'; m.appendChild(d); };
for (const [path, label] of [["/express/lessons/3?item=dc2-ec1-l03-ex01", "classic"], ["/express/hsk-1/r01/l1", "world"]]) {
  for (const [w, h] of [[390, 844], [1280, 800], [1440, 900]]) {
    const { ctx, page } = await open(b, { w, h, seed: false });
    await page.goto(BASE + path, { waitUntil: "networkidle" }); await page.waitForTimeout(800);
    await page.evaluate(inject); await page.waitForTimeout(300);
    const m = await page.evaluate(() => { const rb = document.querySelector('[data-slot="result-band"]'); const r = rb.getBoundingClientRect(); const main = document.querySelector("main"); window.scrollTo(0, 99999); const items = [...main.querySelectorAll("button, a")].filter((e) => !rb.contains(e) && e.getBoundingClientRect().width); const lowest = Math.max(...items.map((e) => e.getBoundingClientRect().bottom)); return { band: { x: Math.round(r.x), top: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, railLeft: Math.round(document.querySelector(".desktop-nav")?.getBoundingClientRect().right ?? 0), mainPad: getComputedStyle(main).paddingBottom, lowestControlBottom: Math.round(lowest) }; });
    console.log(label, w, JSON.stringify(m));
    if (label === "classic" && w === 1440) await page.screenshot({ path: `${OUT}/final-band-1440.png` });
    await ctx.close();
  }
}
await b.close();
