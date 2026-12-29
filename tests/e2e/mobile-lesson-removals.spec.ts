import { test, expect, type Page } from "@playwright/test";
import { expectRevealed, setReaderLayout } from "./support";

// Textbook content the app hides (lib/lessons/hidden-sections.ts): the four-tone
// chants, pair and group activities, and every "class activity" label.
// Paged mode mounts a slide when it is first opened and keeps it in the DOM as
// `hidden`, so every slide is opened first and the text is then read with
// textContent (which includes hidden slides) rather than innerText.
async function readerText(page: Page, lesson: number, layout: "Paged" | "Full page") {
  await page.goto(`/lessons/${lesson}`);
  await expectRevealed(page);
  await setReaderLayout(page, layout);
  if (layout === "Paged") {
    const pager = page.getByRole("navigation", { name: "Slide navigation" });
    const slides = Number(/of (\d+)/.exec((await pager.textContent()) ?? "")?.[1]);
    expect(slides, `lesson ${lesson} slides`).toBeGreaterThan(5);
    for (let slide = 2; slide <= slides; slide++) {
      await pager.getByRole("button", { name: "Next", exact: true }).click();
      await expect(pager).toContainText(`Slide ${slide} of ${slides}`);
    }
  }
  const prefix = `dc2-ec1-l${String(lesson).padStart(2, "0")}-s`;
  const sections = await page.locator(`[data-section-id^="${prefix}"]`).count();
  // Positive control: the reader really rendered the lesson's sections.
  expect(sections, `lesson ${lesson} ${layout} sections`).toBeGreaterThan(5);
  return (await page.locator("main").textContent()) ?? "";
}

for (const layout of ["Paged", "Full page"] as const) {
  test(`lessons 1-3 show no tone-drill exercise (${layout})`, async ({ page }) => {
    for (const lesson of [1, 2, 3]) {
      const text = await readerText(page, lesson, layout);
      expect(text, `lesson ${lesson}`).not.toContain("Practice the four tones");
      expect(text, `lesson ${lesson}`).not.toContain("唱读四声");
      // The sibling exercise stays, proving the exercise list rendered.
      expect(text, `lesson ${lesson}`).toContain("Listen, read and discriminate the sounds");
    }
  });

  test(`lessons 2, 3 and 5 contain no pair or group work and no class-activity label (${layout})`, async ({ page }) => {
    for (const lesson of [2, 3, 5]) {
      const text = await readerText(page, lesson, layout);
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

  test(`solo drills from an in-class section are headed Practice (${layout})`, async ({ page }) => {
    const text = await readerText(page, 4, layout);
    expect(text).not.toContain("In-Class Activit");
    expect(text).not.toContain("Ask each other the nationality");
    await expect(page.locator('[data-section-id="dc2-ec1-l04-s12"] h2').first()).toContainText("Practice");
  });
}
