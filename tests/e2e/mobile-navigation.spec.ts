import { expect, test } from "@playwright/test";

test("five mobile tabs reach all seven activities and keep their parent selected", async ({ page }, testInfo) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(nav.getByRole("link")).toHaveText(["Home", "Learn", "Practice", "Review", "Search"]);
  await expect(page.locator('main a[href="/quiz"]')).toBeVisible();

  await nav.getByRole("link", { name: "Learn", exact: true }).click();
  await expect(page).toHaveTitle("Learn | EZ Chinese");
  await page.getByRole("navigation", { name: "Learn activities" }).getByRole("link", { name: /Textbook lessons/ }).click();
  await expect(page.getByRole("heading", { name: "Your lessons", exact: true })).toBeVisible();
  await expect(nav.locator('a[aria-current="page"]')).toHaveText("Learn");
  await nav.getByRole("link", { name: "Learn", exact: true }).click();
  await page.getByRole("navigation", { name: "Learn activities" }).getByRole("link", { name: /Express Learn/ }).click();
  // config.yaml serves the Express world at /express.
  await expect(page.locator(".express-world h1")).toBeVisible();
  await expect(nav.locator('a[aria-current="page"]')).toHaveText("Learn");

  await nav.getByRole("link", { name: "Practice", exact: true }).click();
  await expect(page).toHaveTitle("Practice | EZ Chinese");
  await page.getByRole("navigation", { name: "Practice activities" }).getByRole("link", { name: /Handwriting/ }).click();
  await expect(page.getByRole("button", { name: "Practice writing", exact: true })).toBeEnabled();
  await expect(nav.locator('a[aria-current="page"]')).toHaveText("Practice");
  await nav.getByRole("link", { name: "Practice", exact: true }).click();
  await expect(page.getByRole("link", { name: "Continue handwriting" })).toBeVisible();
  await page.getByRole("navigation", { name: "Practice activities" }).getByRole("link", { name: /Quiz/ }).click();
  await expect(page.getByRole("button", { name: "Start quiz" })).toBeVisible();
  await expect(nav.locator('a[aria-current="page"]')).toHaveText("Practice");
  const listen = page.getByRole("button", { name: /Listen and pick/ });
  await listen.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await listen.screenshot({ path: testInfo.outputPath("quiz-listen.png") });
  await page.reload();
  await expect(nav.locator('a[aria-current="page"]')).toHaveText("Practice");

  for (const [label, path] of [["Review", "/review"], ["Search", "/vocabulary"], ["Home", "/"]]) {
    await nav.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(nav.locator('a[aria-current="page"]')).toHaveText(label);
  }
});

test("hubs reflow on narrow phones and enlarged text, with direct desktop activities", async ({ page }, testInfo) => {
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/learn", "/practice"]) {
      await page.goto(route);
      await expect(page.locator("main h1")).toBeVisible();
      const activities = page.getByRole("navigation", { name: / activities$/ }).getByRole("link");
      for (const scale of [1, 2]) {
        if (scale === 2) await page.addStyleTag({ content: "html { font-size: 200% !important; } body { font-size: 32px !important; }" });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        for (const link of await activities.all()) {
          const bounds = await link.boundingBox();
          expect(bounds!.height).toBeGreaterThanOrEqual(44);
          expect(bounds!.x).toBeGreaterThanOrEqual(0);
          expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
        }
        if (width < 760) {
          const nav = page.getByRole("navigation", { name: "Mobile navigation" });
          await expect(nav.getByRole("link")).toHaveCount(5);
          // A fixed bar does not participate in scrollIntoView's visibility check.
          // At the end of the page, the content clearance must expose the last row.
          await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
          const last = await activities.last().boundingBox();
          const bar = await nav.boundingBox();
          expect(last!.y + last!.height).toBeLessThanOrEqual(bar!.y);
        } else {
          const rail = page.getByRole("navigation", { name: "Main navigation" });
          for (const path of ["/lessons", "/express", "/writing", "/quiz", "/vocabulary", "/settings"]) {
            await expect(rail.locator(`a[href="${path}"]`)).toBeVisible();
          }
        }
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        await page.screenshot({ path: testInfo.outputPath(`${route.slice(1)}-${width}-${scale * 100}.png`), fullPage: true });
      }
    }
  }
});
