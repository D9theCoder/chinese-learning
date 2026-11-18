import { test, expect } from "@playwright/test";
import { markArrivalSeen } from "./support";

// Specialized HSK topics were removed; their old addresses redirect to Express Learn.
for (const path of ["/express/topics", "/express/topics/hsk-1-curated", "/express/topics/hsk-1-curated/essentials"]) {
  test(`${path} redirects permanently to /express`, async ({ request, page, baseURL }) => {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(new URL(response.headers().location, baseURL).pathname).toBe("/express");
    await markArrivalSeen(page);
    await page.goto(path);
    await expect(page).toHaveURL(/\/express$/);
    // config.yaml serves the Express world at /express.
    await expect(page.locator("[data-world-screen] h1")).toBeVisible();
    await expect(page.getByRole("link", { name: /HSK topics/ })).toHaveCount(0);
  });
}

test("the topics API is gone", async ({ request }) => {
  for (const suffix of ["topics/hsk-1-curated", "topics/hsk-1-curated/essentials"])
    expect((await request.get(`/api/corpus/express/${suffix}`)).status()).toBe(404);
});
