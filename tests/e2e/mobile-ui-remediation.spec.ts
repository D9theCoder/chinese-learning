import { expect, test } from "@playwright/test";
import { isCancelledPrefetch } from "./support";
import { mkdir, writeFile } from "node:fs/promises";

for (const phone of [false, true]) {
  test(`search practice returns without hydration errors (${phone ? "phone, storage blocked" : "desktop"})`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: phone, hasTouch: phone });
    if (phone) await context.addInitScript(() => {
      Storage.prototype.setItem = () => { throw new Error("storage blocked"); };
      Storage.prototype.getItem = () => { throw new Error("storage blocked"); };
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => { if (!isCancelledPrefetch(error.message)) errors.push(error.message); });
    page.on("console", (message) => { if (message.type() === "error" && /hydrat|#418/i.test(message.text())) errors.push(message.text()); });
    try {
      await page.goto("/vocabulary");
      // Phone layouts keep the scope tabs inside the Filters dialog.
      if (phone) await page.getByRole("button", { name: "Filters", exact: true }).click();
      await page.getByRole("tab", { name: "Vocabulary", exact: true }).click();
      await page.getByRole("tab", { name: "Hanzi", exact: true }).click();
      if (phone) await page.getByRole("button", { name: "Done", exact: true }).click();
      await page.getByRole("textbox", { name: "Search term" }).fill("你");
      await page.getByRole("button", { name: "Search", exact: true }).click();
      await expect(page.locator(".vocab-row").first()).toBeVisible();
      const count = await page.locator(".vocab-row").count();
      await page.locator(".vocab-row").first().click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expect(page).toHaveURL(/item=/);
      const searchURL = page.url();
      await page.getByRole("dialog").getByRole("button", { name: /^Practice writing/ }).first().click();
      // Practice opens inside the sheet: no navigation, and the writer mounts without hydration errors.
      await expect(page.getByRole("button", { name: "Back to word" })).toBeVisible();
      await expect(page.locator(".writer-target svg")).toBeVisible();
      expect(errors).toEqual([]);
      await expect(page).toHaveURL(searchURL);
      await page.getByRole("button", { name: "Back to word" }).click();
      await expect(page.locator("#search-query")).toHaveValue("你");
      await expect(page.locator(".vocab-row")).toHaveCount(count);
      // Scoped to the language tablist: the nested Match tablist also has an active tab.
      // On phone the item sheet covers the Filters dialog here, so only desktop checks it.
      // A CSS locator is used because the open item sheet hides the page from role queries.
      if (!phone) await expect(page.locator('[role=tablist][aria-label="Search language"] [role=tab][data-state=active]')).toHaveText("Hanzi");
      await page.reload();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator(".vocab-row").first()).toBeFocused();
      await page.goto("/writing?character=%E4%BD%A0&return=%2Flessons%2F1%3Fview%3Dsource%23dc2-ec1-l01-s01");
      await expect(page.getByRole("link", { name: "Back to lesson" })).toBeVisible();
      await expect(page.locator(".writer-target svg")).toBeVisible();
      expect(errors).toEqual([]);
    } finally { await context.close(); }
  });
}

// Requests that pass through the service worker are not seen by page.route
// in WebKit; these tests exercise the app's own source cache.
test.use({ serviceWorkers: "block" });

test("chapter jump and configured HSK shortcuts retain complete level access", async ({ page }) => {
  await page.goto("/express/words");
  await page.getByRole("combobox", { name: "Jump to chapter" }).click();
  await page.getByRole("option", { name: /^Chapter 15 / }).click();
  await expect(page).toHaveURL(/\/express\/words\/dc2-ec1\/15$/);
  await expect(page.locator(".express-word-row").first()).toBeVisible();
  await page.goto("/express");
  await page.getByRole("link", { name: /^Specialized HSK topics/ }).click();
  await expect(page).toHaveURL(/\/express\/topics\/hsk-1-curated$/);
  await page.getByRole("link", { name: "All HSK levels", exact: true }).click();
  await expect(page).toHaveURL(/\/express\/topics$/);
  await expect(page.getByText("Upcoming", { exact: true })).toHaveCount(2);
  for (const published of [0, 2]) {
    await page.route(/\/api\/corpus\/express(\?.*)?$/u, async (route) => {
      const response = await route.fetch();
      const value = await response.json();
      value.data.courses.forEach((course: { status: string }, i: number) => { course.status = i < published ? "published" : "upcoming"; });
      await route.fulfill({ response, json: value });
    });
    await page.goto("/settings");
    await page.getByRole("button", { name: "Clear cached study content", exact: true }).click();
    await expect(page.getByText("Cached study content cleared. Your learning records were kept.")).toBeVisible();
    await page.goto("/express");
    await page.getByRole("link", { name: /^Specialized HSK topics/ }).click();
    await expect(page).toHaveURL(/\/express\/topics$/);
    await page.unroute(/\/api\/corpus\/express(\?.*)?$/u);
  }
});

test("whole first material fits above navigation with either speech fixture", async ({ browser, baseURL }) => {
  test.setTimeout(120000);
  const directory = "test-results/evidence/ui-remediation";
  await mkdir(directory, { recursive: true });
  const measurements = [];
  for (const width of [320, 390]) for (const available of [false, true]) {
    const context = await browser.newContext({ baseURL, viewport: { width, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    await context.addInitScript((ready) => {
      Object.defineProperty(window, "speechSynthesis", { value: {
        getVoices: () => ready ? [{ lang: "zh-CN", localService: true, name: "Fixture Mandarin" }] : [],
        speak() {}, cancel() {}, addEventListener() {}, removeEventListener() {},
      } });
    }, available);
    const page = await context.newPage();
    try {
      for (const [name, path, selector] of [
        ["chapter15", "/express/words/dc2-ec1/15", ".express-word-row:first-child .vocab-row"],
        ["essentials", "/express/topics/hsk-1-curated/essentials", "[data-study-item] .express-utterance .zh"],
      ]) {
        await page.goto(path);
        await expect(page.locator(selector).first()).toBeVisible();
        const audioNote = page.locator(".express-audio-note");
        if (available) await expect(audioNote).toHaveCount(0);
        else await expect(audioNote).toContainText("Unavailable");
        const item = await page.locator(selector).first().boundingBox();
        const nav = await page.locator(".bottom-nav").boundingBox();
        measurements.push({ name, path, width, height: 844, font: "regular", speech: available ? "available fixture" : "unavailable fixture", scroll: await page.evaluate(() => scrollY), item, nav });
        await page.screenshot({ path: `${directory}/${name}-${width}-${available ? "available" : "unavailable"}.png` });
        expect(item!.y + item!.height, `${name} ${width}, speech=${available}`).toBeLessThan(nav!.y);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
    } finally {
      await context.close();
      await writeFile(`${directory}/first-content.json`, JSON.stringify(measurements, null, 2));
    }
  }
});

test("short desktop rail supports keyboard traversal after long scrolling", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 400 } });
  const page = await context.newPage();
  try {
    for (const path of ["/lessons/15", "/express/words/dc2-ec1/15"]) {
      await page.goto(path);
      await expect(page.locator(path.startsWith("/lessons") ? ".reader" : ".express-word-row").first()).toBeVisible();
      await page.evaluate(() => scrollTo(0, 2200));
      const links = page.locator(".desktop-nav a");
      await links.first().focus();
      for (let i = 0; i < await links.count(); i++) {
        await expect(links.nth(i)).toBeFocused();
        const box = await links.nth(i).boundingBox();
        expect(box!.y).toBeGreaterThanOrEqual(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(401); // Allow subpixel scroll rounding.
        await page.keyboard.press("Tab");
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  } finally { await context.close(); }
});

test("long search restores scroll and lesson/Express practice retains context", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("/vocabulary?q=&kind=vocabulary&language=all");
  await expect(page.locator(".vocab-row")).toHaveCount(30);
  await page.locator(".vocab-row").nth(20).click();
  await expect(page).toHaveURL(/item=/);
  const searchURL = page.url();
  const position = await page.evaluate(() => scrollY);
  expect(position).toBeGreaterThan(500);
  await page.getByRole("dialog").getByRole("button", { name: /^Practice writing/ }).first().click();
  await expect(page.getByRole("button", { name: "Back to word" })).toBeVisible();
  await expect(page).toHaveURL(searchURL);
  await page.getByRole("button", { name: "Back to word" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect.poll(async () => Math.abs(await page.evaluate(() => scrollY) - position)).toBeLessThan(5);
  await page.keyboard.press("Escape");
  await expect(page.locator(".vocab-row").nth(20)).toBeFocused();

  await page.goto("/express/words/dc2-ec1/4?q=xuexi");
  await page.getByRole("button", { name: /^学习, .*open details$/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Practice writing 学" }).click();
  await expect(page.getByRole("button", { name: "Back to word" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/express\/words\/dc2-ec1\/4\?q=xuexi$/);
  await expect(page.locator(".express-word-row")).toHaveCount(1);
  await page.getByText("Find and filter").click();
  await page.getByRole("checkbox", { name: "Flagged only", exact: true }).click();
  await expect(page).toHaveURL(/flagged=1/);
  await page.reload();
  await expect(page.locator(".express-tools summary").first()).toContainText("Flagged only");

  await page.goto("/lessons/4?view=source");
  await page.getByRole("button", { name: "Full page", exact: true }).click();
  const row = page.locator(".vocab-row").first();
  await row.click();
  await page.getByRole("dialog").getByRole("button", { name: /^Practice writing/ }).first().click();
  await expect(page.getByRole("button", { name: "Back to word" })).toBeVisible();
  await expect(page).toHaveURL(/\/lessons\/4\?view=source/);
  await page.getByRole("button", { name: "Back to word" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Practice writing/ }).first()).toBeVisible();
});
