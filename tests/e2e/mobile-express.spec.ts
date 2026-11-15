import { test, expect } from "@playwright/test";
import { isCancelledPrefetch, openReaderView, closeReaderView } from "./support";
import { mkdir } from "node:fs/promises";

test("Express private API preserves scope, paging, availability and source provenance", async ({ request }) => {
  const response = await request.get("/api/corpus/express");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("private, no-store");
  const overview = await response.json();
  expect(overview.data.coverage).toEqual({ words: 501, grammar: 54, unclassified: 0 });
  expect(overview.data.books[0].chapters).toHaveLength(15);
  expect(overview.express_revision).toMatch(/^[a-f0-9]{64}$/);
  const first = await (await request.get("/api/corpus/express/words?book=dc2-ec1&lesson=4&limit=2")).json();
  expect(first.data.entries).toHaveLength(2);
  expect(first.coverage.returned).toBe(2);
  const changed = await request.get(`/api/corpus/express/words?book=dc2-ec1&lesson=5&after=${first.data.next_cursor}`);
  expect(changed.status()).toBe(409);
  for (const suffix of ["words?book=dc2-ec1&lesson=99", "grammar/word/missing?book=dc2-ec1", "topics/unknown"])
    expect((await request.get(`/api/corpus/express/${suffix}`)).status()).toBe(404);
  expect((await request.get("/api/corpus/express/words?limit=101")).status()).toBe(400);
  const upcoming = await (await request.get("/api/corpus/express/topics/hsk-2-curated")).json();
  expect(upcoming.data.course.status).toBe("upcoming");
  expect(upcoming.data.topics).toEqual([]);
  const essentials = await (await request.get("/api/corpus/express/topics/hsk-1-curated/essentials")).json();
  expect(essentials.data.entries).toHaveLength(40);
  expect(essentials.data.entries[0].english.provenance).toBe("learning_aid");
  expect(essentials.data.entries[0].record.translation ?? null).toBeNull();
});

test("Express navigation, chapter controls, source details and curated topics work on a phone", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => { if (!isCancelledPrefetch(error.message)) errors.push(error.message); });
  await page.goto("/express");
  await expect(page.getByRole("heading", { name: "Express Learn", exact: true })).toBeVisible();
  await expect(page.locator(".bottom-nav a")).toHaveCount(5);
  await page.getByRole("link", { name: /^Word list/ }).click();
  await expect(page.locator(".express-menu-row")).toHaveCount(15);
  await page.getByRole("link", { name: /^Chapter 4 / }).click();
  await expect(page.getByRole("heading", { name: "Chapter 4", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^学习, .*open details$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Device pronunciation: 学习", exact: true })).toBeVisible();
  await page.getByText("Find and filter").click();
  await page.getByRole("textbox", { name: "Find in this chapter" }).fill("no-such-source-word");
  await page.getByRole("button", { name: "Search this collection" }).click();
  await expect(page.getByRole("heading", { name: "No matching entries" })).toBeVisible();
  await page.getByRole("button", { name: "Clear search", exact: true }).click();
  await expect(page.getByRole("button", { name: /^学习, .*open details$/ })).toBeVisible();
  await page.getByRole("button", { name: /^学习, .*open details$/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /^学习, .*open details$/ })).toBeFocused();
  // The disclosure stays open when query state changes and the sheet closes.
  await page.getByRole("textbox", { name: "Find in this chapter" }).fill("xuexi");
  await page.getByRole("button", { name: "Search this collection" }).click();
  await expect(page).toHaveURL(/q=xuexi/);
  await expect(page.locator(".express-word-row")).toHaveCount(1);
  await page.goto("/express/grammar/sentence?book=dc2-ec1&lesson=4");
  await page.getByRole("link", { name: /动词谓语句的一般语序/ }).click();
  await expect(page.getByText("The word order of a sentence with a verbal predicate is mostly S+V+O.", { exact: true })).toBeVisible();
  const source = page.getByRole("link", { name: "See in lesson", exact: true }).first();
  expect(await source.getAttribute("href")).toContain("view=source#");
  await source.click();
  await expect(page).toHaveURL(/\/lessons\/4\?view=source#source-dc2-ec1-l04-g01/);
  await expect((await openReaderView(page)).getByRole("button", { name: "Paged", exact: true })).toHaveAttribute("aria-pressed", "true");
  await closeReaderView(page);
  await expect(page.locator("[data-source-target]")).toBeVisible();
  await page.goto("/settings");
  await page.getByRole("checkbox", { name: "Show English meanings and explanations" }).click();
  await expect(page.getByRole("checkbox", { name: "Show English meanings and explanations" })).not.toBeChecked();
  await page.goto("/express/grammar/sentence/dc2-ec1-l04-g01?book=dc2-ec1");
  await expect(page.getByRole("heading", { name: "动词谓语句的一般语序", exact: true })).toHaveAttribute("lang", "zh-Hans");
  await expect(page.getByText("The word order of a sentence with a verbal predicate is mostly S+V+O.", { exact: true })).toBeHidden();
  for (const node of await page.getByText("Word order of a sentence with a verbal predicate (S+V+O)", { exact: true }).all()) {
    await expect(node).toBeHidden();
  }
  await page.goto("/express/grammar/word/dc2-ec1-l01-g01?book=dc2-ec1");
  await expect(page.locator(".express-grammar-detail").getByText("Nín hǎo!", { exact: true })).toBeVisible();
  await expect(page.getByText("Device pronunciation", { exact: true })).toHaveCount(0);
  await page.goto("/express/topics");
  await expect(page.getByText("Upcoming", { exact: true })).toHaveCount(2);
  await page.getByRole("link", { name: /^HSK 1 / }).click();
  await expect(page.locator('main a[href^="/express/topics/hsk-1-curated/"]')).toHaveCount(13);
  await page.getByRole("link", { name: /40 Essential Sentences/ }).click();
  await expect(page.getByText("40 sentences", { exact: true })).toBeVisible();
  await expect(page.getByText("Entry 1 of 40", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "List view", exact: true }).click();
  await expect(page.locator(".express-sentence")).toHaveCount(40);
  await expect(page.locator('.bottom-nav a[href="/learn"]')).toHaveAttribute("aria-current", "page");
  // Search is reached from the header, not from Express pages.
  await expect(page.getByRole("link", { name: "Search source", exact: true })).toHaveCount(0);
  await page.locator(".bottom-nav").getByRole("link", { name: "Search", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Search the textbook" })).toBeAttached();
  expect(errors).toEqual([]);
});

test("Express handles unavailable source, retries, and cancels explicit device speech on navigation", async ({ page }) => {
  await page.addInitScript(() => {
    const voices = [{ lang: "zh-CN", localService: true, name: "Test local Mandarin" }];
    const tracking = { spoken: [] as string[], cancelled: 0 };
    Object.assign(window, { expressSpeechTest: tracking });
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => voices,
      speak: (utterance: { text: string }) => tracking.spoken.push(utterance.text),
      cancel: () => tracking.cancelled++, addEventListener() {}, removeEventListener() {},
    } });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class { text: string; constructor(value: string) { this.text = value; } } });
  });
  await page.route("**/api/corpus/express/words?*", (route) => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Unavailable" }) }));
  await page.goto("/express/words/dc2-ec1/4");
  await expect(page.locator('.study-alert[role="alert"]')).toContainText("source is unavailable");
  await page.unroute("**/api/corpus/express/words?*");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  const sound = page.getByRole("button", { name: "Device pronunciation: 学习", exact: true });
  await expect(sound).toBeEnabled();
  expect(await page.evaluate(() => (window as unknown as { expressSpeechTest: { spoken: string[] } }).expressSpeechTest.spoken)).toEqual([]);
  await sound.focus(); await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Stop pronunciation of 学习" })).toBeFocused();
  expect(await page.evaluate(() => (window as unknown as { expressSpeechTest: { spoken: string[] } }).expressSpeechTest.spoken)).toEqual(["学习"]);
  const cancelledBefore = await page.evaluate(() => (window as unknown as { expressSpeechTest: { cancelled: number } }).expressSpeechTest.cancelled);
  await page.getByRole("link", { name: "All chapters", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Word list", exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { expressSpeechTest: { cancelled: number } }).expressSpeechTest.cancelled)).toBeGreaterThan(cancelledBefore);
  // Returning to a long chapter catalog keeps its previous list position.
  await page.getByRole("link", { name: /^Chapter 15 / }).click();
  await expect(page.getByRole("heading", { name: "Chapter 15", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "All chapters", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
});

test("Express layouts fit phones, tablets and desktop with large text", async ({ browser, baseURL }) => {
  test.setTimeout(120000);
  await mkdir(".impeccable/review/express", { recursive: true });
  const page = await browser.newPage({ reducedMotion: "reduce", deviceScaleFactor: 1 });
  for (const [width, height] of [[1280, 900], [390, 844], [320, 568], [760, 900], [768, 900], [820, 900]]) {
    await page.setViewportSize({ width, height });
    for (const [name, path, ready] of [
      ["hub", "/express", ".express-hub-menu"],
      ["words", "/express/words/dc2-ec1/4", ".express-word-row"],
      ["grammar", "/express/grammar/sentence/dc2-ec1-l04-g01?book=dc2-ec1", ".express-grammar-detail"],
      ["topics", "/express/topics/hsk-1-curated", 'main a[href^="/express/topics/hsk-1-curated/"]'],
      ["sentences", "/express/topics/hsk-1-curated/essentials", "[data-study-item] .express-utterance"],
    ]) {
      await page.goto(`${baseURL}${path}`);
      await expect(page.locator(ready).first()).toBeVisible();
      await expect(page.getByText("Checking device pronunciation…", { exact: true })).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${name} at ${width}px`).toBe(true);
      await page.screenshot({ path: `.impeccable/review/express/${name}-${width}.png`, fullPage: true });
    }
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(`${baseURL}/express/words/dc2-ec1/4`);
  await expect(page.locator(".express-word-row").first()).toBeVisible();
  await page.locator(".express-page").evaluate((node) => node.classList.add("font-large"));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: ".impeccable/review/express/large-text-320.png", fullPage: true });
  await page.close();
});
