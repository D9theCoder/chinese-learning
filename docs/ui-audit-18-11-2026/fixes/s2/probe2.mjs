import { open, launch, freeze, rect, OUT } from "./harness.mjs";
const TAG = process.env.TAG ?? "before";
const b = await launch();
const theme = process.env.THEME ?? "light";
// B4 zoom
{
  const { ctx, page } = await open(b, { w: 390, h: 844, theme, zoom: 32 });
  for (const path of ["/", "/lessons"]) {
    await page.goto("http://127.0.0.1:3132" + path, { waitUntil: "networkidle" }); await page.waitForTimeout(500); await freeze(page);
    const m = await page.evaluate(() => {
      const q = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) }; };
      const links = [...document.querySelectorAll(".bottom-nav a")].map((a) => { const r = a.getBoundingClientRect(); return Math.round(r.top); });
      return { fs: getComputedStyle(document.documentElement).fontSize, header: q("header"), brand: q("header .brand"), wordmark: q(".brand-wordmark"), search: q(".header-search-link"), sky: q("header [data-slot='theme-toggle'], header button"), nav: q(".bottom-nav"), tabTops: links, scrollW: document.documentElement.scrollWidth };
    });
    console.log("zoom", path, JSON.stringify(m));
    await page.screenshot({ path: `${OUT}/${TAG}-zoom${path.replace(/\//g, "_")}-${theme}.png` });
  }
  await ctx.close();
}
// B2 vocab sheet 667
{
  const { ctx, page } = await open(b, { w: 390, h: 667, theme });
  await page.goto("http://127.0.0.1:3132/vocabulary?q=工作", { waitUntil: "networkidle" });
  await page.locator('main button:has-text("工作")').first().click();
  await page.waitForSelector('[data-slot="sheet-content"]'); await page.waitForTimeout(500); await freeze(page);
  const m = await page.evaluate(() => { const e = document.querySelector('[data-slot="sheet-content"]'); const c = getComputedStyle(e); const o = document.querySelector('[data-slot="sheet-overlay"]'); return { scrollH: e.scrollHeight, clientH: e.clientHeight, radius: c.borderTopLeftRadius, z: c.zIndex, overlayZ: o && getComputedStyle(o).zIndex, overflowY: c.overflowY }; });
  console.log("vocab sheet 667", JSON.stringify(m));
  await page.screenshot({ path: `${OUT}/${TAG}-vocabsheet-667-${theme}.png` });
  await ctx.close();
}
// B3 desktop words
{
  const { ctx, page } = await open(b, { w: 1280, h: 800, theme });
  await page.goto("http://127.0.0.1:3132/express/words/hsk-1", { waitUntil: "networkidle" }).catch(() => {});
  console.log("words url", page.url());
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${TAG}-words-d-${theme}.png` });
  await ctx.close();
}
await b.close();
