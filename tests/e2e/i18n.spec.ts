import { expect, test } from "@playwright/test";

test("interface switches to Indonesian and persists across pages", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Bahasa Indonesia" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(/^Settings/);
  await expect(page.locator("header .brand")).toContainText("Chinese learning");
  await page.goto("/quiz");
  await expect(page.getByRole("navigation", { name: "Navigasi utama" }).or(
    page.getByRole("navigation", { name: "Navigasi ponsel" }))).toBeVisible();
  await page.goto("/settings");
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
  const english = await (await request.get("/api/corpus/lessons/1")).json();
  const indonesian = await (await request.get("/api/corpus/lessons/1?lang=id")).json();
  expect(english.data.title.en).toBe("Hello");
  expect(indonesian.data.title.en).not.toBe("Hello");
  expect(indonesian.data.title.zh).toBe("你好");

  await page.addInitScript(() => localStorage.setItem("language-preference", "id"));
  await page.goto("/lessons/1");
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.getByText(indonesian.data.title.en).first()).toBeVisible();
  await expect(page.getByText("Hello", { exact: true })).toHaveCount(0);

  const grammar = await (await request.get("/api/corpus/search?kind=all&language=pinyin&q=zheme&lang=id")).json();
  expect(new Set(grammar.data.map((entry: { index_type: string }) => entry.index_type))).toContain("grammar");
  const bahasa = await (await request.get("/api/corpus/search?kind=vocabulary&language=english&q=baik&lang=id")).json();
  expect(bahasa.data.length).toBeGreaterThan(0);
});
