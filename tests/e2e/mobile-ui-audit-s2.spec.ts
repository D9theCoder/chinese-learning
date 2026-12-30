import { expect, test } from "@playwright/test";

// UI audit 2026-11-18, lane S2: layout, overlap and zoom.

test("B4: at 200% text the tab bar keeps one row and the header title clears its buttons", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = "html { font-size: 32px !important; }";
      document.head.appendChild(style);
    });
  });
  await page.goto("/lessons");
  const tops = await page.locator(".bottom-nav a").evaluateAll((links) => links.map((link) => Math.round(link.getBoundingClientRect().top)));
  expect(tops).toHaveLength(5);
  expect(new Set(tops).size).toBe(1);
  const boxes = await page.evaluate(() => {
    const rect = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
    return {
      wordmark: rect("header .brand"),
      search: rect("header .header-search-link"),
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
  expect(boxes.wordmark && boxes.search && boxes.wordmark.right <= boxes.search.left).toBe(true);
  expect(boxes.scrollWidth).toBeLessThanOrEqual(390);
});

test("B2: the vocabulary sheet fits a short phone without scrolling and has soft corners", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 667 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/vocabulary?q=工作&kind=vocabulary&language=hanzi");
  await page.getByRole("button", { name: /^工作, .*open details$/ }).first().click();
  const sheet = page.locator(".vocabulary-sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Add to vocabulary review" })).toBeVisible();
  const measured = await sheet.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      scrollHeight: node.scrollHeight,
      clientHeight: node.clientHeight,
      radius: style.borderTopLeftRadius,
      zIndex: style.zIndex,
      overlayZ: getComputedStyle(document.querySelector('[data-slot="sheet-overlay"]')!).zIndex,
    };
  });
  expect(measured.scrollHeight).toBeLessThanOrEqual(measured.clientHeight + 1);
  expect(measured.radius).toBe("16px");
  expect(Number(measured.zIndex)).toBeGreaterThan(Number(measured.overlayZ));
});

test("B3: the desktop word sheet is a content-sized panel, not a banner", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/express/words");
  await page.getByRole("button", { name: /^Details for/ }).first().click();
  const sheet = page.locator('[data-slot="sheet-content"]');
  await expect(sheet).toBeVisible();
  const box = await sheet.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(520);
  expect(box!.x).toBeGreaterThan(205);
  expect(await sheet.evaluate((node) => node.scrollHeight <= node.clientHeight + 1)).toBe(true);
});

test("C1: the Express filters button is a 44px target", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/express/words");
  const box = await page.getByRole("button", { name: "Filters" }).boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
});

test("B9: the reader pager stays in view on a long slide", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/lessons/1");
  const next = page.getByRole("button", { name: "Next" });
  await expect(next).toBeVisible();
  const bottoms = await page.evaluate(() => ({
    next: [...document.querySelectorAll("button")].find((button) => button.textContent?.trim() === "Next")!.getBoundingClientRect().bottom,
    nav: document.querySelector(".bottom-nav")!.getBoundingClientRect().top,
  }));
  expect(bottoms.next).toBeLessThanOrEqual(bottoms.nav);
});

test("B1: Ge-chan rests as a one-line peek and docks in the rail on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const note = page.locator(".fun-fact-note");
  await expect(note).toBeVisible({ timeout: 8000 });
  const box = await note.boundingBox();
  expect(box!.height).toBeLessThanOrEqual(64);
  expect(box!.x + box!.width).toBeLessThanOrEqual(205);
  expect(await note.evaluate((node) => getComputedStyle(node).boxShadow)).toBe("none");
});

test("Home on a phone: Ge-chan's note never covers the copybook", async ({ page }) => {
  await page.goto("/");
  const note = page.locator(".fun-fact-note");
  await expect(note).toBeAttached({ timeout: 8000 });
  const [noteTop, copybookEnd] = await page.evaluate(() => [
    document.querySelector(".fun-fact-float")!.getBoundingClientRect().top,
    document.querySelector(".copybook")!.getBoundingClientRect().bottom,
  ]);
  expect(noteTop).toBeGreaterThanOrEqual(copybookEnd);
});

test("Home on a phone: Ge-chan's note keeps its size when focused", async ({ page }) => {
  await page.goto("/");
  const note = page.locator(".fun-fact-float");
  await expect(note).toBeAttached({ timeout: 8000 });
  const height = () => note.evaluate((node) => (node as HTMLElement).offsetHeight);
  const resting = await height();
  await note.locator(".fun-fact-toggle").focus();
  expect(await height()).toBe(resting);
});
