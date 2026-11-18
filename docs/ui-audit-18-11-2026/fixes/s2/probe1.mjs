import { open, launch, freeze, rect, OUT } from "./harness.mjs";
const b = await launch();
const theme = process.env.THEME ?? "light";
// Home with Ge-chan note visible
for (const [tag, w, h] of [["m", 390, 844], ["d", 1280, 800]]) {
  const { ctx, page } = await open(b, { w, h, theme, quiet: false });
  await page.evaluate(() => { try { localStorage.removeItem("ge-chan-off"); } catch {} });
  await page.goto("http://127.0.0.1:3132/", { waitUntil: "networkidle" });
  await page.waitForSelector(".fun-fact-float", { timeout: 8000 }).catch(() => console.log("no note", tag));
  await page.waitForTimeout(700); await freeze(page);
  const note = await rect(page, ".fun-fact-note");
  const hits = await page.evaluate(() => {
    const n = document.querySelector(".fun-fact-float")?.getBoundingClientRect(); if (!n) return [];
    return [...document.querySelectorAll("main a, main button, main h1, main h2, .night-panel")].filter((e) => {
      const r = e.getBoundingClientRect(); if (!r.width) return false;
      return r.left < n.right && r.right > n.left && r.top < n.bottom && r.bottom > n.top;
    }).map((e) => (e.textContent || "").trim().slice(0, 30));
  });
  console.log(tag, theme, "note", JSON.stringify(note), "covers", JSON.stringify(hits));
  await page.screenshot({ path: `${OUT}/${process.env.TAG ?? "before"}-home-${tag}-${theme}.png` });
  await ctx.close();
}
await b.close();
