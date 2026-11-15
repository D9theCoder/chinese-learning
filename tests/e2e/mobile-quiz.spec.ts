import { expect, test } from "@playwright/test";
import { isCancelledPrefetch } from "./support";

test("quiz setup starts a chapter run, saves progress, and records the finished result", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => { if (!isCancelledPrefetch(String(error))) errors.push(String(error)); });
  await page.goto("/quiz");
  await page.getByRole("button", { name: /Fill in the blanks/ }).click();
  await page.locator("summary", { hasText: "Choose chapters" }).click();
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByRole("button", { name: "Start quiz" })).toBeDisabled();
  await page.getByRole("button", { name: /^Chapter 7:/ }).click();
  await page.locator("summary", { hasText: "Options" }).click();
  await page.getByRole("button", { name: "3, strict" }).click();
  await page.getByRole("button", { name: "Hard", exact: true }).click();
  await page.getByRole("button", { name: "Start quiz" }).click();
  await expect(page).toHaveURL(/\/quiz\/play\?mode=fill&difficulty=hard&chapters=7&length=10&lives=3&seed=[a-z0-9]+/);

  await expect(page.getByRole("img", { name: "3 of 3 lanterns lit" })).toBeVisible();
  await page.getByRole("button", { name: /^Shield:/ }).click();
  await expect(page.getByRole("img", { name: "3 of 3 lanterns lit, shield raised" })).toBeVisible();
  await page.getByRole("group", { name: "Answers" }).getByRole("button").first().click();
  await expect(page.getByRole("heading", { level: 2, name: /Correct|shield held/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /^3 of 3 lanterns lit/ })).toBeVisible();
  await page.getByRole("button", { name: "Next question" }).click();
  await expect(page.locator(".quiz-progress .quiz-number")).toHaveText("2 / 10");

  // The unfinished run resumes after a reload and is offered on the setup page.
  await page.reload();
  await expect(page.locator(".quiz-progress .quiz-number")).toHaveText("2 / 10");
  await page.goto("/quiz");
  await expect(page.getByRole("heading", { name: "Continue your quiz" })).toBeVisible();
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page.locator(".quiz-progress .quiz-number")).toHaveText("2 / 10");

  // Keys 1–4 answer and Enter continues until the run ends.
  for (let index = 0; index < 12; index++) {
    if (await page.getByRole("heading", { level: 1, name: /Quiz cleared|Out of lanterns/ }).isVisible()) break;
    await page.keyboard.press("1");
    await expect(page.locator(".quiz-feedback")).toBeVisible();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("heading", { level: 1, name: /Quiz cleared|Out of lanterns/ })).toBeVisible();
  await expect(page.getByText("Score", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Change quiz setup" }).click();
  await expect(page.getByRole("heading", { name: "Recent runs" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Continue your quiz" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("an incomplete quiz link explains how to start again", async ({ page }) => {
  await page.goto("/quiz/play?mode=fill&chapters=99&length=10&lives=3&seed=abcd");
  await expect(page.getByRole("heading", { name: "This quiz link is incomplete" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Set up a quiz" })).toHaveAttribute("href", "/quiz");
});

test("pair lanterns and sentence scramble start from setup and play with taps", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => { if (!isCancelledPrefetch(String(error))) errors.push(String(error)); });
  await page.goto("/quiz");
  await expect(page.getByRole("button", { name: /Tone lantern/ })).toBeVisible();

  await page.getByRole("button", { name: /Pair lanterns/ }).click();
  await page.getByRole("button", { name: "Start quiz" }).click();
  await expect(page).toHaveURL(/\/quiz\/play\?mode=match&/);
  const words = page.getByRole("group", { name: "Words" }).getByRole("button");
  const meanings = page.getByRole("group", { name: "Meanings" }).getByRole("button");
  await expect(words.first()).toBeVisible();
  expect(await words.count()).toBe(await meanings.count());
  await words.first().click();
  await expect(words.first()).toHaveAttribute("aria-pressed", "true");
  await meanings.first().click();
  await expect(page.getByRole("img", { name: /lanterns lit/ })).toBeVisible();

  await page.goto("/quiz");
  await page.getByRole("button", { name: /Sentence scramble/ }).click();
  await page.getByRole("button", { name: "Start quiz" }).click();
  await expect(page).toHaveURL(/\/quiz\/play\?mode=scramble&/);
  const check = page.getByRole("button", { name: "Check sentence" });
  await expect(check).toBeDisabled();
  const bank = page.getByRole("group", { name: "Word tiles" }).getByRole("button");
  for (let step = 0; step < 12 && (await check.isDisabled()); step++) await bank.locator(":scope:not([disabled])").first().click();
  await expect(check).toBeEnabled();
  await check.click();
  await expect(page.getByRole("heading", { level: 2, name: /Correct|Not quite|shield held/ })).toBeVisible();
  expect(errors).toEqual([]);
});
