import { expect, test } from "@playwright/test";

// Requests that pass through the service worker are not seen by page.route
// in WebKit; these tests exercise the app's own source cache.
test.use({ serviceWorkers: "block" });

test("cached search survives reload and clearing it preserves learner preferences", async ({ page }) => {
  await page.goto("/vocabulary?kind=vocabulary&q=nimen");
  await expect(page.getByRole("button", { name: /^你们, .*open details$/ })).toBeVisible();
  await page.route("**/api/corpus/search?**", (route) => route.abort());
  await page.reload();
  await expect(page.getByRole("button", { name: /^你们, .*open details$/ })).toBeVisible();
  await page.goto("/settings?section=reading");
  await page.getByRole("switch", { name: "Show pinyin", exact: true }).click();
  await expect(page.getByRole("switch", { name: "Show pinyin", exact: true })).not.toBeChecked();
  await page.goto("/settings?section=data");
  await page.getByRole("button", { name: "Clear cached study content", exact: true }).click();
  await expect(page.getByText("Cached study content cleared. Your learning records were kept.")).toBeVisible();
  await page.goto("/settings?section=reading");
  await expect(page.getByRole("switch", { name: "Show pinyin", exact: true })).not.toBeChecked();
  await page.goto("/vocabulary?kind=vocabulary&q=nimen");
  await expect(page.getByText("Search needs a connection. Reconnect and try again.")).toBeVisible();
});

test("cached Express collections survive a failed source connection", async ({ page }) => {
  await page.goto("/express/words/dc2-ec1/7");
  await expect(page.locator(".vocab-row")).toHaveCount(43);
  await page.route("**/api/corpus/express**", (route) => route.abort());
  await page.reload();
  await expect(page.locator(".vocab-row")).toHaveCount(43);
});
