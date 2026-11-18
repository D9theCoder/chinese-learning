import { expect, test, type Page } from "@playwright/test";
import { expectRevealed, openReaderView, setReaderLayout, waitForLearnerDatabase, closeReaderView, searchFor } from "./support";

async function openStorage(page: Page) {
  await page.goto("/settings?section=reading");
  await expect(page.getByRole("switch", { name: "Show pinyin", exact: true })).toBeVisible();
  await waitForLearnerDatabase(page);
}

async function seedCards(page: Page, recognition: number) {
  const envelope = await (await page.request.get("/api/corpus/items/dc2-ec1-l01-v001")).json();
  await page.evaluate(async ({ revision, recognition }) => {
    const database = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("chinese-learning-v1");
      request.onsuccess = () => resolve(request.result);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction("reviewCards", "readwrite");
      const card = { due: new Date(0), stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, reps: 0, lapses: 0, state: 0, learning_steps: 0 };
      for (let i = 0; i < recognition; i++) {
        tx.objectStore("reviewCards").put({
          id: `recognition-${i}`,
          sourceItemId: "dc2-ec1-l01-v001",
          kind: "recognition",
          front: "你",
          back: `nǐ\nyou ${i}`,
          corpusRevision: revision,
          card,
          due: 0,
          algorithmVersion: "test",
        });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    database.close();
  }, { revision: envelope.corpus_revision, recognition });
}

test("paged reader supports Next/Previous, section map paging, layout persistence, resume, and ?view=source fragments in both layouts", async ({ page }) => {
  await page.goto("/lessons/1");
  await expectRevealed(page);

  const layoutButton = async (name: "Paged" | "Full page") => (await openReaderView(page)).getByRole("button", { name, exact: true });
  await expect(await layoutButton("Paged")).toHaveAttribute("aria-pressed", "true");
  await expect(await layoutButton("Full page")).toHaveAttribute("aria-pressed", "false");
  await closeReaderView(page);

  const pager = page.getByRole("navigation", { name: "Slide navigation" });
  const prevBtn = pager.getByRole("button", { name: "Previous", exact: true });
  const nextBtn = pager.getByRole("button", { name: "Next", exact: true });
  await expect(prevBtn).toBeDisabled();
  await expect(nextBtn).toBeEnabled();
  await expect(pager).toContainText(/Slide 1 of \d+/);

  await nextBtn.click();
  await expect(pager).toContainText(/Slide 2 of \d+/);
  await expect(prevBtn).toBeEnabled();

  await prevBtn.click();
  await expect(pager).toContainText(/Slide 1 of \d+/);
  await expect(prevBtn).toBeDisabled();

  // Section map turns the page in Paged mode and updates URL fragment.
  await page.getByRole("button", { name: "Open section map" }).click();
  const map = page.getByRole("dialog", { name: "Lesson sections" });
  await map.locator('.lesson-map-link[href="#dc2-ec1-l01-s03"]').click();
  await expect(page).toHaveURL(/#dc2-ec1-l01-s03$/);
  await expect(page.locator("#dc2-ec1-l01-s03")).toBeVisible();
  await expect(page.locator("#dc2-ec1-l01-s01")).toBeHidden();

  // Resume lands on the saved section slide.
  await page.goto("/lessons/1?resume=1");
  await expectRevealed(page);
  await expect(page.locator("#dc2-ec1-l01-s03")).toBeVisible();
  await expect(page.locator("#dc2-ec1-l01-s01")).toBeHidden();

  // Paged / Full page toggle persists across reload.
  await setReaderLayout(page, "Full page");
  await expect(page.locator("#dc2-ec1-l01-s01")).toBeVisible();
  await expect(page.locator("#dc2-ec1-l01-s03")).toBeVisible();
  await page.reload();
  await expectRevealed(page);
  await expect(await layoutButton("Full page")).toHaveAttribute("aria-pressed", "true");
  await closeReaderView(page);
  await expect(page.locator("#dc2-ec1-l01-s01")).toBeVisible();
  await expect(page.locator("#dc2-ec1-l01-s03")).toBeVisible();

  await setReaderLayout(page, "Paged");
  await page.reload();
  await expectRevealed(page);
  await expect(await layoutButton("Paged")).toHaveAttribute("aria-pressed", "true");
  await closeReaderView(page);

  // /lessons/<n>?view=source#source-<recordId> lands on and highlights the item in both layouts.
  await page.goto("/lessons/1?view=source#source-dc2-ec1-l01-v013");
  await expectRevealed(page);
  const target = page.locator("#source-dc2-ec1-l01-v013");
  await expect(target).toBeVisible();
  await expect(target).toHaveAttribute("data-source-target", "");
  await expect(target).toBeInViewport();

  await setReaderLayout(page, "Full page");
  await expect(target).toBeVisible();
  await expect(target).toHaveAttribute("data-source-target", "");
});

test("Review smart queue auto-adds cards with reasons and supports undo and disabling", async ({ page }) => {
  await page.goto("/lessons/1");
  await expectRevealed(page);
  await page.locator("#dc2-ec1-l01-s01").getByRole("button", { name: "Mark studied", exact: true }).click();
  await expect(page.locator("#dc2-ec1-l01-s01").getByRole("button", { name: "Mark studied", exact: true, pressed: true })).toBeVisible();

  await page.goto("/review");
  await expectRevealed(page);
  const alert = page.locator(".study-alert").filter({ hasText: /Added \d+ cards? from your study\./ });
  await expect(alert).toBeVisible();
  await expect(alert).toContainText("from lessons you studied");
  await expect(page.locator(".review-card")).toBeVisible();

  await alert.getByRole("button", { name: "Take these back", exact: true }).click();
  await expect(alert).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "No review cards yet" })).toBeVisible();

  await page.getByRole("button", { name: "Turn off", exact: true }).click();
  await expect(page.getByText("Automatic cards are off. Only cards you add yourself are reviewed.")).toBeVisible();
  await page.reload();
  await expectRevealed(page);
  await expect(page.getByRole("heading", { name: "No review cards yet" })).toBeVisible();
});

test("Review meaning check shows four choices before reveal, handles right/wrong feedback, and supports Reveal without choosing", async ({ page }) => {
  await openStorage(page);
  await seedCards(page, 5);

  await page.goto("/review");
  await expectRevealed(page);

  const choicesGroup = page.getByRole("group", { name: "Which meaning is it?" });
  await expect(choicesGroup).toBeVisible();
  const choiceButtons = choicesGroup.getByRole("button").filter({ hasText: /^you \d+$/ });
  await expect(choiceButtons).toHaveCount(4);

  // Pick the right choice for card 0 ("you 0").
  const correctOption = choicesGroup.getByRole("button", { name: "you 0", exact: true });
  await correctOption.click();
  const feedback = page.locator('.review-card [role="status"]');
  await expect(feedback).toContainText("You picked the right meaning. Good or Easy fits.");
  await expect(page.locator('.review-card [data-slot="seal"]')).toHaveText("对");
  const ratings = page.locator(".rating-buttons button");
  await expect(ratings).toHaveCount(4);
  for (const rating of await ratings.all()) {
    await expect(rating).toHaveAttribute("data-variant", "secondary");
  }
  await page.getByRole("button", { name: "Good", exact: true }).click();

  // Next card ("you 1"): pick a wrong choice.
  await expect(choicesGroup).toBeVisible();
  const wrongOption = (await choiceButtons.allTextContents()).find((label) => label !== "you 1")!;
  await choicesGroup.getByRole("button", { name: wrongOption, exact: true }).click();
  await expect(feedback).toContainText(`You picked “${wrongOption}”. Again or Hard fits.`);
  await page.getByRole("button", { name: "Again", exact: true }).click();

  // Third card: reveal without choosing.
  await expect(choicesGroup).toBeVisible();
  await page.getByRole("button", { name: "Reveal without choosing", exact: true }).click();
  await expect(page.locator(".rating-buttons button")).toHaveCount(4);
});

test("Vocabulary search merges gongzuo into one row showing multiple senses and all occurrences", async ({ page }) => {
  await page.goto("/vocabulary");
  await expectRevealed(page);
  await searchFor(page, "gongzuo");

  const row = page.getByRole("button", { name: /^工作, .*open details$/ });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("noun");
  await expect(row).toContainText("job, work, task");
  await expect(row).toContainText("verb");
  await expect(row).toContainText("work");

  await row.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // A sheet taller than its viewport pages instead of scrolling; the lessons live one page in.
  const lessonsPage = dialog.getByRole("button", { name: "In your lessons", exact: true });
  if (await lessonsPage.count()) await lessonsPage.click();
  await expect(dialog.locator(".vocabulary-occurrences a")).toHaveCount(2);
});

test("Express by-lesson prompt checking does not reveal answers for unattempted prompts, and Practise this / See in lesson link both ways", async ({ page }) => {
  await page.goto("/lessons/4#source-dc2-ec1-l04-ex02");
  await expectRevealed(page);

  // Practise this links from canonical reader into Express by-lesson exercise step.
  const ex2Card = page.locator("#source-dc2-ec1-l04-ex02");
  await expect(ex2Card).toBeVisible();
  const practiseLink = ex2Card.getByRole("link", { name: "Practise this" });
  expect(await practiseLink.getAttribute("href")).toBe("/express/lessons/4?item=dc2-ec1-l04-ex02");
  await practiseLink.click();

  await expect(page).toHaveURL(/\/express\/lessons\/4\?item=dc2-ec1-l04-ex02$/);
  await expect(page.getByRole("heading", { name: "Exercise 2", exact: true })).toBeVisible();
  await expect(page.getByText("Question 1 of 8", { exact: true })).toBeVisible();

  // Check Q1 with a wrong answer: reveals ONLY Q1 accepted answer ("呢 ne"), not other prompts.
  await page.getByRole("radio", { name: "谁 shéi", exact: true }).click();
  await page.getByRole("button", { name: "Check answer", exact: true }).click();
  const band = page.getByRole("status").filter({ hasText: "Answer:" });
  await expect(band).toBeVisible();
  await expect(band).toContainText("Answer: 呢 ne");
  await expect(band).not.toContainText("什么 shénme");
  await expect(band).not.toContainText("哪 nǎ");

  // Moving to Q2 clears ResultBand and leaves Q2 unrevealed.
  await page.getByRole("button", { name: "Next question", exact: true }).click();
  await expect(page.getByText("Question 2 of 8", { exact: true })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Answer:" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Check answer", exact: true })).toBeDisabled();

  // Check Q3 correctly: ResultBand confirms Q3 without leaking Q4's answer ("哪 nǎ").
  await page.locator(".exercise-scored").getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Question 3 of 8", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "谁 shéi", exact: true }).click();
  await page.getByRole("button", { name: "Check answer", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: /Correct/ })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Answer:" })).toHaveCount(0);
  await page.getByRole("button", { name: "Next question", exact: true }).click();
  await expect(page.getByText("Question 4 of 8", { exact: true })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: /Correct|Answer:/ })).toHaveCount(0);

  // See in lesson navigates back to the canonical book and highlights Exercise 2.
  const seeInLesson = page.getByRole("link", { name: "See in lesson", exact: true });
  expect(await seeInLesson.getAttribute("href")).toBe("/lessons/4?view=source#source-dc2-ec1-l04-ex02");
  await seeInLesson.click();
  await expect(page).toHaveURL(/\/lessons\/4\?view=source#source-dc2-ec1-l04-ex02$/);
  await expect(page.locator("#source-dc2-ec1-l04-ex02")).toBeVisible();
  await expect(page.locator("#source-dc2-ec1-l04-ex02")).toHaveAttribute("data-source-target", "");
  await expect(page.locator("#source-dc2-ec1-l04-ex02")).toBeInViewport();
});
