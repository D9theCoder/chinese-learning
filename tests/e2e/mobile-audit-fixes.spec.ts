import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { gotoSettled, expectHydrated } from "./support";
import { mkdir, writeFile } from "node:fs/promises";

const evidence = "test-results/evidence/audit-remediation";

test("visible labels, study semantics and titles remain accessible", async ({ page }) => {
  await page.goto("/writing?character=习");
  const navigation = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(navigation.getByRole("link", { name: "Learn", exact: true })).toHaveAttribute("href", "/learn");
  await expect(navigation.getByRole("link", { name: "Practice", exact: true })).toHaveAttribute("href", "/practice");
  await expect(page.getByRole("group", { name: "Writing surface for 习" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Practice writing", exact: true })).toBeEnabled();
  const flag = page.getByRole("button", { name: "Flag 习", exact: true });
  await flag.click();
  await expect(page.getByRole("button", { pressed: true, name: /习/ })).toHaveAttribute("aria-pressed", "true");

  for (const [route, title] of [
    ["/", "Your study space"], ["/lessons", "Your lessons"],
    ["/lessons/1", "Lesson 1: 你好"], ["/writing", "Writing practice"],
    ["/review", "Vocabulary review"], ["/settings", "Settings & your data"],
    ["/vocabulary", "Explore the source"], ["/express", "Express Learn"],
    ["/express/words", "Word list · Express Learn"],
    ["/express/grammar/word?book=dc2-ec1", "Word grammar · Express Learn"],
    ["/express/words/dc2-ec1/15", "Chapter 15 words: 大学生可以打工吗 · Express Learn"],
    ["/express/topics/hsk-1-curated/essentials", "40 Essential Sentences · HSK 1 · Express Learn"],
  ]) {
    await page.goto(route);
    await expect(page).toHaveTitle(route === "/" ? title : `${title} | Chinese learning`);
  }
  await page.goto("/express/grammar/word?book=dc2-ec1");
  const grammar = page.locator(".express-grammar-row .express-menu-row").first();
  const sourceTitle = await grammar.locator(".express-menu-title").evaluate((el) => {
    const sr = el.querySelector(".sr-only");
    return (sr ? sr.textContent : el.textContent)?.trim() ?? "";
  });
  await grammar.click();
  await expect.poll(() => page.title()).toBe(`${sourceTitle} · Word grammar · Express Learn | Chinese learning`);

  await gotoSettled(page, "/lessons/15");
  await expectHydrated(page.getByRole("button", { name: "Full page", exact: true }));
  await page.getByRole("button", { name: "Full page", exact: true }).click();
  const regions = page.locator('.table-scroll[role="region"]');
  await expect(regions.first()).toBeVisible();
  const labels = await regions.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")));
  expect(labels.length).toBeGreaterThan(1);
  expect(new Set(labels).size).toBe(labels.length);
  expect(labels.every((label) => label && label !== "Source table")).toBe(true);
});

test("phone navigation and study pages reflow at 200 percent text", async ({ browser, baseURL }) => {
  test.setTimeout(120000);
  await mkdir(evidence, { recursive: true });
  const measurements = [];
  for (const width of [320, 390, 768, 1440]) {
    const context = await browser.newContext({ baseURL, viewport: { width, height: 900 }, isMobile: width < 760, hasTouch: width < 760 });
    const page = await context.newPage();
    try {
      for (const scale of [1, 2]) for (const route of ["/", "/lessons/15", "/vocabulary", "/settings"]) {
        await page.goto(route);
        await expect(page.locator("main h1")).toBeVisible();
        if (scale === 2) await page.addStyleTag({ content: "html { font-size: 200% !important; } body { font-size: 32px !important; }" });
        const result = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth,
          brandHeight: document.querySelector(".brand")!.getBoundingClientRect().height,
          brandWordLines: [0, 8].map((start, index) => {
            const text = document.querySelector(".brand > span:last-child")!.firstChild!;
            const range = document.createRange();
            range.setStart(text, start);
            range.setEnd(text, index === 0 ? 7 : 16);
            return range.getClientRects().length;
          }),
          navigation: Array.from(document.querySelectorAll(".bottom-nav a")).map((link) => {
            const box = link.getBoundingClientRect();
            const text = link.querySelector("span")!.getBoundingClientRect();
            return { left: box.left, right: box.right, top: box.top, height: box.height, textLeft: text.left, textRight: text.right };
          }),
        }));
        measurements.push({ route, configuredWidth: width, scale, ...result });
        await writeFile(`${evidence}/text-reflow.json`, JSON.stringify(measurements, null, 2));
        if ([320, 1440].includes(width) && ["/", "/vocabulary"].includes(route)) {
          await page.screenshot({ path: `${evidence}/${route === "/" ? "home" : "search"}-${width}-${scale * 100}.png` });
        }
        expect(result.scrollWidth, `${route}: ${width}px, ${scale * 100}% text`).toBeLessThanOrEqual(width);
        expect(result.brandHeight).toBeGreaterThanOrEqual(44);
        expect(result.brandWordLines).toEqual([1, 1]);
        if (width < 760) {
          const nav = page.getByRole("navigation", { name: "Mobile navigation" });
          await expect(nav.getByRole("link")).toHaveCount(5);
          for (const link of result.navigation) {
            expect(link.height).toBeGreaterThanOrEqual(48);
            expect(link.textLeft).toBeGreaterThanOrEqual(link.left);
            expect(link.textRight).toBeLessThanOrEqual(link.right + 0.5);
            expect(link.right).toBeLessThanOrEqual(width + 0.5);
          }
          expect(new Set(result.navigation.map((link) => link.top)).size).toBe(scale === 1 ? 1 : 2);
          if (route === "/lessons/15") {
            const toggle = await page.getByRole("button", { name: "Open section map" }).boundingBox();
            const bounds = await nav.boundingBox();
            expect(toggle!.y + toggle!.height).toBeLessThan(bounds!.y);
          }
        }
      }
    } finally { await context.close(); }
  }
});

async function drawing(page: Page, context: BrowserContext) {
  // Wait for voice discovery before capturing fixed touch coordinates.
  await expect.poll(async () =>
    await page.getByRole("button", {
      name: "Device pronunciation: 习", exact: true,
    }).isEnabled() || await page.locator(".express-audio-note").isVisible(),
  ).toBe(true);
  const geometry = await (await page.request.get("/hanzi-data/习.json")).json();
  const surface = page.locator(".writer-target svg");
  const box = await surface.boundingBox();
  if (!box) throw new Error("Writing surface missing");
  const scale = (box.width - 48) / 1024;
  const strokes = (geometry.medians as number[][][]).map((median) => median.map(([x, y]) => ({
    x: box.x + 24 + x * scale, y: box.y + 24 + (900 - y) * scale, id: 1,
  })));
  const cdp = await context.newCDPSession(page);
  async function draw(points: typeof strokes[number]) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [points[0]] });
    for (const point of points.slice(1)) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  return { box, strokes, cdp, draw };
}

async function savedAttempts(page: Page) {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("chinese-learning-v1");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<{ completed: boolean; totalMistakes: number; totalStrokes: number }[]>((resolve, reject) => {
        const request = database.transaction("writingAttempts").objectStore("writingAttempts").getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally { database.close(); }
  });
}

for (const interruption of ["touchcancel", "blur"] as const) {
  test(`${interruption} discards unfinished ink and preserves the same scored attempt`, async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "Synthesizes touch with Chromium CDP; physical-device interruption remains unverified.");
    await page.goto("/writing?character=习");
    await page.getByRole("button", { name: "Practice writing", exact: true }).click();
    const { strokes, cdp, box, draw } = await drawing(page, context);
    await draw(strokes[0]);
    await expect(page.locator(".practice-feedback")).toContainText("1 of 3");
    const expectedMistakes = interruption === "touchcancel" ? 1 : 0;
    if (expectedMistakes) {
      await draw([{ x: box.x + 30, y: box.y + 30, id: 1 }, { x: box.x + box.width - 30, y: box.y + box.height - 30, id: 1 }]);
      await expect(page.locator(".practice-feedback")).toContainText("1 mistake");
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [strokes[1][0]] });
    for (const point of strokes[1].slice(1, 3)) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
    if (interruption === "touchcancel") await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    else {
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    await expect(page.locator(".practice-feedback")).toContainText("Continue with stroke 2 of 3; no mistake added.");
    const ink = page.locator('.writer-target path[stroke="rgba(23,101,106,1)"]');
    await expect(ink).toHaveCount(0);
    await page.mouse.move(box.x + box.width - 20, box.y + box.height - 20);
    await expect(ink).toHaveCount(0);
    await draw(strokes[1]);
    await expect(page.locator(".practice-feedback")).toContainText("2 of 3");
    await draw(strokes[2]);
    await expect(page.locator(".practice-feedback")).toContainText(`${expectedMistakes} mistakes. Practice saved.`);
    expect(await savedAttempts(page)).toEqual([expect.objectContaining({ completed: true, totalMistakes: expectedMistakes, totalStrokes: 3 })]);
    await cdp.detach();
  });
}

test("a second finger cannot take over or finish the active writing stroke", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "Uses Chromium CDP touch input.");
  await page.goto("/writing?character=习");
  await page.getByRole("button", { name: "Practice writing", exact: true }).click();
  const { strokes, cdp, box, draw } = await drawing(page, context);
  const first = strokes[0][0];
  const second = { x: box.x + box.width - 30, y: box.y + box.height - 30, id: 2 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [first] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [first, second] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [first, { ...second, x: second.x - 40 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [first] });
  for (const point of strokes[0].slice(1)) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.locator(".practice-feedback")).toContainText("1 of 3");
  await draw(strokes[1]);
  await draw(strokes[2]);
  await expect(page.locator(".practice-feedback")).toContainText("0 mistakes. Practice saved.");
  await cdp.detach();
});
