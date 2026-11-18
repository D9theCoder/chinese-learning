// node shots.mjs TAG WxH theme path[,path...]  -> /tmp/ui-fix-s2/TAG-<path>-<WxH>-<theme>.png
import { open, launch, freeze, OUT, BASE } from "./harness.mjs";
const [tag, size, theme, paths] = process.argv.slice(2);
const [w, h] = size.split("x").map(Number);
const b = await launch();
const { ctx, page } = await open(b, { w, h, theme });
for (const p of paths.split(",")) {
  await page.goto(BASE + p, { waitUntil: "networkidle" }); await page.waitForTimeout(700); await freeze(page);
  const name = p.replace(/[^a-z0-9]+/gi, "_");
  await page.screenshot({ path: `${OUT}/${tag}-${name}-${size}-${theme}.png` });
  console.log("shot", name);
}
await b.close();
