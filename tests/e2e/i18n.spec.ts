import { expect, test } from "@playwright/test";
import { gotoSettled } from "./support";

test("interface switches to Indonesian and persists across pages", async ({ page }) => {
  await page.goto("/settings?section=appearance");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Bahasa Indonesia" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(/^Settings/);
  await expect(page.locator("header .brand")).toContainText("EZ Chinese");
  await gotoSettled(page, "/quiz");
  await expect(page.getByRole("navigation", { name: "Navigasi utama" }).or(
    page.getByRole("navigation", { name: "Navigasi ponsel" }))).toBeVisible();
  await page.goto("/settings?section=appearance");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("a stored Indonesian preference applies on first load without English text", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("language-preference", "id"));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ruang belajar Anda");
  await expect(page.locator("#language-pending")).toHaveCount(0);
});

test("source content and search follow the chosen language", async ({ page, request }) => {
  const english = await (await request.get("/api/corpus/items/dc2-ec1-l01-v001")).json();
  const indonesian = await (await request.get("/api/corpus/items/dc2-ec1-l01-v001?lang=id")).json();
  expect(english.data.definitions.en).toBe("you (singular)");
  expect(indonesian.data.definitions.en).not.toBe("you (singular)");
  expect(indonesian.data.hanzi).toBe("你");

  await page.addInitScript(() => localStorage.setItem("language-preference", "id"));
  await page.goto("/lessons/1");
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("你好");
  await expect(page.getByText("Halo", { exact: true })).toBeVisible();
  await expect(page.getByText("Hello", { exact: true })).toHaveCount(0);

  const grammar = await (await request.get("/api/corpus/search?kind=all&language=pinyin&q=zheme&lang=id")).json();
  expect(new Set(grammar.data.map((entry: { index_type: string }) => entry.index_type))).toContain("grammar");
  const bahasa = await (await request.get("/api/corpus/search?kind=vocabulary&language=english&q=baik&lang=id")).json();
  expect(bahasa.data.length).toBeGreaterThan(0);
});

test("quiz questions, tags and feedback are Indonesian", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("language-preference", "id"));
  await page.goto("/quiz/play?mode=choice&difficulty=easy&chapters=1&length=10&lives=5&seed=abcd1234");
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  const prompt = page.locator("#quiz-question");
  await expect(prompt).toBeVisible();
  await expect(page.getByText(/What does|Which word|Which sentence|Which tone|You want|In this/u)).toHaveCount(0);
  await expect(page.locator("main").getByText(/\bChapter \d/u)).toHaveCount(0);
});

test("search language tab names the content language", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("language-preference", "id"));
  await page.goto("/vocabulary?q=ni");
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await page.locator(".search-filters-trigger:visible").click();
  await expect(page.getByText("Inggris", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("radio", { name: "Indonesia", exact: true }).or(
    page.getByText("Indonesia", { exact: true })).first()).toBeAttached();
});
