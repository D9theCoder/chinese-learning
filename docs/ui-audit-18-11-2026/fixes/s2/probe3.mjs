import fs from "node:fs";
import { open, launch, freeze, OUT, BASE } from "./harness.mjs";
const TAG = process.env.TAG ?? "before";
const theme = process.env.THEME ?? "light";
const out = {};
const b = await launch();
const R = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom), r: Math.round(r.right) }; };
async function step(name, fn) { try { out[name] = await fn(); } catch (e) { out[name] = "FAIL " + String(e).slice(0, 160); } console.log(name, JSON.stringify(out[name]).slice(0, 400)); }

// ---- mobile ----
{
  const { ctx, page } = await open(b, { w: 390, h: 844, theme });
  await step("writing-mobile", async () => {
    await page.goto(BASE + "/writing", { waitUntil: "networkidle" }); await page.waitForTimeout(600);
    const before = await page.evaluate(() => { const c = document.querySelector(".writing-canvas, .writing-surface, canvas, svg.writing-svg"); const wp = document.querySelector(".writing-page"); return { canvas: c ? { w: Math.round(c.getBoundingClientRect().width), h: Math.round(c.getBoundingClientRect().height), cls: String(c.className).slice(0,40) } : null, scrollH: document.documentElement.scrollHeight, wp: !!wp }; });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await page.waitForTimeout(300);
    const end = await page.evaluate(() => {
      const nav = document.querySelector(".bottom-nav").getBoundingClientRect().top;
      const btns = [...document.querySelectorAll("main button, main [role=tab]")].filter((e) => e.getBoundingClientRect().width).map((e) => ({ t: (e.textContent || "").trim().slice(0, 16), b: Math.round(e.getBoundingClientRect().bottom) }));
      const lowest = btns.sort((a, b) => b.b - a.b)[0];
      return { navTop: Math.round(nav), lowest, tabs: [...document.querySelectorAll("[role=tab]")].map((e) => ({ t: e.textContent.trim(), top: Math.round(e.getBoundingClientRect().top), b: Math.round(e.getBoundingClientRect().bottom) })) };
    });
    await page.screenshot({ path: `${OUT}/${TAG}-writing-end-${theme}.png` });
    return { before, end };
  });
  await step("starchart-mobile", async () => {
    await page.goto(BASE + "/express", { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    await page.getByRole("button", { name: /Lantern Haven/ }).first().click().catch(() => {});
    await page.waitForTimeout(900); await freeze(page);
    await page.screenshot({ path: `${OUT}/${TAG}-starchart-m-${theme}.png` });
    return page.evaluate(() => [...document.querySelectorAll("[data-planet], [data-slot], text, button, a")].filter((e) => /Moon Archive|Lantern Haven/.test(e.textContent || "") && e.children.length < 3).slice(0, 6).map((e) => ({ t: (e.textContent || "").trim().slice(0, 30), x: Math.round(e.getBoundingClientRect().x), r: Math.round(e.getBoundingClientRect().right), y: Math.round(e.getBoundingClientRect().y) })));
  });
  await step("region-mobile", async () => {
    await page.goto(BASE + "/express/hsk-1/r01", { waitUntil: "networkidle" }); await page.waitForTimeout(700); await freeze(page);
    await page.screenshot({ path: `${OUT}/${TAG}-region-m-${theme}.png` });
    return page.url();
  });
  await step("words-filters-btn", async () => {
    await page.goto(BASE + "/express/words", { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    const f = await page.evaluate(() => { const e = document.querySelector(".paper-find-filters"); return e ? { w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height } : null; });
    return f;
  });
  await step("words-sheet-mobile", async () => {
    await page.goto(BASE + "/express/words", { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    await page.getByRole("button", { name: /Details for/ }).first().click(); await page.waitForSelector('[data-slot="sheet-content"]'); await page.waitForTimeout(500); await freeze(page);
    await page.screenshot({ path: `${OUT}/${TAG}-wordsheet-m-${theme}.png` });
    return page.evaluate(() => { const e = document.querySelector('[data-slot="sheet-content"]'); const c = getComputedStyle(e); return { scrollH: e.scrollHeight, clientH: e.clientHeight, radius: c.borderTopLeftRadius, z: c.zIndex, ...(() => { const r = e.getBoundingClientRect(); return { x: r.x, w: r.width, top: r.top }; })() }; });
  });
  await step("reader-mobile", async () => {
    await page.goto(BASE + "/lessons/1", { waitUntil: "networkidle" }); await page.waitForTimeout(600);
    const m = await page.evaluate(() => { const nav = document.querySelector(".bottom-nav").getBoundingClientRect().top; const pager = [...document.querySelectorAll("button")].filter((e) => /^(Previous|Next)/.test((e.textContent || "").trim())).map((e) => ({ t: e.textContent.trim().slice(0, 20), top: Math.round(e.getBoundingClientRect().top), b: Math.round(e.getBoundingClientRect().bottom) })); return { navTop: Math.round(nav), pager, vh: innerHeight, scrollH: document.documentElement.scrollHeight }; });
    await page.screenshot({ path: `${OUT}/${TAG}-reader-m-${theme}.png` });
    return m;
  });
  await ctx.close();
}
// ---- desktop ----
{
  const { ctx, page } = await open(b, { w: 1280, h: 800, theme });
  await step("words-sheet-desktop", async () => {
    await page.goto(BASE + "/express/words", { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    await page.getByRole("button", { name: /Details for/ }).first().click(); await page.waitForSelector('[data-slot="sheet-content"]'); await page.waitForTimeout(500); await freeze(page);
    await page.screenshot({ path: `${OUT}/${TAG}-wordsheet-d-${theme}.png` });
    return page.evaluate(() => { const e = document.querySelector('[data-slot="sheet-content"]'); const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), scrollH: e.scrollHeight, clientH: e.clientHeight }; });
  });
  await step("study-bar-focus", async () => {
    await page.goto(BASE + "/", { waitUntil: "networkidle" }); await page.waitForTimeout(500);
    const chip = page.locator(".today-chip").first();
    await chip.focus(); await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Tab"); await page.waitForTimeout(200);
    const cs = await page.evaluate(() => { const e = document.activeElement; const c = getComputedStyle(e); return { cls: String(e.className), outline: c.outlineWidth + " " + c.outlineStyle + " " + c.outlineColor, offset: c.outlineOffset }; });
    const s = await page.evaluate(() => { const e = document.querySelector(".study-bar-search [data-slot='input-group']"); return getComputedStyle(e).boxShadow; });
    await page.locator(".study-bar-search input").focus();
    const f = await page.evaluate(() => { const e = document.querySelector(".study-bar-search [data-slot='input-group']"); const c = getComputedStyle(e); return { shadow: c.boxShadow, outline: c.outlineWidth + " " + c.outlineColor + " off " + c.outlineOffset }; });
    return { chip: cs, idleShadow: s, search: f };
  });
  await step("home-mobile-calligraphy", async () => 0);
  await ctx.close();
}
await b.close();
fs.writeFileSync(`${OUT}/${TAG}-probe3-${theme}.json`, JSON.stringify(out, null, 1));
