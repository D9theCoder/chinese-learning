import { expect, test } from "@playwright/test";
import { expectRevealed, setReaderLayout } from "./support";

test("late fragment resolution highlights exact words and sentences and reveals optional sections", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  for (const id of ["dc2-ec1-l01-v001", "dc2-ec1-l01-t001"]) {
    for (const url of [`/lessons/1?view=source#source-${id}`, `/lessons/1#source-${id}`]) {
      await page.goto(url);
      await expectRevealed(page);
      const target = page.locator(`[id="source-${id}"]`);
      await expect(target).toHaveAttribute("data-source-target", "");
      await expect(target).toBeVisible();
      await expect.poll(() => target.evaluate((node) => node.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
      await expect.poll(() => target.evaluate((node) => node.getBoundingClientRect().top)).toBeLessThan(250);
      await expect(target.locator(".zh").first()).toHaveCSS("background-color", "rgb(247, 227, 160)");
    }
  }
  await page.goto("/lessons/7#dc2-ec1-l07-s10");
  await expectRevealed(page);
  await expect(page.locator("#dc2-ec1-l07-s10")).toBeVisible();
  await expect(page.locator("#dc2-ec1-l07-s10")).toBeInViewport();
  await setReaderLayout(page, "Full page");
  await expect(page.locator("#dc2-ec1-l07-s10")).toBeInViewport();
  expect(errors.filter((error) => /hydrat|didn't match/i.test(error))).toEqual([]);
});

test("search submissions avoid server navigation and never refetch the previous term", async ({ page }) => {
  // Without the on-device index every search goes to the server.
  await page.route("**/api/corpus/search/index*", (route) => route.abort());
  await page.goto("/vocabulary");
  await expectRevealed(page);
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    // The tabs load ahead too; a server navigation for a search would carry its term.
    const navigation = url.searchParams.has("_rsc") && url.searchParams.has("q");
    if (url.pathname === "/api/corpus/search" || navigation) requests.push(url.pathname + url.search);
  });
  for (const term of ["study", "hello"]) {
    const response = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/corpus/search" && new URL(response.url()).searchParams.get("q") === term);
    await page.locator("#search-query").fill(term);
    await page.locator("#search-query").press("Enter");
    await response;
    await expect(page.locator(".search-count")).toBeVisible();
  }
  expect(requests.map((url) => new URL(url, "http://test").searchParams.get("q"))).toEqual(["study", "hello"]);
  await page.goBack();
  await expect(page.locator("#search-query")).toHaveValue("study");
  await page.goForward();
  await expect(page.locator("#search-query")).toHaveValue("hello");
});
