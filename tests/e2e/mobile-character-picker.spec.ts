import { test, expect, type Page } from "@playwright/test";
import { expectRevealed, isCancelledPrefetch } from "./support";
import { mkdir } from "node:fs/promises";

async function inspectGrid(page: Page) {
  const grid = page.getByRole("listbox", { name: "Source characters" });
  const boxes = await grid.getByRole("option").evaluateAll((options) =>
    options.slice(0, 8).map((option) => {
      const { x, y, width, height } = option.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
  expect(boxes).toHaveLength(8);
  expect(new Set(boxes.slice(0, 4).map((box) => box.y)).size).toBe(1);
  expect(boxes[4].y).toBeGreaterThan(boxes[0].y);
  for (const box of boxes) { expect(box.width).toBeGreaterThanOrEqual(44); expect(box.height).toBeGreaterThanOrEqual(44); }
  const popup = await page.getByRole("dialog", { name: "Choose a source character" }).boundingBox();
  expect(popup!.x).toBeGreaterThanOrEqual(0);
  expect(popup!.x + popup!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(popup!.y).toBeGreaterThanOrEqual(0);
  expect(popup!.y + popup!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
}

test("four-column picker searches source words and filters by lesson on phone and desktop", async ({ page, browser, baseURL }) => {
  // Fifteen lesson filters on two viewports outlast the default timeout in WebKit.
  test.slow();
  await mkdir(".impeccable/review/character-picker", { recursive: true });
  const errors: string[] = [];
  page.on("pageerror", (error) => { if (!isCancelledPrefetch(error.message)) errors.push(error.message); });
  await page.goto("/writing?character=习&source=dc2-ec1-l04-v003");
  await expectRevealed(page);
  const trigger = page.getByRole("button", { name: "Choose a source character", exact: true });
  await expect(trigger).toHaveText("习");
  const navBoxes = await page.locator(".practice-nav > button, #writing-character").evaluateAll((buttons) =>
    buttons.map((button) => ({
      height: button.getBoundingClientRect().height,
      bottom: button.getBoundingClientRect().bottom,
      borderWidth: getComputedStyle(button).borderTopWidth,
      borderColor: getComputedStyle(button).borderTopColor,
      radius: getComputedStyle(button).borderTopLeftRadius,
    })),
  );
  expect(navBoxes).toHaveLength(3);
  for (const box of navBoxes) {
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.bottom).toBe(navBoxes[0].bottom);
    expect(box.borderWidth).toBe(navBoxes[0].borderWidth);
    expect(box.borderColor).toBe(navBoxes[0].borderColor);
    expect(box.radius).toBe(navBoxes[0].radius);
  }
  await trigger.click();
  const search = page.getByRole("searchbox", { name: "Search characters" });
  // Touch devices must not open the virtual keyboard just by opening the picker.
  await expect(page.getByRole("heading", { name: "Find a character" })).toBeFocused();
  await expect(search).not.toBeFocused();
  const filter = page.getByRole("button", { name: "Filter by lesson", exact: true });
  await expect(filter).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("button", { name: "Flagged only", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("combobox", { name: "Lesson", exact: true })).toHaveCount(0);
  await inspectGrid(page);
  await page.screenshot({ path: ".impeccable/review/character-picker/phone.png" });
  for (const term of ["xuexi", "xuéxí", "study", "学习"]) {
    await search.fill(term);
    await expect(page.getByRole("option", { name: "习", exact: true })).toBeVisible();
  }
  await search.fill("no-matching-term");
  await expect(page.getByText("No matching characters. Try another term or turn off the lesson filter.")).toBeVisible();
  await search.fill("");
  await filter.click();
  const lesson = page.getByRole("combobox", { name: "Lesson", exact: true });
  const inventory = (await (await page.request.get("/api/corpus/characters")).json()).data;
  const filters = [
    ...Array.from({ length: 15 }, (_, index) => ({ name: `HSK 1 · Lesson ${index + 1}`, id: `dc2-ec1-l${String(index + 1).padStart(2, "0")}` })),
    { name: "HSK 2 · Lesson 1", id: "hsk2-course-l01" },
    { name: "HSK 3 · Lesson 18", id: "hsk3-course-l18" },
  ];
  for (const { name, id } of filters) {
    await lesson.click();
    await page.getByRole("option", { name, exact: true }).click();
    await expect(lesson).toBeFocused();
    const expected = inventory.filter((entry: { sources: { id: string }[] }) => entry.sources.some((source) => source.id.startsWith(`${id}-`)));
    // The redundant "N characters · Lesson N" status is hidden while lesson-filtered.
    await expect(page.locator(".character-picker-count")).toHaveCount(0);
    await expect(page.getByRole("option").first()).toHaveAttribute("aria-setsize", String(expected.length));
    // Reach both ends of the complete filtered result, not just mounted rows.
    await search.press("ArrowDown");
    await expect(page.getByRole("option").first()).toBeFocused();
    await page.keyboard.press("End");
    await expect(page.getByRole("option").last()).toBeFocused();
  }
  await lesson.click();
  await page.getByRole("option", { name: "HSK 1 · Lesson 4", exact: true }).click();
  await search.fill("xuexi");
  await page.getByRole("option", { name: "学", exact: true }).click();
  await expect(trigger).toHaveText("学");
  await expect(trigger).toBeFocused();
  await expect(page).toHaveURL(/character=%E5%AD%A6&source=dc2-ec1-l04-v003$/);
  await expect(page.getByText("学习", { exact: true })).toBeVisible();
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  expect(errors).toEqual([]);

  const desktop = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce", hasTouch: false, isMobile: false });
  await desktop.goto(`${baseURL}/writing`);
  await expectRevealed(desktop);
  const desktopTrigger = desktop.getByRole("button", { name: "Choose a source character", exact: true });
  await desktopTrigger.click();
  await expect(desktop.getByRole("searchbox", { name: "Search characters" })).toBeFocused();
  await inspectGrid(desktop);
  await desktop.screenshot({ path: ".impeccable/review/character-picker/desktop.png" });
  await desktop.getByRole("searchbox", { name: "Search characters" }).press("ArrowDown");
  await expect(desktop.getByRole("option").nth(0)).toBeFocused();
  await desktop.keyboard.press("ArrowRight");
  await expect(desktop.getByRole("option").nth(1)).toBeFocused();
  await desktop.keyboard.press("ArrowDown");
  await expect(desktop.getByRole("option").nth(5)).toBeFocused();
  await desktop.keyboard.press("End");
  await expect(desktop.getByRole("option").last()).toBeFocused();
  await desktop.keyboard.press("Enter");
  await expect(desktopTrigger).toBeFocused();
  await desktop.close();

  await page.setViewportSize({ width: 320, height: 740 });
  await trigger.click();
  await page.getByRole("button", { name: "Filter by lesson", exact: true }).click();
  await inspectGrid(page);
  await page.screenshot({ path: ".impeccable/review/character-picker/narrow-phone.png" });
});
