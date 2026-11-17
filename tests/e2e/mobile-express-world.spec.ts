import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { isCancelledPrefetch } from "./support";

test("Express world private APIs serve planets, world words, and world grammar", async ({ request }) => {
  const planetsRes = await request.get("/api/corpus/express/planets");
  expect(planetsRes.status()).toBe(200);
  const planetsJson = await planetsRes.json();
  expect(planetsJson.data.planets).toHaveLength(6);
  expect(Object.keys(planetsJson.data.regionSummaries)).toHaveLength(15);

  const lockedRes = await request.get("/api/corpus/express/regions/hsk-2/r01");
  expect(lockedRes.status()).toBe(403);

  const wordsRes = await request.get("/api/corpus/express/world-words");
  expect(wordsRes.status()).toBe(200);
  const wordsJson = await wordsRes.json();
  expect(wordsJson.data.regions).toHaveLength(15);
  expect(wordsJson.data.totalWords).toBe(501);

  const grammarRes = await request.get("/api/corpus/express/world-grammar");
  expect(grammarRes.status()).toBe(200);
  const grammarJson = await grammarRes.json();
  expect(grammarJson.data.groups.map((g: { id: string }) => g.id)).toEqual(["word", "phrase", "sentence"]);
});

test("World map, region path, word list, and grammar screens work interactively", async ({ page }) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", (error) => {
    if (!isCancelledPrefetch(error.message)) errors.push(error.message);
  });

  // 1. World map (/express/hsk-1)
  await page.goto("/express/hsk-1");
  await expect(page.getByRole("heading", { name: "Lantern Haven" })).toBeVisible();
  await expect(page.locator(".world-sector-card")).toHaveCount(15);
  await expect(page.locator(".world-orbit-tier")).toHaveCount(3);
  await expect(page.getByRole("img", { name: "Lantern Haven planet emblem" })).toBeVisible();
  await expect(page.locator('[data-art-slot="ge-chan:guide"]')).toBeVisible();

  // Locked planet is focusable and explains without navigating away.
  const lockedHsk2 = page.getByRole("button", { name: /HSK 2.*locked/i });
  await lockedHsk2.focus();
  await expect(lockedHsk2).toBeFocused();
  await lockedHsk2.click({ force: true });
  await expect(page).toHaveURL(/\/express\/hsk-1$/);
  await expect(page.getByRole("status").filter({ hasText: /HSK 2/ })).toBeVisible();

  // Entry cards are plainly visible on the map page.
  await expect(page.getByRole("link", { name: /^Word list/ })).toHaveAttribute("href", "/express/words");
  await expect(page.getByRole("link", { name: /^Grammar/ })).toHaveAttribute("href", "/express/grammar");

  // Locked planet URL cannot be entered.
  await page.goto("/express/hsk-2/r01");
  await expect(page.getByRole("heading", { name: "Lantern Haven" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: /HSK 2/ })).toBeVisible();

  // 2. Region path (/express/hsk-1/r01)
  await page.goto("/express/hsk-1/r01");
  await expect(page.getByRole("heading", { name: "The Hello Gate" })).toBeVisible();
  await expect(page.locator('[data-art-slot="boss:hsk-1-r01"]')).toBeVisible();
  await expect(page.getByText("Scored · Not counted")).toBeVisible();
  await expect(page.getByText("Pass mark 75")).toBeVisible();
  await expect(page.locator('a[href="/express/hsk-1/r01/l1"]')).toBeVisible();
  await expect(page.locator('a[href="/express/hsk-1/r01/a1"]')).toBeVisible();
  await expect(page.locator('a[href="/express/hsk-1/r01/boss"]')).toBeVisible();

  // 3. Redesigned Word list (/express/words)
  await page.goto("/express/words");
  await expect(page.getByRole("heading", { name: "Word list", exact: true })).toBeVisible();
  await expect(page.locator(".world-word-region")).toHaveCount(15);
  await expect(page.getByRole("navigation", { name: "Jump to region" })).toBeVisible();

  await page.getByRole("button", { name: "Hide meanings" }).click();
  await expect(page.getByRole("button", { name: "Reveal meaning" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Reveal meaning" }).first().click();

  await page.getByRole("searchbox", { name: "Filter words" }).fill("xuexi");
  await expect(page.getByText(/Showing 2 of 501 words across 2 regions/)).toBeVisible();

  // 4. Redesigned Grammar (/express/grammar)
  await page.goto("/express/grammar");
  await expect(page.getByRole("heading", { name: "Word grammar" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Phrase grammar" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sentence grammar" })).toBeVisible();
  await expect(page.locator('a[href="/express/hsk-1/r04"]').first()).toBeVisible();

  // Exercise an inline try-it challenge card.
  const firstCheckBtn = page.getByRole("button", { name: "Check sentence" }).first();
  const firstCard = firstCheckBtn.locator("xpath=ancestor::article[1]");
  const tiles = firstCard.locator('[role="group"] [data-slot="choice-tile"]');
  const tileCount = await tiles.count();
  for (let i = 0; i < tileCount; i++) {
    await tiles.nth(i).click();
  }
  await firstCheckBtn.click();
  await expect(firstCard.locator('[role="status"]')).toBeVisible();

  expect(errors).toEqual([]);
});

test("Stage C2 world screens pass responsive layout checks and capture evidence", async ({ browser, baseURL }) => {
  test.setTimeout(120000);
  await mkdir("docs/kanban/ongoing/evidence/stage-c2-screens", { recursive: true });

  const screens = [
    ["world-map", "/express/hsk-1", ".world-sector-card"],
    ["region-path", "/express/hsk-1/r01", ".world-boss-card"],
    ["words", "/express/words", ".world-word-tile"],
    ["grammar", "/express/grammar", ".world-grammar-card"],
  ] as const;

  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    for (const [width, height] of [[390, 844], [1280, 900]] as const) {
      await page.setViewportSize({ width, height });
      for (const [name, route, readySelector] of screens) {
        await page.goto(`${baseURL}${route}`);
        await expect(page.locator(readySelector).first()).toBeVisible();
        await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
        const scrollOk = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
        expect(scrollOk, `${name} overflow check at ${width}px (${theme})`).toBe(true);
        const selectCount = await page.locator(".express-world select").count();
        expect(selectCount, `${name} must not contain native select`).toBe(0);
        const pillCount = await page.locator(".express-world .rounded-full").count();
        expect(pillCount, `${name} must not contain pills`).toBe(0);
        await page.screenshot({
          path: `docs/kanban/ongoing/evidence/stage-c2-screens/${name}-${width}-${theme}.png`,
          fullPage: false,
        });
      }
    }
  }
  await page.close();

  const reducedPage = await browser.newPage({
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
    viewport: { width: 1280, height: 900 },
  });
  for (const [name, route, readySelector] of screens) {
    await reducedPage.goto(`${baseURL}${route}`);
    await expect(reducedPage.locator(readySelector).first()).toBeVisible();
    await reducedPage.screenshot({
      path: `docs/kanban/ongoing/evidence/stage-c2-screens/${name}-1280-reduced-motion.png`,
      fullPage: false,
    });
  }
  await reducedPage.close();
});
