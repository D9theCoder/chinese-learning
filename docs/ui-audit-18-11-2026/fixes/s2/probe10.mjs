import { open, launch, freeze, BASE, OUT } from "./harness.mjs";
const b = await launch();
async function practice(page, label) {
  const sheet = page.locator('[data-slot="sheet-content"]');
  const btn = sheet.locator("button").filter({ hasText: /^[一-鿿]/ }).first();
  const name = await btn.textContent().catch(() => null);
  await btn.click(); await page.waitForTimeout(1200); await freeze(page);
  const m = await sheet.evaluate((e) => ({ sh: e.scrollHeight, ch: e.clientHeight }));
  await page.screenshot({ path: `${OUT}/final-sheetwriting-${label}.png` });
  console.log(label, name, JSON.stringify(m));
}
{ // vocabulary sheet writing at 667
  const { ctx, page } = await open(b, { w: 390, h: 667, seed: false });
  await page.goto(BASE + "/vocabulary?q=工作&kind=vocabulary&language=hanzi", { waitUntil: "networkidle" });
  await page.locator("main button.vocab-row").first().click(); await page.waitForSelector('[data-slot="sheet-content"]'); await page.waitForTimeout(700);
  await practice(page, "vocab667");
  await ctx.close();
}
{ // express sheet writing at 667
  const { ctx, page } = await open(b, { w: 390, h: 667, seed: false });
  await page.goto(BASE + "/express/words", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Details for/ }).nth(4).click(); await page.waitForSelector('[data-slot="sheet-content"]'); await page.waitForTimeout(700);
  await practice(page, "express667");
  await ctx.close();
}
// B9 last slide
for (const n of [1, 15]) {
  const { ctx, page } = await open(b, { w: 390, h: 844, seed: false });
  await page.goto(BASE + `/lessons/${n}`, { waitUntil: "networkidle" }); await page.waitForTimeout(600);
  for (let i = 0; i < 60; i++) {
    const next = page.getByRole("button", { name: "Next", exact: true });
    if (!(await next.count()) || (await next.isDisabled())) break;
    await next.click(); await page.waitForTimeout(60);
  }
  await page.waitForTimeout(900);
  const info = await page.evaluate(() => ({ links: [...document.querySelectorAll(".reader-pager a")].map((a) => a.textContent.trim() + "→" + a.getAttribute("href")), status: document.querySelector(".reader-pager p")?.textContent.trim() }));
  console.log("lesson", n, JSON.stringify(info));
  await page.screenshot({ path: `${OUT}/final-lastslide-${n}.png` });
  await ctx.close();
}
{ // star chart landscape
  const { ctx, page } = await open(b, { w: 1280, h: 800, seed: false });
  await page.goto(BASE + "/express/chart", { waitUntil: "networkidle" }); await page.waitForTimeout(900); await freeze(page);
  await page.screenshot({ path: `${OUT}/final-chart-d.png` });
  await ctx.close();
}
await b.close();
