import { expect, test, type Page } from "@playwright/test";
import { waitForLearnerDatabase } from "./support";

async function openStorage(page: Page) {
  await page.goto("/settings?section=reading");
  await expect(page.getByRole("switch", { name: "Show pinyin", exact: true })).toBeVisible();
  // SSR renders the controls before Dexie's asynchronous upgrade completes.
  // Do not let the seeder create an empty version-1 database during hydration.
  await waitForLearnerDatabase(page);
}
async function seed(page: Page, records: Record<string, unknown[]>) {
  await page.evaluate(async (values) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("chinese-learning-v1");
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(Object.keys(values), "readwrite");
      for (const [name, entries] of Object.entries(values)) for (const entry of entries) tx.objectStore(name).put(entry);
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
    });
    database.close();
  }, records);
}
async function counts(page: Page) {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve) => { const request = indexedDB.open("chinese-learning-v1"); request.onsuccess = () => resolve(request.result); });
    const result: Record<string, number> = {};
    await Promise.all(["reviewCards", "lessonProgress", "studyMarks", "collectionPractice"].map((name) => new Promise<void>((resolve) => { const request = database.transaction(name).objectStore(name).count(); request.onsuccess = () => { result[name] = request.result; resolve(); }; })));
    database.close(); return result;
  });
}
async function seedCards(page: Page, recognition = 1, writing = false) {
  const envelope = await (await page.request.get("/api/corpus/items/dc2-ec1-l01-v001")).json();
  await page.evaluate(async ({ revision, recognition, writing }) => {
    const database = await new Promise<IDBDatabase>((resolve) => { const request = indexedDB.open("chinese-learning-v1"); request.onsuccess = () => resolve(request.result); });
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction("reviewCards", "readwrite");
      const card = { due: new Date(0), stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, reps: 0, lapses: 0, state: 0, learning_steps: 0 };
      for (let i = 0; i < recognition; i++) tx.objectStore("reviewCards").put({ id: `recognition-${i}`, sourceItemId: "dc2-ec1-l01-v001", kind: "recognition", front: "你", back: `nǐ\nyou ${i}`, corpusRevision: revision, card, due: 0, algorithmVersion: "test" });
      if (writing) tx.objectStore("reviewCards").put({ id: "writing-1", sourceItemId: "dc2-ec1-l01-v001", kind: "writing", front: "你", back: "Practice this character.", corpusRevision: revision, card, due: 0, algorithmVersion: "test" });
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
    }); database.close();
  }, { revision: envelope.corpus_revision, recognition, writing });
}

test("Practice shares the tools row center, touch size and theme on desktop and phones", async ({ page }) => {
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/express/words/dc2-ec1/15");
    const practice = page.getByRole("button", { name: "Practice this collection", exact: true });
    await expect(practice).toHaveAttribute("data-slot", "button");
    for (const open of [false, true]) {
      if (open) await page.locator(".express-tools > summary").click();
      const label = await page.locator(".express-tools > summary").boundingBox();
      const control = await practice.boundingBox();
      expect(Math.abs(label!.y + label!.height / 2 - control!.y - control!.height / 2)).toBeLessThan(1);
      expect(control!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
  await page.getByRole("button", { name: "Practice this collection", exact: true }).click();
  await page.getByRole("combobox", { name: "Session size" }).click();
  await page.getByRole("option", { name: "Up to 5 entries" }).click();
  await page.getByRole("button", { name: "Start practice", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Entry 1 of 5" })).toBeVisible();
});

test("Express practice survives reload and Home resumes it without enrolling or completing lessons", async ({ page }) => {
  await page.goto("/express/words/dc2-ec1/4");
  await page.getByRole("button", { name: "Practice this collection", exact: true }).click();
  await page.getByRole("button", { name: "Start practice", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Entry 1 of 8" })).toBeVisible();
  await expect(page.locator(".practice-answer")).toHaveCount(0);
  await page.getByRole("button", { name: "Reveal supporting text" }).click();
  await page.getByRole("button", { name: "I recalled it", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Entry 2 of 8" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Entry 2 of 8" })).toBeVisible();
  await page.goto("/");
  await expect(page.locator(".recent-study")).toContainText("Chapter 4 practice");
  await expect(page.getByRole("link", { name: "Start Lesson 1" })).toBeVisible();
  await page.locator(".recent-study").getByRole("link", { name: "Continue learning" }).click();
  await expect(page.getByRole("heading", { name: "Entry 2 of 8" })).toBeVisible();
  for (let i = 2; i <= 8; i++) {
    await page.getByRole("button", { name: "Reveal supporting text" }).click();
    await page.getByRole("button", { name: i === 8 ? "Try again later" : "I recalled it", exact: true }).click();
  }
  await expect(page.getByRole("heading", { name: "Practice session complete" })).toBeVisible();
  await expect(page.getByText(/marked 7 recalled and 1 to try again/)).toBeVisible();
  expect(await counts(page)).toEqual({ reviewCards: 0, lessonProgress: 0, studyMarks: 0, collectionPractice: 1 });
  await page.getByRole("button", { name: "Practice 1 again" }).click();
  await expect(page.getByRole("heading", { name: "Entry 1 of 1" })).toBeVisible();
});

test("the flag library resolves all groups, retains unavailable entries and removes a flag independently", async ({ page }) => {
  await openStorage(page);
  const ids = ["dc2-ec1-l15-v001", "dc2-ec1-l04-g01", "dc2-ec1-l01-exp01", "dc2-ec1-l01-s01", "character:你", "dc2-ec1-l01-v999"];
  await seed(page, { studyMarks: ids.map((id) => ({ id, flagged: true, studied: false, updatedAt: new Date().toISOString() })) });
  await page.goto("/express/flagged");
  for (const name of ["Words", "Grammar", "Sentences", "Sections", "Characters", "Unavailable source items"]) await expect(page.getByRole("heading", { name: new RegExp(`^${name}`) })).toBeVisible();
  await expect(page.getByText("6 saved flags")).toBeVisible();
  await page.getByRole("button", { name: "Remove flag: 你", exact: true }).click();
  await expect(page.getByText("5 saved flags")).toBeVisible();
  expect((await counts(page)).reviewCards).toBe(0);
  expect((await counts(page)).lessonProgress).toBe(0);
  await page.reload();
  await expect(page.getByText("5 saved flags")).toBeVisible();
});

test("Review supports undo, pause, filtered browsing and confirmed removal", async ({ page }) => {
  await openStorage(page); await seedCards(page, 2, true);
  await page.goto("/review");
  await page.getByRole("button", { name: "Reveal source meaning" }).click();
  await page.getByRole("button", { name: "Good", exact: true }).click();
  await expect(page.getByText("1 of 3 cards rated this session")).toBeVisible();
  await page.getByRole("button", { name: "Undo last rating" }).click();
  await expect(page.getByText("0 of 3 cards rated this session")).toBeVisible();
  await page.getByRole("button", { name: "Pause this card" }).click();
  await expect(page.getByText("Card paused. Resume it in Deck whenever you want.")).toBeVisible();
  await page.getByRole("button", { name: "Open Deck", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Deck" })).toBeVisible();
  await expect(page.getByRole("tab", { name: /^Cards · 3$/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText(/3 matching cards · 1 paused/)).toBeVisible();
  await page.getByRole("combobox", { name: "Card status" }).click();
  await page.getByRole("option", { name: "Paused", exact: true }).click();
  await expect(page.locator(".card-browser-list > li")).toHaveCount(1);
  await page.getByRole("button", { name: "Resume card", exact: true }).click();
  await expect(page.getByText(/0 matching cards · 0 paused/)).toBeVisible();
  await page.getByRole("combobox", { name: "Card status" }).click();
  await page.getByRole("option", { name: "All cards", exact: true }).click();
  await page.getByRole("button", { name: "Remove…", exact: true }).first().click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect((await counts(page)).reviewCards).toBe(3);
  await page.getByRole("button", { name: "Remove…", exact: true }).first().click();
  await page.getByRole("button", { name: "Remove card", exact: true }).click();
  await expect(page.getByText(/2 matching cards/)).toBeVisible();
});

test("a review session stops after twenty cards and resumes its saved position", async ({ page }) => {
  await openStorage(page); await seedCards(page, 22);
  await page.goto("/review");
  for (let i = 0; i < 20; i++) {
    await page.getByRole("button", { name: "Reveal without choosing" }).click();
    await page.getByRole("button", { name: "Good", exact: true }).click();
    if (i === 2) {
      await page.reload();
      await expect(page.getByText("3 of 20 cards rated this session")).toBeVisible();
    }
  }
  await expect(page.getByRole("heading", { name: "Review session complete" })).toBeVisible();
  await page.getByRole("button", { name: "Review another 2 cards" }).click();
  await expect(page.getByText("0 of 2 cards rated this session")).toBeVisible();
});

test("writing recall conceals the character and outline until requested, preserving guided mode", async ({ page }) => {
  await openStorage(page); await seedCards(page, 0, true);
  await page.goto("/review?kind=writing&mode=recall");
  await expect(page.getByText("Source word meaning:")).toBeVisible();
  await expect(page.getByRole("group", { name: "Writing surface for recall", exact: true })).toBeVisible();
  await expect(page.getByText("你", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Outline: hidden" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Animate", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Reveal character", exact: true }).click();
  await expect(page.locator(".review-front")).toHaveText("你");
  await expect(page.getByRole("button", { name: "Good", exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Writing mode" }).click();
  await page.getByRole("option", { name: "Guided · character visible" }).click();
  await expect(page.locator(".review-front")).toHaveText("你");
  await expect(page.getByRole("button", { name: "Show writing review actions" })).toBeVisible();
});

test("backup reminders dismiss, and an initiated export resets the visible baseline", async ({ page }) => {
  await openStorage(page);
  await seed(page, { studyMarks: Array.from({ length: 10 }, (_, index) => ({ id: `dc2-ec1-l04-v${String(index + 1).padStart(3, "0")}`, flagged: true, studied: false, updatedAt: new Date(Date.now() - 1000).toISOString() })) });
  await page.goto("/");
  await expect(page.getByText("Keep a copy of your study records")).toBeVisible();
  await page.getByRole("button", { name: "Remind me in a week" }).click();
  await expect(page.getByText("Keep a copy of your study records")).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Keep a copy of your study records")).toHaveCount(0);
  await page.goto("/settings?section=data#backups");
  await expect(page.getByText("No export has been recorded on this browser.")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export backup", exact: true }).click();
  await download;
  await expect(page.getByText(/Last export on this browser:/)).toBeVisible();
  await expect(page.getByText(/0 study records created or updated since that export/)).toBeVisible();
});

test("Home restores an Express reading position and the selected writing character", async ({ page }) => {
  await page.goto("/express/words/dc2-ec1/7");
  await expect(page.locator(".vocab-row")).toHaveCount(43);
  await page.locator(".vocab-row").nth(30).scrollIntoViewIfNeeded();
  const position = await page.evaluate(() => scrollY);
  await expect.poll(() => page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve) => { const request = indexedDB.open("chinese-learning-v1"); request.onsuccess = () => resolve(request.result); });
    const saved = await new Promise<{ position?: number }>((resolve) => { const request = database.transaction("studyDestinations").objectStore("studyDestinations").get("express"); request.onsuccess = () => resolve(request.result ?? {}); });
    database.close(); return saved.position ?? 0;
  })).toBeGreaterThan(position - 20);
  await page.goto("/");
  await page.locator(".recent-study").getByRole("link", { name: "Continue learning" }).click();
  await expect(page.locator(".vocab-row")).toHaveCount(43);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(position - 120);
  await page.goto("/writing?character=你&source=dc2-ec1-l01-v001&return=%2Fexpress%2Fwords%2Fdc2-ec1%2F7");
  await expect(page.getByRole("button", { name: "Practice writing", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Next character", exact: true }).click();
  const selected = new URL(page.url()).searchParams.get("character");
  expect(new URL(page.url()).searchParams.get("return")).toBe("/express/words/dc2-ec1/7");
  await page.goto("/");
  await expect(page.locator(".recent-study")).toContainText("Character writing practice");
  await page.locator(".recent-study").getByRole("link", { name: "Continue learning" }).click();
  await expect(page.locator(".writing-summary .pronunciation-heading > .zh")).toHaveText(selected!);
});
