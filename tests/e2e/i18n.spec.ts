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
