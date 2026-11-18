import { expect, test } from "@playwright/test";
import { openReaderView } from "./support";

// From 1040px search docks the detail beside the results instead of a sheet.
for (const width of [390, 900]) {
  test(`vocabulary content and backdrop leave together at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/vocabulary?q=学习&kind=vocabulary&language=hanzi");
    const trigger = page.getByRole("button", { name: /^学习, .*open details$/ });
    await trigger.click();
    const sheet = page.locator(".vocabulary-sheet");
    await sheet.evaluate(async (node) => {
      await Promise.all(node.getAnimations().map((animation) => animation.finished));
    });
    const before = await sheet.evaluate((node) => ({ text: node.textContent, height: node.getBoundingClientRect().height }));
    // Freeze the real CSS exit at its start, so intermediate-state assertions
    // don't depend on the test runner winning a race against a short animation.
    await sheet.evaluate((node) => {
      const observer = new MutationObserver(() => {
        if (node.getAttribute("data-state") !== "closed") return;
        for (const element of [node, document.querySelector('[data-slot="sheet-overlay"]')]) {
          element?.getAnimations().forEach((animation) => animation.pause());
        }
        observer.disconnect();
      });
      observer.observe(node, { attributes: true, attributeFilter: ["data-state"] });
    });
    await page.getByRole("button", { name: "Close vocabulary" }).click();
    await expect(sheet).toHaveAttribute("data-state", "closed");
    for (const fraction of [0, 0.5, 0.95]) {
      const sample = await sheet.evaluate((node, progress) => {
        const overlay = document.querySelector('[data-slot="sheet-overlay"]')!;
        for (const element of [node, overlay]) {
          for (const animation of element.getAnimations()) {
            animation.currentTime = Number(animation.effect!.getTiming().duration) * progress;
          }
        }
        return {
          text: node.textContent,
          title: node.querySelector('[data-slot="sheet-title"]')?.textContent,
          height: node.getBoundingClientRect().height,
          opacity: Number(getComputedStyle(node).opacity),
          backdropOpacity: Number(getComputedStyle(overlay).opacity),
        };
      }, fraction);
      expect(sample.title).toBe("学习");
      expect(sample.text).toBe(before.text);
      expect(sample.height).toBeCloseTo(before.height, 1);
      expect(sample.opacity).toBeCloseTo(sample.backdropOpacity, 2);
      if (fraction === 0.95) expect(sample.opacity).toBeLessThan(0.2);
    }
    await sheet.evaluate((node) => {
      for (const element of [node, document.querySelector('[data-slot="sheet-overlay"]')]) {
        element?.getAnimations().forEach((animation) => animation.play());
      }
    });
    await expect(sheet).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await trigger.click();
    await expect(page.getByRole("heading", { name: "学习", exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const closeWith of ["escape", "button"] as const) {
      await trigger.click();
      await expect(page.getByRole("dialog")).toBeVisible();
      if (closeWith === "escape") await page.keyboard.press("Escape");
      else await page.getByRole("button", { name: "Close vocabulary" }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 5000 });
      await expect(trigger).toBeFocused();
    }
    // Escape pressed while the entrance animation is still running must close
    // too; Radix's own document listener misses that mount window.
    await trigger.click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 5000 });
    await expect(trigger).toBeFocused();
  });
}

test("reader view menu keeps focus and enlarged-text map jumps clear the header", async ({ page }) => {
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/lessons/6");
    const menu = await openReaderView(page);
    const fullPage = menu.getByRole("button", { name: "Full page", exact: true });
    const paged = menu.getByRole("button", { name: "Paged", exact: true });
    await fullPage.focus();
    await page.keyboard.press("Enter");
    await expect(fullPage).toHaveAttribute("aria-pressed", "true");
    await expect(fullPage).toBeFocused();
    await paged.focus();
    await page.keyboard.press("Enter");
    await expect(paged).toHaveAttribute("aria-pressed", "true");
    await expect(paged).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(page.getByRole("button", { name: "View", exact: true })).toBeFocused();
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "32px";
      document.body.style.fontSize = "32px";
    });
    if (width < 1100) await page.getByRole("button", { name: "Open section map" }).click();
    const scope = width < 1100 ? page.getByRole("dialog", { name: "Lesson sections" }) : page.locator(".lesson-map-desktop");
    const link = scope.locator(".lesson-map-link").nth(1);
    const href = await link.getAttribute("href");
    await link.click();
    const section = page.locator(`[id="${href!.slice(1)}"]`);
    await expect(section).toBeFocused();
    await expect.poll(async () => {
      const heading = await section.locator("h2").boundingBox();
      return heading!.y >= 0;
    }).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("picker keeps offscreen keyboard focus and reaches the entire source inventory", async ({ page }) => {
  await page.goto("/writing");
  const inventory: { character: string }[] = (await (await page.request.get("/api/corpus/characters")).json()).data;
  const trigger = page.getByRole("button", { name: "Choose a source character", exact: true });
  await expect(trigger).toBeEnabled();
  await trigger.click();
  const search = page.getByRole("searchbox", { name: "Search characters" });
  const first = page.getByRole("option", { name: inventory[0].character, exact: true });
  const last = page.getByRole("option", { name: inventory.at(-1)!.character, exact: true });
  await search.press("ArrowDown");
  await expect(first).toBeFocused();
  await page.getByRole("listbox", { name: "Source characters" }).evaluate((node) => { node.scrollTop = node.scrollHeight; });
  await expect(last).toBeInViewport();
  await expect(first).toBeFocused();
  await page.keyboard.press("End");
  await expect(last).toBeFocused();
  await expect(last).toHaveAttribute("aria-posinset", String(inventory.length));
  await expect(last).toHaveAttribute("aria-setsize", String(inventory.length));
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("option", { name: inventory.at(-2)!.character, exact: true })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(first).toBeFocused();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveText(inventory.at(-1)!.character);
  await expect(trigger).toBeFocused();
});

test("settings open one section at a time on a phone and keep it in the URL", async ({ page }) => {
  await page.goto("/settings");
  const list = page.getByRole("navigation", { name: "Settings sections" });
  await expect(list.getByRole("link")).toHaveCount(5);
  await expect(page.getByRole("heading", { level: 2, name: "Study" })).toBeHidden();
  await list.getByRole("link", { name: "Study" }).click();
  await expect(page).toHaveURL(/\/settings\?section=study$/);
  await expect(page.getByRole("heading", { level: 2, name: "Study" })).toBeFocused();
  await expect(page.getByRole("heading", { level: 2, name: "Reading" })).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { level: 2, name: "Study" })).toBeVisible();
  await page.getByRole("link", { name: "All settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(list.getByRole("link", { name: "Study" })).toBeFocused();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 2, name: "Study" })).toBeVisible();
});

test("settings show every section on desktop without a list", async ({ browser, baseURL }) => {
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await desktop.goto(`${baseURL}/settings`);
  await expect(desktop.getByRole("navigation", { name: "Settings sections" })).toBeHidden();
  for (const name of ["Reading", "Study", "Sound", "Appearance", "Data"])
    await expect(desktop.getByRole("heading", { level: 2, name })).toBeVisible();
  await desktop.close();
});
