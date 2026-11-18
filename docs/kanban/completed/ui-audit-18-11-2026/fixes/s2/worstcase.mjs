import { open, launch, BASE } from "./harness.mjs";
const b = await launch();
const words = ["的", "是", "我", "你", "什么", "不", "们", "好", "学习", "工作", "老师", "朋友", "喜欢", "中国", "怎么样", "几", "吗", "也"];
const res = [];
for (const [w, h] of [[390, 667], [390, 844], [1280, 800]]) {
  const { ctx, page } = await open(b, { w, h, seed: false });
  for (const word of words) {
    await page.goto(`${BASE}/vocabulary?q=${encodeURIComponent(word)}&kind=vocabulary&language=hanzi`, { waitUntil: "networkidle" }).catch(() => {});
    const row = page.locator("main button.vocab-row").first();
    if (!(await row.count())) continue;
    await row.click().catch(() => {});
    await page.waitForSelector('[data-slot="sheet-content"]', { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(700);
    const m = await page.evaluate(() => { const e = document.querySelector('[data-slot="sheet-content"]'); if (!e) return null; const pages = ["Examples", "In your lessons"].filter((t) => [...e.querySelectorAll("button")].some((b) => b.textContent.trim() === t)); return { sh: e.scrollHeight, ch: e.clientHeight, pages }; });
    const sub = [];
    for (const t of m?.pages ?? []) {
      await page.getByRole("button", { name: t, exact: true }).click();
      await page.waitForTimeout(300);
      sub.push(t + ":" + await page.evaluate(() => { const e = document.querySelector('[data-slot="sheet-content"]'); return `${e.scrollHeight}/${e.clientHeight}`; }));
      await page.getByRole("button", { name: "Back to word" }).click(); await page.waitForTimeout(200);
    }
    res.push({ vp: `${w}x${h}`, word, ...m, sub, over: m && m.sh > m.ch + 1 || sub.some((s) => { const [a, c] = s.split(":")[1].split("/").map(Number); return a > c + 1; }) });
    await page.keyboard.press("Escape"); await page.waitForTimeout(250);
  }
  await ctx.close();
}
console.log(res.filter((r) => r.over).length, "overflowing of", res.length);
for (const r of res) console.log(JSON.stringify(r));
await b.close();
