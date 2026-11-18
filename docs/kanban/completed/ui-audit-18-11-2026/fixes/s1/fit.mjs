// Quiz play stage fit: does the page scroll at several desktop viewports? Usage: node fit.mjs [baseUrl]
import { chromium } from "playwright";
const BASE = process.argv[2] ?? "http://127.0.0.1:3131";
const browser = await chromium.launch();
for (const [w, h] of [[1280, 800], [1280, 720], [1440, 900], [1024, 700], [800, 600], [1920, 1080]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.goto(BASE + "/quiz", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Start quiz$/ }).first().click();
  await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    const s = document.querySelector(".quiz-stage").getBoundingClientRect();
    return { docH: document.documentElement.scrollHeight, bodyH: document.body.scrollHeight, vh: innerHeight, stageTop: Math.round(s.top), stageBottom: Math.round(s.bottom), chromeTop: getComputedStyle(document.documentElement).getPropertyValue("--chrome-top"), chromeNav: getComputedStyle(document.documentElement).getPropertyValue("--chrome-nav") };
  });
  console.log(w + "x" + h, JSON.stringify(r));
  await ctx.close();
}
await browser.close();
