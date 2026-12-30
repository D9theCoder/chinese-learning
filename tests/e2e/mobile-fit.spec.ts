import { expect, test, type Locator, type Page } from "@playwright/test";

const quizLink = (mode: string) => `/quiz/play?mode=${mode}&difficulty=easy&chapters=1&length=10&lives=5&seed=abcd1234`;

/** Where the bottom bar starts: anything below it needs a scroll. */
const fold = (page: Page) => page.evaluate(() => document.querySelector(".bottom-nav")!.getBoundingClientRect().top);
const bottom = async (locator: Locator) => {
  const box = await locator.boundingBox();
  return box!.y + box!.height;
};

test.use({ viewport: { width: 390, height: 844 } });

for (const mode of ["fill", "choice", "listen", "match", "scramble", "tone"]) {
  test(`quiz ${mode}: one question card that holds all its text`, async ({ page }) => {
    await page.goto(quizLink(mode));
    await expect(page.locator("#quiz-question").first()).toBeVisible();
    // Any change draws the stage again, which is when a repeated card appeared.
    await page.getByRole("button", { name: /^Shield:/ }).click();
    await expect(page.getByRole("img", { name: /shield raised/ })).toBeVisible();
    await expect(page.locator(".quiz-paper")).toHaveCount(1);
    const spill = await page.locator(".quiz-paper").evaluate((card) => {
      const box = card.getBoundingClientRect();
      return Math.max(0, ...[...card.querySelectorAll("h2, p, button")].filter((node) => node.checkVisibility() && !node.closest("details:not([open]) > :not(summary)")).map((node) => {
        const inner = node.getBoundingClientRect();
        return Math.max(box.top - inner.top, inner.bottom - box.bottom);
      }));
    });
    expect(spill).toBeLessThanOrEqual(0);
  });
}

test("pair lanterns print pinyin that can be read", async ({ page }) => {
  await page.goto(quizLink("match"));
  const pinyin = page.locator(".quiz-match .pinyin").first();
  await expect(pinyin).toBeVisible();
  const [text, paper] = await pinyin.evaluate((node) => {
    const luminance = (color: string) => {
      const [r, g, b] = color.match(/[\d.]+/g)!.slice(0, 3).map((part) => {
        const value = Number(part) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return [luminance(getComputedStyle(node).color), luminance(getComputedStyle(node.closest("button")!).backgroundColor)];
  });
  expect((Math.max(text, paper) + 0.05) / (Math.min(text, paper) + 0.05)).toBeGreaterThanOrEqual(4.5);
});

test("a phone shows the review card and its answers without scrolling", async ({ page }) => {
  await page.goto("/lessons/1");
  const studied = page.locator("#dc2-ec1-l01-s01").getByRole("button", { name: "Mark studied", exact: true });
  await studied.click();
  await expect(studied).toHaveAttribute("aria-pressed", "true");
  await page.goto("/review");
  const options = page.locator(".review-card [data-slot='button']");
  await expect(page.locator(".review-front")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await bottom(page.locator(".review-sheet"))).toBeLessThan(await fold(page) * 0.75);
  expect(await bottom(options.last())).toBeLessThanOrEqual(await fold(page));
});

test("a phone shows both activities of Practice and Learn without scrolling", async ({ page }) => {
  for (const path of ["/practice", "/learn"]) {
    await page.goto(path);
    expect(await bottom(page.locator(".hub-entry").last())).toBeLessThanOrEqual(await fold(page));
  }
});

test("a phone lists one HSK level at a time, and the level buttons change it", async ({ page }) => {
  await page.goto("/lessons");
  const levels = page.locator(".lesson-level");
  await expect(levels).toHaveCount(3);
  await expect(page.locator(".lesson-level:visible")).toHaveCount(1);
  await page.getByRole("navigation", { name: "HSK levels" }).getByRole("link", { name: "HSK 2" }).click();
  await expect(levels.nth(1)).toBeVisible();
  await expect(levels.nth(0)).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator(".lesson-level:visible")).toHaveCount(3);
});

test("Home on a phone opens on part of the copybook and can show it all", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".copybook-lesson:visible")).toHaveCount(3);
  await page.getByRole("button", { name: "Show all 15 lessons" }).click();
  await expect(page.locator(".copybook-lesson:visible")).toHaveCount(15);
});

test("a lesson text starts in the top third of a phone after the first slide", async ({ page }) => {
  await page.goto("/lessons/6");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Slide 2 of")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  const heading = await page.locator(".lesson-section:visible h2").first().boundingBox();
  expect(heading!.y).toBeLessThan(844 / 3 - 60);
});

for (const [width, height] of [[320, 640], [390, 844], [820, 1000], [1000, 1200], [1440, 1300]]) {
  test(`the lesson pager stays in one place on every slide at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/lessons/1");
    const pager = page.getByRole("navigation", { name: "Slide navigation" });
    const next = pager.getByRole("button", { name: "Next", exact: true });
    const total = Number(/of (\d+)/.exec((await pager.textContent()) ?? "")![1]);
    const floor = await page.evaluate(() => {
      const nav = document.querySelector(".bottom-nav")!;
      return nav.checkVisibility() ? nav.getBoundingClientRect().top : innerHeight;
    });
    await expect.poll(() => bottom(pager)).toBeCloseTo(floor, 0);
    const place = await next.boundingBox();
    const dock = await pager.boundingBox();
    for (let slide = 2; slide < total; slide += 1) {
      await next.click();
      await expect(pager).toContainText(`Slide ${slide} of ${total}`);
      expect(await next.boundingBox()).toEqual(place);
    }
    await next.click();
    await expect(pager).toContainText(`Slide ${total} of ${total}`);
    expect(await pager.boundingBox()).toEqual(dock);
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    const end = await bottom(page.locator(".reader .lesson-section:visible"));
    expect(end).toBeLessThanOrEqual((await pager.boundingBox())!.y);
    const map = page.getByRole("button", { name: "Open section map" });
    if (await map.isVisible()) {
      const button = (await map.boundingBox())!;
      expect(button.y).toBeGreaterThanOrEqual(dock!.y);
      expect(button.x).toBeGreaterThanOrEqual(place!.x + place!.width);
    }
  });
}
