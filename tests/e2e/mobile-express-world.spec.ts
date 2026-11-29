import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { isCancelledPrefetch, markArrivalSeen } from "./support";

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
  await markArrivalSeen(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => {
    if (!isCancelledPrefetch(error.message)) errors.push(error.message);
  });

  // 1. Landing (/express/hsk-1): the province map, Ge-chan, Continue and the corner controls.
  await page.goto("/express/hsk-1");
  await expect(page.getByRole("heading", { name: "Lantern Haven", level: 1 })).toBeAttached();
  await expect(page.locator("[data-province]")).toHaveCount(15);
  await expect(page.getByRole("link", { name: /^Lantern Haven, open the star chart$/ })).toBeVisible();
  await expect(page.getByText("0 of 15 lanterns lit")).toBeVisible();
  // Ge-chan stands in her province: in 3D on the painted map, as her figure on the flat one.
  const map = page.locator("[data-province-map]");
  if ((await map.getAttribute("data-province-map")) === "flat") await expect(page.locator('[data-cast="ge-chan"]')).toBeVisible();
  else await expect(page.locator("[data-province-map] [data-diorama=ready]")).toBeAttached({ timeout: 15000 });
  await expect(page.getByRole("link", { name: /^Start/ })).toHaveAttribute("href", "/express/hsk-1/r01/l1");
  await expect(page.getByRole("link", { name: /current region/ })).toHaveCount(1);

  // The planet's own header chrome is gone: only the main navigation remains.
  await expect(page.locator('header[class*="min-h-[76px]"]')).toHaveCount(0);
  await expect(page.locator(".tutor-launcher")).toHaveCount(0);

  // Word list and Grammar are icon buttons with names.
  await expect(page.getByRole("link", { name: "Word list" })).toHaveAttribute("href", "/express/words");
  await expect(page.getByRole("link", { name: "Grammar" })).toHaveAttribute("href", "/express/grammar");

  // The star chart: the planet chip opens it; a preview world can be entered, a locked one explains itself.
  await page.getByRole("link", { name: /^Lantern Haven, open the star chart$/ }).click();
  await expect(page).toHaveURL(/\/express\/chart$/);
  await expect(page.getByRole("heading", { name: "Star chart", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Lantern Haven, you are here" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Bamboo Reach, lessons coming later" })).toHaveAttribute("href", "/express/hsk-2");
  const lockedHsk6 = page.getByRole("button", { name: /Moon Archive, coming later/ });
  await lockedHsk6.focus();
  await expect(lockedHsk6).toBeFocused();
  await lockedHsk6.click();
  await expect(page).toHaveURL(/\/express\/chart$/);
  await expect(page.getByRole("status").filter({ hasText: /Moon Archive opens later/ })).toBeVisible();

  // A locked planet's address cannot be entered: it lands on the star chart.
  await page.goto("/express/hsk-6/r01");
  await expect(page).toHaveURL(/\/express\/chart$/);

  // A preview world: its 15 chapters, a chapter's stops, and a stage that says lessons come later.
  await page.goto("/express/hsk-2");
  await expect(page.locator("[data-province]")).toHaveCount(15);
  await page.getByRole("link", { name: "Explore Bamboo Gate" }).click();
  await expect(page.getByRole("heading", { name: "Bamboo Gate", level: 1 })).toBeVisible();
  await expect(page.locator("a[data-stop]")).toHaveCount(8);
  await page.goto("/express/hsk-2/r01/boss");
  await expect(page.getByRole("heading", { name: "The Bundle Guardian" })).toBeVisible();
  await expect(page.getByText("Lessons coming later")).toBeVisible();

  // 2. Region (/express/hsk-1/r01): a trail of stops to the boss, Ge-chan beside the next one.
  await page.goto("/express/hsk-1/r01");
  await expect(page.getByRole("heading", { name: "The Hello Gate", level: 1 })).toBeVisible();
  await expect(page.getByText("0 of 5 levels done. Boss not beaten.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to Lantern Haven" })).toHaveAttribute("href", "/express/hsk-1");
  // The region is a 3D diorama under the links: Ge-chan and the boss stand in it.
  await expect(page.locator('[data-trail="diorama"] [data-diorama="ready"]')).toBeAttached({ timeout: 30000 });
  await expect(page.locator('a[data-stop="boss"]')).toBeVisible();
  await expect(page.locator('a[aria-current="step"]')).toHaveAttribute("href", "/express/hsk-1/r01/l1");
  await expect(page.locator("[data-world-screen]").getByText(/Route nodes|Pass mark|Scored · Not counted/)).toHaveCount(0);
  await expect(page.locator('a[href="/express/hsk-1/r01/l1"]')).toBeVisible();
  await expect(page.locator('a[href="/express/hsk-1/r01/a1"]')).toBeAttached();
  await expect(page.locator('a[href="/express/hsk-1/r01/boss"]')).toBeAttached();

  // 3. Redesigned Word list (/express/words)
  await page.goto("/express/words");
  await expect(page.getByRole("heading", { name: "Word list", exact: true })).toBeVisible();
  await expect(page.locator('section[id^="world-region-"]')).toHaveCount(15);
  await expect(page.getByRole("link", { name: "Lantern Haven" })).toBeVisible();

  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByRole("switch", { name: "Hide meanings" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Reveal meaning" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Reveal meaning" }).first().click();

  await page.getByRole("searchbox", { name: "Filter words" }).fill("xuexi");
  await expect(page.getByText(/Showing 2 of 501 words/)).toBeVisible();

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
  await mkdir("test-results/evidence/stage-c2-screens", { recursive: true });

  const screens = [
    ["world-map", "/express/hsk-1", "[data-province]"],
    ["region-path", "/express/hsk-1/r01", 'a[data-stop="boss"]'],
    ["words", "/express/words", 'button[aria-label^="Details for"]'],
    ["grammar", "/express/grammar", "article"],
  ] as const;

  const page = await browser.newPage({ deviceScaleFactor: 1 });
  await markArrivalSeen(page);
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
        const selectCount = await page.locator("[data-world-screen] select").count();
        expect(selectCount, `${name} must not contain native select`).toBe(0);
        const pillCount = await page.locator("[data-world-screen] .rounded-full:not(a)").count();
        expect(pillCount, `${name} must not contain pills`).toBe(0);
        await page.screenshot({
          path: `test-results/evidence/stage-c2-screens/${name}-${width}-${theme}.png`,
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
  await markArrivalSeen(reducedPage);
  for (const [name, route, readySelector] of screens) {
    await reducedPage.goto(`${baseURL}${route}`);
    await expect(reducedPage.locator(readySelector).first()).toBeVisible();
    await reducedPage.screenshot({
      path: `test-results/evidence/stage-c2-screens/${name}-1280-reduced-motion.png`,
      fullPage: false,
    });
  }
  await reducedPage.close();
});

test("the Lantern Haven arrival scene plays once on a first visit and can be skipped", async ({ page }) => {
  await page.goto("/express");
  const scene = page.getByRole("region", { name: "Arrival" });
  await expect(scene).toBeVisible();
  await expect(scene.getByText("So this is Lantern Haven!", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(scene.getByText("Xiao Deng", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Skip the scene", exact: true }).click();
  await expect(page.locator("[data-landing-bottom]")).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-landing-bottom]")).toBeVisible();
  await expect(page.getByRole("region", { name: "Arrival" })).toHaveCount(0);
});
