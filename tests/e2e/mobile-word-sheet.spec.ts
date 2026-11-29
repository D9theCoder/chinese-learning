import { expect, test, type Locator, type Page } from "@playwright/test";

// The word sheet must never paint something and then take it away: not examples
// that are paged off a moment later, and not its content while it slides shut.
test.use({ serviceWorkers: "block" });

type Frame = { examples: number; title: string } | null;

/** Samples the sheet once per animation frame while `action` runs. */
async function framesDuring(page: Page, action: () => Promise<void>) {
  await page.evaluate(() => {
    const frames: unknown[] = [];
    const state = { frames, running: true };
    Object.assign(window, { sheetFrames: state });
    const sample = () => {
      const sheet = document.querySelector("[data-slot='sheet-content']");
      frames.push(sheet
        ? {
            examples: sheet.querySelectorAll(".vocab-example").length,
            title: sheet.querySelector("[data-slot='sheet-title']")?.textContent ?? "",
          }
        : null);
      if (state.running) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await action();
  return page.evaluate(() => {
    const state = (window as unknown as { sheetFrames: { frames: unknown[]; running: boolean } }).sheetFrames;
    state.running = false;
    return state.frames;
  }) as Promise<Frame[]>;
}

function takenAway(frames: Frame[]) {
  const shown = frames.filter((frame) => frame !== null);
  return shown.some((frame, index) => index > 0 && frame.examples < shown[index - 1].examples);
}

async function openAndClose(page: Page, row: Locator, close: string) {
  const open = await framesDuring(page, async () => {
    const examples = page.waitForResponse(/\/api\/corpus\/search\?.*kind=sentences/);
    await row.click();
    await examples;
    await page.waitForTimeout(500);
  });
  expect(open.some((frame) => frame !== null)).toBe(true);
  expect(takenAway(open)).toBe(false);
  const closing = await framesDuring(page, async () => {
    await page.getByRole("button", { name: close }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
  expect(closing.filter((frame) => frame !== null && !frame.title)).toEqual([]);
}

/** Examples arrive after the sheet is already open, the case that used to flicker. */
const lateExamples = (page: Page) =>
  page.route(/\/api\/corpus\/search\?.*kind=sentences/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 200));
    await route.continue();
  });

test("a search result's sheet never shows examples it then pages away", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await lateExamples(page);
  await page.goto("/vocabulary?q=study");
  await openAndClose(page, page.getByRole("button", { name: /^门, .*open details$/ }), "Close vocabulary");
});

test("the Express word sheet keeps its content until it has left", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await lateExamples(page);
  await page.goto("/express/words");
  await openAndClose(page, page.getByRole("button", { name: "Details for 好", exact: true }).first(), "Close details");
});
