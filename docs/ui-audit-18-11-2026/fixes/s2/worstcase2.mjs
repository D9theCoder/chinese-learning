import { open, launch, BASE } from "./harness.mjs";
const b = await launch(); const res = [];
for (const [w, h] of [[390, 667], [390, 844], [1280, 800]]) {
  const { ctx, page } = await open(b, { w, h, seed: false });
  await page.goto(BASE + "/express/words", { waitUntil: "networkidle" }); await page.waitForTimeout(600);
  const n = Math.min(14, await page.getByRole("button", { name: /^Details for/ }).count());
  for (let i = 0; i < n; i++) {
    await page.getByRole("button", { name: /^Details for/ }).nth(i).scrollIntoViewIfNeeded();
    await page.getByRole("button", { name: /^Details for/ }).nth(i).click();
    await page.waitForSelector('[data-slot="sheet-content"]'); await page.waitForTimeout(700);
    const m = await page.evaluate(() => { const e = document.querySelector('[data-slot="sheet-content"]'); return { sh: e.scrollHeight, ch: e.clientHeight, ex: [...e.querySelectorAll("button")].some((b) => b.textContent.trim() === "Examples") }; });
    let sub = null;
    if (m.ex) { await page.getByRole("button", { name: "Examples", exact: true }).click(); await page.waitForTimeout(250); sub = await page.evaluate(() => { const e = document.querySelector('[data-slot="sheet-content"]'); return [e.scrollHeight, e.clientHeight]; }); }
    res.push({ vp: `${w}x${h}`, i, ...m, sub, over: m.sh > m.ch + 1 || (sub && sub[0] > sub[1] + 1) });
    await page.keyboard.press("Escape"); await page.waitForTimeout(300);
  }
  await ctx.close();
}
console.log(res.filter((r) => r.over).length, "over of", res.length);
for (const r of res.filter((r) => r.over)) console.log(JSON.stringify(r));
await b.close();
