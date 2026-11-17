import { test, expect, type Page } from "@playwright/test";
import { expectRevealed } from "./support";

// Textbook content the app hides (lib/lessons/hidden-sections.ts): the four-tone
// chants, pair and group activities, and every "class activity" label.
async function fullPageText(page: Page, lesson: number) {
  await page.goto(`/lessons/${lesson}?view=source`);
  await expectRevealed(page);
  await expect(page.locator(`[data-section-id^="dc2-ec1-l${String(lesson).padStart(2, "0")}-s"]`).first()).toBeAttached();
  return page.locator("main").innerText();
}

test("lessons 1-3 show no tone-drill exercise but keep their other phonetics exercises", async ({ page }) => {
  for (const lesson of [1, 2, 3]) {
    const id = `dc2-ec1-l0${lesson}-pe02`;
    const text = await fullPageText(page, lesson);
    expect(text, `lesson ${lesson}`).not.toContain("Practice the four tones");
    expect(text, `lesson ${lesson}`).not.toContain("唱读四声");
    await expect(page.locator(`[id$="${id}"]`)).toHaveCount(0);
    await expect(page.locator(`[id$="dc2-ec1-l0${lesson}-pe01"]`).first()).toBeAttached();
  }
});

test("lessons 2, 3 and 5 contain no pair or group work and no class-activity label", async ({ page }) => {
  for (const lesson of [2, 3, 5]) {
    const text = await fullPageText(page, lesson);
    for (const phrase of [
      "Work in pairs",
      "Work in small groups",
      "Ask each other",
      "each other's",
      "In-Class Activit",
      "课堂活动",
    ])
      expect(text, `lesson ${lesson}: ${phrase}`).not.toContain(phrase);
  }
});

test("solo practice from an in-class section stays as ordinary Practice", async ({ page }) => {
  const text = await fullPageText(page, 4);
  expect(text).not.toContain("In-Class Activit");
  expect(text).not.toContain("Ask each other the nationality");
  await expect(page.locator('[data-section-id="dc2-ec1-l04-s12"] h2').first()).toContainText("Practice");
});
