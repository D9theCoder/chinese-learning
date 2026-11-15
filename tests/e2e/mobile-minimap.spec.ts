import { expect, test, type Page } from "@playwright/test";
import { isCancelledPrefetch } from "./support";

test("mobile map stays behind a circle, clears navigation, and supports keyboard dismissal and section focus", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => { if (!isCancelledPrefetch(error.message)) errors.push(error.message); });
  await page.goto("/lessons/1");
  const trigger = page.getByRole("button", { name: "Open section map" });
  const popup = page.getByRole("dialog", { name: "Lesson sections" });
  for (const width of [320, 390, 820]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.getByRole("navigation", { name: "Section quick navigation" })).toBeHidden();
    const button = (await trigger.boundingBox())!;
    expect(button.width).toBe(button.height);
    expect(button.width).toBeGreaterThanOrEqual(44);
    if (width < 760) {
      const bottomNav = (await page.locator(".bottom-nav").boundingBox())!;
      expect(button.y + button.height).toBeLessThan(bottomNav.y);
    }
    await trigger.click();
    await expect(popup).toBeVisible();
    const box = (await popup.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    await expect(popup.locator('[aria-current="location"]')).toBeFocused();
    expect(await popup.locator(".lesson-map-link").first().evaluate((link) => parseFloat(getComputedStyle(link).width))).toBe(44);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `/tmp/lesson-map-${width}.png` });
    await page.keyboard.press("Escape");
    await expect(popup).toBeHidden();
    await expect(trigger).toBeFocused();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await trigger.click();
  const link = popup.locator(".lesson-map-link").nth(2);
  const id = (await link.getAttribute("href"))!.slice(1);
  await link.click();
  await expect(popup).toBeHidden();
  await expect(page.locator(`[id="${id}"]`)).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`#${id}$`));
  await trigger.click();
  await page.locator(".reader-title-group").click();
  await expect(popup).toBeHidden();
  await trigger.click();
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(popup).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("desktop map is a compact sticky right sidebar without duplicate navigation or overflow", async ({ page }) => {
  await page.goto("/lessons/1");
  for (const width of [1100, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const map = page.getByRole("navigation", { name: "Section quick navigation" });
    await expect(map).toBeVisible();
    await expect(page.getByRole("button", { name: "Open section map" })).toBeHidden();
    await expect(page.getByRole("combobox")).toHaveCount(0);
    const article = (await page.locator(".reader").boundingBox())!;
    const sidebar = (await map.boundingBox())!;
    expect(sidebar.x).toBeGreaterThan(article.x + article.width);
    expect(sidebar.width).toBeLessThanOrEqual(252);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `/tmp/lesson-map-${width}.png` });
  }
  await page.evaluate(() => window.scrollTo(0, 1600));
  const sidebar = (await page.locator(".lesson-map-desktop > .lesson-map").boundingBox())!;
  expect(sidebar.y).toBeGreaterThanOrEqual(20);
  expect(sidebar.y).toBeLessThanOrEqual(28);
  await page.locator(".lesson-map-desktop .lesson-map-link").nth(3).click();
  const active = page.locator('.lesson-map-desktop .lesson-map-link[aria-current="location"]');
  await expect(active).toHaveCount(1);
  const id = (await active.getAttribute("href"))!.slice(1);
  await expect(page.locator(`[id="${id}"]`)).toBeFocused();
});

test("section jumps animate smoothly and stay instant under reduced motion", async ({ page, browser, baseURL }) => {
  const scrollBehavior = (target: Page) =>
    target.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);

  await page.goto("/lessons/1");
  await page.getByRole("button", { name: "Full page", exact: true }).click();
  const link = page.getByRole("button", { name: "Open section map" });
  await link.click();
  const popup = page.getByRole("dialog", { name: "Lesson sections" });
  const last = popup.locator(".lesson-map-link").last();
  const id = (await last.getAttribute("href"))!.slice(1);
  await expect.poll(() => scrollBehavior(page)).toBe("smooth");

  // Sample the jump itself: an instant jump yields a single position.
  const positions = await last.evaluate((element) => {
    if (element instanceof HTMLElement) element.click();
    return new Promise<number[]>((resolve) => {
      const seen: number[] = [];
      const start = performance.now();
      const step = () => {
        seen.push(Math.round(window.scrollY));
        if (performance.now() - start < 350) requestAnimationFrame(step);
        else resolve([...new Set(seen)]);
      };
      requestAnimationFrame(step);
    });
  });
  expect(positions.length).toBeGreaterThan(2);
  await expect(page.locator(`[id="${id}"]`)).toBeFocused();

  const reduced = await browser.newContext({ reducedMotion: "reduce", baseURL });
  const reducedPage = await reduced.newPage();
  await reducedPage.goto("/lessons/1");
  await expect.poll(() => scrollBehavior(reducedPage)).toBe("auto");
  await reduced.close();

  await page.goto("/lessons");
  await expect.poll(() => scrollBehavior(page)).toBe("auto");
});
