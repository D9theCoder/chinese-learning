import { expect, test, type Page, type BrowserContext } from "@playwright/test";
import { isCancelledPrefetch, searchFor } from "./support";
import { mkdir } from "node:fs/promises";

async function draw(page: Page, context: BrowserContext, character: string, wrong = false) {
  const geometry = await (await page.request.get(`/hanzi-data/${encodeURIComponent(character)}.json`)).json();
  const surface = page.locator(".writer-target svg");
  const feedback = page.locator(".practice-feedback");
  await surface.scrollIntoViewIfNeeded();
  // The writer attaches its pointer handlers after its first paint; strokes sent earlier are dropped.
  await expect(feedback).toContainText("Draw the first stroke.");
  const cdp = await context.newCDPSession(page);
  const frame = () => page.waitForTimeout(16);
  /** The surface's box, measured when the stroke is sent so a late layout shift cannot offset it. */
  async function measure() {
    await surface.scrollIntoViewIfNeeded();
    const box = await surface.boundingBox();
    if (!box) throw new Error("Writing surface missing");
    return box;
  }
  async function stroke(points: { x: number; y: number; id: number }[]) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [points[0]] });
    await frame();
    for (const point of points.slice(1)) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
      await frame();
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await frame();
  }
  if (wrong) {
    // A stroke that lands before the quiz is listening leaves the prompt unchanged, so repeat only then.
    await expect(async () => {
      const box = await measure();
      await stroke([{ x: box.x + 30, y: box.y + 30, id: 1 }, { x: box.x + box.width - 30, y: box.y + box.height - 30, id: 1 }]);
      await expect(feedback).toContainText("mistake", { timeout: 1500 });
    }).toPass({ timeout: 15000 });
  }
  for (const median of geometry.medians as number[][][]) {
    const box = await measure();
    const scale = (box.width - 48) / 1024;
    await stroke(median.map(([x, y]) => ({ x: box.x + 24 + x * scale, y: box.y + 24 + (900 - y) * scale, id: 1 })));
  }
  await cdp.detach();
  await expect(feedback).toContainText("Practice saved.");
}

test("search groups repeated words and keeps their original lesson links", async ({ page }) => {
  await page.goto("/vocabulary");
  await searchFor(page, "nimen");
  await expect(page.getByRole("button", { name: /^你们, .*open details$/ })).toHaveCount(1);
  await page.getByRole("button", { name: /^你们, .*open details$/ }).click();
  const occurrences = page.locator(".vocabulary-occurrences a");
  // A sheet too short for everything pages its content; the lessons are one tap away then.
  const openLessons = async () => {
    // Examples load after the sheet opens and can flip it to paged, so wait for them first.
    await expect(page.getByText("Examples", { exact: true }).first()).toBeVisible();
    const pager = page.getByRole("button", { name: "In your lessons", exact: true });
    if (await pager.count()) await pager.click();
  };
  await openLessons();
  await expect(occurrences).toHaveCount(2);
  for (const [index, lesson] of [1, 5].entries()) {
    await occurrences.nth(index).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe(`/lessons/${lesson}`);
    await expect(page.locator("[data-source-target] .zh").first()).toHaveText("你们");
    await expect(page.locator("[data-source-target]")).toBeInViewport();
    if (index === 0) {
      await page.goBack();
      await openLessons();
    }
  }
});

test("section study and flags survive reload and support quick return", async ({ page }) => {
  await page.goto("/lessons/1");
  const section = page.locator(".lesson-section").first();
  const id = await section.getAttribute("id");
  const trigger = page.getByRole("button", { name: "Open section map" });
  const map = page.getByRole("dialog", { name: "Lesson sections" });
  const jump = map.locator(`.lesson-map-link[href="#${id}"]`);
  await section.getByRole("button", { name: "Mark studied", exact: true }).click();
  await trigger.click();
  await expect(jump).toHaveAttribute("data-state", "perfect");
  await page.keyboard.press("Escape");
  await section.getByRole("button", { name: "Flag for later", exact: true }).click();
  await trigger.click();
  await expect(jump).toHaveClass(/study-flagged/);
  await page.reload();
  await trigger.click();
  await expect(jump).toHaveAttribute("aria-label", /Flagged · studied/);
  await map.getByRole("button", { name: /Flagged only/ }).click();
  await expect(map.locator(".lesson-map-link")).toHaveCount(1);
  await jump.click();
  await expect(page).toHaveURL(new RegExp(`#${id}$`));
  await page.goto("/lessons");
  await expect(page.getByRole("heading", { name: "HSK 1", exact: true })).toBeVisible();
  const lockedHsk4 = page.getByLabel("HSK 4: locked, coming later");
  await expect(lockedHsk4).toBeVisible();
  await expect(lockedHsk4).not.toHaveAttribute("tabindex", "0");
  await expect(page.getByRole("link", { name: /HSK 4/ })).toHaveCount(0);
  await page.getByRole("navigation", { name: "HSK levels" }).getByRole("link", { name: "HSK 2" }).click();
  await expect(page.getByRole("heading", { name: "HSK 2", exact: true })).toBeVisible();
  await expect(page.locator('[data-lesson-row][href="/lessons/1"]')).toContainText("1 section studied");
  await expect(page.locator('[data-lesson-row][href="/lessons/1"]')).toContainText("1 flagged");
});

test("real strokes synchronize neutral, yellow, and green across all study surfaces", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "Uses Chromium CDP to synthesize touch strokes.");
  const errors: string[] = [];
  page.on("pageerror", (error) => { if (!isCancelledPrefetch(error.message)) errors.push(error.message); });
  await page.goto("/writing?character=你&source=dc2-ec1-l01-v001");
  await expect(page.getByRole("button", { name: "Practice writing", exact: true })).toBeEnabled();
  // Not started is a quiet zero: no mark at all.
  await expect(page.locator(".writing-summary .writing-status")).toHaveCount(0);
  await page.getByRole("button", { name: "Flag 你", exact: true }).click();
  await page.getByRole("button", { name: "Choose a source character" }).click();
  await page.getByRole("button", { name: "Flagged only", exact: true }).click();
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.getByRole("option", { name: "你", exact: true }).click();
  const lesson = await context.newPage();
  await lesson.goto("/lessons/1#dc2-ec1-l01-s03");
  const lessonWord = lesson.getByRole("button", { name: /^你, .*open details$/ });
  await expect(lessonWord.locator(".writing-cue")).toHaveCount(0);
  await page.getByRole("button", { name: "Practice writing", exact: true }).click();
  await draw(page, context, "你", true);
  await expect(page.locator(".writing-summary .writing-status")).toHaveAttribute("data-writing", "practiced");
  await expect(lessonWord.locator(".writing-cue")).toHaveAttribute("data-writing", "practiced");
  // The inline cue carries state ink only; a filled box would show behind the mark.
  await expect(lessonWord.locator(".writing-cue")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.getByRole("button", { name: "Restart practice", exact: true }).click();
  await draw(page, context, "你");
  await expect(page.locator(".writing-summary .writing-status")).toHaveAttribute("data-writing", "perfect");
  await expect(lessonWord.locator(".writing-cue")).toHaveAttribute("data-writing", "perfect");
  // An interrupted repeat must not erase the last finished attempt.
  await page.getByRole("button", { name: "Restart practice", exact: true }).click();
  await page.goto("/express/words/dc2-ec1/1");
  const word = page.getByRole("button", { name: /^你, .*open details$/ });
  await expect(word.locator(".writing-cue")).toHaveAttribute("data-writing", "perfect");
  await page.getByRole("button", { name: "Flag 你", exact: true }).click();
  await page.getByText("Find and filter").click();
  await page.getByRole("checkbox", { name: "Flagged only" }).click();
  await expect(page.locator(".vocab-row")).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole("button", { name: "Unflag 你", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/writing?character=你&source=dc2-ec1-l01-v001");
  await page.getByRole("button", { name: "Choose a source character" }).click();
  await expect(page.getByRole("option", { name: "你", exact: true })).toHaveAttribute("data-state", "perfect");
  await mkdir(".impeccable/review/study-progress", { recursive: true });
  await page.screenshot({ path: ".impeccable/review/study-progress/mobile-picker.png" });
  await lesson.close();
  expect(errors).toEqual([]);
});
