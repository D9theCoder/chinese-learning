import { expect, test, type Page, type BrowserContext } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { expectRevealed, sourceLesson } from "./support";

/** Opens a combobox and selects an option by its visible label. */
async function chooseOption(page: Page, fieldId: string, option: string) {
  await page.locator(`#${fieldId}`).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

async function records(page: Page, store: string) {
  return page.evaluate(async (name) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("chinese-learning-v1");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const request = database.transaction(name).objectStore(name).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally {
      database.close();
    }
  }, store);
}

async function drawCharacter(
  page: Page,
  context: BrowserContext,
  character: string,
) {
  // Voice discovery can insert a notice above the canvas after 1.2 seconds.
  await expect.poll(async () =>
    await page.getByRole("button", {
      name: `Device pronunciation: ${character}`, exact: true,
    }).isEnabled() || await page.locator(".express-audio-note").isVisible(),
  ).toBe(true);
  const data = await (
    await page.request.get(`/hanzi-data/${encodeURIComponent(character)}.json`)
  ).json();
  const box = await page.locator(".writer-target svg").boundingBox();
  if (!box) throw new Error("Writing surface missing");
  const cdp = await context.newCDPSession(page);
  const scale = (box.width - 48) / 1024;
  const offsetX = 24;
  const offsetY = 24 + 900 * scale;
  for (const median of data.medians as number[][][]) {
    const points = median.map(([x, y]) => ({
      x: box.x + offsetX + x * scale,
      y: box.y + offsetY - y * scale,
      id: 1,
    }));
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [points[0]],
    });
    for (const point of points.slice(1))
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [point],
      });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  }
  await cdp.detach();
}

test("select menus and search tabs preserve preferences, character context, and section navigation", async ({
  page,
  browser,
  baseURL,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await mkdir(".impeccable/review", { recursive: true });
  await page.goto("/settings");
  await expectRevealed(page);
  const size = page.getByRole("combobox", { name: "Chinese text size" });
  await expect(size).toHaveText("Regular");
  await size.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("End");
  await expect(page.getByRole("option", { name: "Larger", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(size).toHaveText("Larger");
  await expect(size).toBeFocused();
  await expect.poll(async () => (await records(page, "preferences"))
    .find((preference) => preference.id === "fontSize")?.value).toBe("large");
  await page.reload();
  await expectRevealed(page);
  await expect(size).toHaveText("Larger");

  await page.goto("/vocabulary");
  await expectRevealed(page);
  // Phone layouts move these scope tabs into the Filters dialog; this flow checks the inline desktop tabs.
  const phoneViewport = page.viewportSize()!;
  await page.setViewportSize({ width: 1280, height: 900 });
  const kind = page.getByRole("tablist", { name: "Search in" });
  const language = page.getByRole("tablist", { name: "Search language" });
  await language.getByRole("tab", { name: "Pinyin", exact: true }).click();
  await page.getByRole("textbox", { name: "Search term" }).fill("xuexi");
  const pinyinResponse = page.waitForResponse((value) =>
    value.url().includes(
      "/api/corpus/search?kind=all&language=pinyin&",
    ),
  );
  await page.getByRole("button", { name: "Search", exact: true }).click();
  expect((await pinyinResponse).ok()).toBe(true);
  await expect(
    page.getByRole("button", { name: "Explore 学习", exact: true }),
  ).toBeVisible();
  await language.getByRole("tab", { name: "Hanzi", exact: true }).click();
  await page.getByRole("textbox", { name: "Search term" }).fill("学习");
  const hanziResponse = page.waitForResponse((value) =>
    value.url().includes(
      "/api/corpus/search?kind=all&language=hanzi&",
    ),
  );
  await page.getByRole("button", { name: "Search", exact: true }).click();
  expect((await hanziResponse).ok()).toBe(true);
  await expect(
    page.getByRole("button", { name: "Explore 学习", exact: true }),
  ).toBeVisible();

  await language.getByRole("tab", { name: "English", exact: true }).click();
  await page.getByRole("textbox", { name: "Search term" }).fill("study");
  const englishResponse = page.waitForResponse((value) =>
    value.url().includes(
      "/api/corpus/search?kind=all&language=english&",
    ),
  );
  await page.getByRole("button", { name: "Search", exact: true }).click();
  expect((await englishResponse).ok()).toBe(true);
  await expect(
    page.getByRole("button", { name: "Explore 学习", exact: true }),
  ).toBeVisible();


  await kind.getByRole("tab", { name: "Grammar", exact: true }).click();
  await language.getByRole("tab", { name: "All", exact: true }).click();
  const grammarResponse = page.waitForResponse((value) =>
    value.url().includes(
      "/api/corpus/search?kind=grammar&language=all&",
    ),
  );
  await page.getByRole("textbox", { name: "Search term" }).fill("S+V+O");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  expect((await grammarResponse).ok()).toBe(true);
  await expect(page.getByText("Up to 30 matching source records.")).toBeVisible();

  await kind.getByRole("tab", { name: "Sentences", exact: true }).click();
  await expect(page.getByText("Up to 30 matching source records.")).toHaveCount(0);

  await language.getByRole("tab", { name: "English", exact: true }).click();
  const sentenceResponse = page.waitForResponse((value) =>
    value.url().includes(
      "/api/corpus/search?kind=sentences&language=english&",
    ),
  );
  await page.getByRole("textbox", { name: "Search term" }).fill("Class begins");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  expect((await sentenceResponse).ok()).toBe(true);
  await expect(page.getByText("Up to 30 matching source records.")).toBeVisible();
  await kind.getByRole("tab", { name: "Sentences", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(kind.getByRole("tab", { name: "All", exact: true })).toBeFocused();

  // The All scope searches every index and groups the merged results.
  await language.getByRole("tab", { name: "All", exact: true }).click();
  const allResponse = page.waitForResponse((value) =>
    value.url().includes("/api/corpus/search?kind=all&language=all&"),
  );
  await page.getByRole("textbox", { name: "Search term" }).fill("你");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  expect((await allResponse).ok()).toBe(true);
  for (const group of ["Vocabulary", "Grammar", "Sentences"])
    await expect(
      page.locator(".search-group-title").filter({ hasText: group }),
    ).toBeVisible();

  await page.setViewportSize(phoneViewport);
  await page.goto("/writing?character=习&source=dc2-ec1-l04-v003");
  await expectRevealed(page);
  const character = page.getByRole("button", { name: "Choose a source character", exact: true });
  await expect(character).toHaveText("习");
  await character.click();
  await expect(page.getByRole("option", { name: "学", exact: true })).toBeVisible();
  await page.screenshot({ path: ".impeccable/review/mobile-select-writing.png", animations: "disabled" });
  const menu = await page.getByRole("listbox").boundingBox();
  expect(menu!.x).toBeGreaterThanOrEqual(0);
  expect(menu!.x + menu!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(menu!.height).toBeLessThanOrEqual(321);
  await page.getByRole("option", { name: "学", exact: true }).click();
  await expect(character).toHaveText("学");
  await expect(page).toHaveURL(/character=%E5%AD%A6&source=dc2-ec1-l04-v003$/);
  await expect(page.getByText("学习", { exact: true })).toBeVisible();

  await page.goto("/lessons/4");
  await expectRevealed(page);
  await expect(page.locator(".reader")).toHaveClass(/font-large/);
  await page.getByRole("button", { name: "Original source", exact: true }).click();
  const source = await sourceLesson(4);
  await page.getByRole("button", { name: "Open section map" }).click();
  const map = page.getByRole("dialog", { name: "Lesson sections" });
  await expect(map.locator(".lesson-map-link")).toHaveCount(source.sections.length);
  await map.locator(".lesson-map-link").nth(2).click();
  await expect.poll(async () => (await records(page, "lessonProgress"))[0]?.lastSectionId)
    .toBe(source.sections[2].id);
  const target = page.locator(`[id="${source.sections[2].id}"]`);
  await expect.poll(async () => (await target.boundingBox())!.y)
    .toBeLessThan(page.viewportSize()!.height / 2);
  expect((await target.boundingBox())!.y).toBeGreaterThanOrEqual(0);
  await page.locator(`[id="${source.sections[0].id}"]`)
    .evaluate((section) => section.scrollIntoView());
  await expect.poll(async () => (await records(page, "lessonProgress"))[0]?.lastSectionId)
    .toBe(source.sections[0].id);

  // The portal is also bounded on desktop, with a distinct highlighted choice.
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await desktop.goto(`${baseURL}/settings`);
  await expectRevealed(desktop);
  await desktop.getByRole("combobox", { name: "Chinese text size" }).click();
  await expect(desktop.getByRole("listbox")).toBeVisible();
  await desktop.screenshot({ path: ".impeccable/review/desktop-select-settings.png", animations: "disabled" });
  await desktop.close();
  expect(errors).toEqual([]);
});

test("source order, pinyin preference, vocabulary focus, and persisted review", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lessons/4");
  await expectRevealed(page);
  await page.getByRole("button", { name: "Original source", exact: true }).click();
  const source = await sourceLesson(4);
  await expect(page.locator(".lesson-section")).toHaveCount(
    source.sections.length,
  );
  expect(
    await page
      .locator(".lesson-section")
      .evaluateAll((nodes) => nodes.map((node) => node.id)),
  ).toEqual(source.sections.map((section: { id: string }) => section.id));
  await page.getByRole("button", { name: "Learning", exact: true }).click();
  const pinyin = page.getByRole("checkbox", { name: "Pinyin", exact: true });
  await expect(pinyin).toBeChecked();
  await page.getByText("Pinyin", { exact: true }).click();
  await expect(pinyin).not.toBeChecked();
  await page.reload();
  await expectRevealed(page);
  await expect(pinyin).not.toBeChecked();
  await pinyin.click();
  await expect(pinyin).toBeChecked();
  await expect(page.locator(".reader")).not.toHaveClass(/hide-pinyin/);
  const vocabulary = page.getByRole("button", {
    name: "Explore 学习",
    exact: true,
  });
  await vocabulary.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Practice writing 习", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add to vocabulary review", exact: true })
    .click();
  await expect(
    page.getByText("Added to your vocabulary review.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close vocabulary" }).click();
  await expect(vocabulary).toBeFocused();
  await page.goto("/review");
  await expectRevealed(page);
  await page.getByRole("button", { name: "Reveal source meaning" }).click();
  const ratings = page.locator(".rating-buttons button");
  await expect(ratings).toHaveCount(4);
  for (const rating of await ratings.all()) {
    await expect(rating).toHaveAttribute("data-variant", "secondary");
  }
  await page.getByRole("button", { name: "Good", exact: true }).click();
  await expect
    .poll(async () => (await records(page, "reviewLogs")).length)
    .toBe(1);
  expect(errors).toEqual([]);
});

test("scored responses are immutable once saved", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lessons/4");
  await expectRevealed(page);
  const section = page.locator("#dc2-ec1-l04-s13");
  const scored = page
    .locator(".source-group")
    .filter({ has: page.locator("#dc2-ec1-l04-ex02-item-1") });
  await expect(
    scored.getByRole("button", { name: "Check answers", exact: true }),
  ).toBeVisible();
  await expect(scored.locator(".exercise-feedback")).toHaveCount(0);
  await expect(scored.locator(".exercise-score-value")).toHaveCount(0);

  await chooseOption(page, "dc2-ec1-l04-ex02-item-1", "呢 ne");
  await chooseOption(page, "dc2-ec1-l04-ex02-item-2", "吗 ma");
  await chooseOption(page, "dc2-ec1-l04-ex02-item-3", "谁 shéi");
  await chooseOption(page, "dc2-ec1-l04-ex02-item-4", "哪 nǎ");
  await chooseOption(page, "dc2-ec1-l04-ex02-item-5", "哪 nǎ");
  await scored
    .getByRole("button", { name: "Check answers", exact: true })
    .click();
  await expect(scored.locator(".exercise-score-value")).toBeVisible();
  const partialText = await scored
    .locator(".exercise-score-value")
    .textContent();
  const partialScore = Number.parseInt(partialText?.match(/\d+/)?.[0] ?? "", 10);
  expect(partialScore).toBeLessThan(100);
  await expect(scored.locator(".exercise-feedback.wrong")).not.toHaveCount(0);
  await expect(scored.locator(".exercise-feedback.correct")).not.toHaveCount(
    0,
  );

  await chooseOption(page, "dc2-ec1-l04-ex02-item-5", "什么 shénme");
  await chooseOption(page, "dc2-ec1-l04-ex02-item-6", "吗 ma");
  await chooseOption(page, "dc2-ec1-l04-ex02-item-7", "谁 shéi");
  await chooseOption(page, "dc2-ec1-l04-ex02-item-8", "什么 shénme");
  await scored
    .getByRole("button", { name: "Check answers", exact: true })
    .click();
  await expect
    .poll(async () => {
      const text = await scored
        .locator(".exercise-score-value")
        .textContent();
      return Number.parseInt(text?.match(/\d+/)?.[0] ?? "", 10);
    })
    .toBe(100);
  await expect(scored.locator(".exercise-feedback.wrong")).toHaveCount(0);
  await scored.getByRole("button", { name: "Save attempt", exact: true }).click();
  await expect
    .poll(
      async () =>
        (
          await records(page, "exerciseAttempts")
        ).filter(
          (attempt) =>
            attempt.exerciseId === "dc2-ec1-l04-ex02" &&
            attempt.completed === true,
        ).length,
    )
    .toBe(1);
  const saved = (
    await records(page, "exerciseAttempts")
  ).find(
    (attempt) =>
      attempt.exerciseId === "dc2-ec1-l04-ex02" &&
      attempt.completed === true,
  )!;
  expect(saved.grading).toBe("scored");
  expect(saved.score).toBe(100);
  const savedResponses = saved.responses as {
    itemId: string;
    value: string;
  }[];
  expect(savedResponses).toHaveLength(8);
  expect(
    savedResponses.find((entry) => entry.itemId === "dc2-ec1-l04-ex02-i05")
      ?.value,
  ).toBe("什么 shénme");
  const itemResults = saved.itemResults as { correct: boolean }[];
  expect(itemResults).toHaveLength(8);
  expect(itemResults.every((result) => result.correct)).toBe(true);

  // The score is practice feedback; it does not mark the section studied.
  await expect(
    section.getByRole("button", { name: "Mark studied", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  const progress = (await records(page, "lessonProgress")).find(
    (record) => record.lessonId === "dc2-ec1-l04",
  );
  const completedSections =
    (progress?.completedSectionIds as string[] | undefined) ?? [];
  expect(completedSections).not.toContain("dc2-ec1-l04-s13");

  await page.reload();
  await expectRevealed(page);
  await expect(page.locator("#dc2-ec1-l04-ex02-item-1")).toContainText("呢 ne");
  await expect(page.locator("#dc2-ec1-l04-ex02-item-5")).toContainText(
    "什么 shénme",
  );
  await expect(page.locator("#dc2-ec1-l04-ex02-item-8")).toContainText(
    "什么 shénme",
  );
  await expect(scored.locator(".exercise-score-value")).toContainText(
    /\b100\s*\/\s*100\b/,
  );
  await expect(scored.locator(".exercise-feedback.correct")).toHaveCount(8);
  await expect(
    scored.getByRole("button", { name: "Save attempt", exact: true }),
  ).toHaveCount(0);
  const reloaded = (
    await records(page, "exerciseAttempts")
  ).find(
    (attempt) =>
      attempt.exerciseId === "dc2-ec1-l04-ex02" &&
      attempt.completed === true,
  )!;
  expect(reloaded.score).toBe(100);
  expect(
    (reloaded.responses as { itemId: string; value: string }[]).find(
      (entry) => entry.itemId === "dc2-ec1-l04-ex02-i01",
    )?.value,
  ).toBe("呢 ne");

  // A completed score stays immutable; edits start a separate draft.
  await chooseOption(page, "dc2-ec1-l04-ex02-item-1", "吗 ma");
  const immutable = (
    await records(page, "exerciseAttempts")
  ).find(
    (attempt) =>
      attempt.exerciseId === "dc2-ec1-l04-ex02" &&
      attempt.completed === true,
  )!;
  expect(immutable.score).toBe(100);
  expect(
    (immutable.responses as { itemId: string; value: string }[]).find(
      (entry) => entry.itemId === "dc2-ec1-l04-ex02-i01",
    )?.value,
  ).toBe("呢 ne");
  expect(errors).toEqual([]);
});

test("ungraded personal responses persist across reloads", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lessons/4");
  await expectRevealed(page);
  // Exercises without supplied keys keep the ungraded personal-response path.
  const legacy = page
    .locator(".source-group")
    .filter({ has: page.locator("#response-dc2-ec1-l04-ex03") });
  await expect(
    legacy.getByRole("button", { name: "Check answers", exact: true }),
  ).toHaveCount(0);
  await page.locator("#response-dc2-ec1-l04-ex03").fill("1. 我不学习汉语。");
  await legacy
    .getByRole("button", { name: "Save response", exact: true })
    .click();
  await expect
    .poll(async () =>
      (await records(page, "exerciseAttempts")).some(
        (attempt) =>
          attempt.exerciseId === "dc2-ec1-l04-ex03" &&
          attempt.completed === true,
      ),
    )
    .toBe(true);
  await page.reload();
  await expectRevealed(page);
  await expect(page.locator("#response-dc2-ec1-l04-ex03")).toHaveValue(
    "1. 我不学习汉语。",
  );
  const legacySaved = (await records(page, "exerciseAttempts")).find(
    (attempt) =>
      attempt.exerciseId === "dc2-ec1-l04-ex03" &&
      attempt.completed === true,
  )!;
  expect(legacySaved.grading).toBe("ungraded");
  expect(legacySaved.score).toBeUndefined();
  expect(errors).toEqual([]);
});

test("touch quiz, separate writing review, rapid switching, and unsupported geometry", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "The exact touch path uses Chromium CDP; real iOS touch acceptance is documented separately.",
  );
  await page.goto("/writing?character=习&source=dc2-ec1-l04-s14");
  await expectRevealed(page);
  await expect(
    page.getByRole("button", { name: "Practice writing", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Practice writing", exact: true })
    .click();
  await drawCharacter(page, context, "习");
  await expect(page.locator(".practice-feedback")).toContainText(
    "Practice saved.",
  );
  const attempts = await records(page, "writingAttempts");
  expect(
    attempts.some(
      (attempt) =>
        attempt.character === "习" &&
        attempt.completed === true &&
        attempt.totalStrokes === 3,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Add to writing review" }).click();
  await expect(page.locator(".practice-feedback")).toContainText(
    "separate writing review",
  );
  await page.goto("/writing?character=汉&source=dc2-ec1-l04-v010");
  await expectRevealed(page);
  await expect(
    page.getByRole("button", { name: "Practice writing", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Next character", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Practice writing", exact: true }),
  ).toBeEnabled();
  expect(
    await page
      .locator(".writing-canvas")
      .evaluate((node) => getComputedStyle(node).touchAction),
  ).toBe("none");
  expect(
    await page
      .locator("body")
      .evaluate((node) => getComputedStyle(node).touchAction),
  ).toBe("auto");
  await page.goto("/writing?character=𠮷");
  await expectRevealed(page);
  await expect(page.locator(".practice-feedback")).toContainText(
    "No stroke geometry",
  );
  await expect(
    page.getByRole("navigation", { name: "Mobile navigation" }),
  ).toBeVisible();
});

test("backup export and restore keep learner records", async ({ page }) => {
  await page.goto("/lessons/4");
  await expectRevealed(page);
  await page
    .locator("#dc2-ec1-l04-s03")
    .getByRole("button", { name: "Mark studied", exact: true })
    .click();
  await expect
    .poll(async () => (await records(page, "lessonProgress")).length)
    .toBe(1);
  await page.goto("/vocabulary");
  await expectRevealed(page);
  await page.getByRole("textbox", { name: "Search term" }).fill("xuexi");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("button", { name: "Explore 学习", exact: true }).click();
  await page.getByRole("button", { name: "Add to vocabulary review" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Added to your vocabulary review.",
  );
  const exported = page.waitForEvent("download");
  await page.goto("/settings");
  await expectRevealed(page);
  await page.getByRole("button", { name: "Export backup" }).click();
  const file = await exported;
  const path = await file.path();
  if (!path) throw new Error("Backup file missing");
  // Clear local learner records, then restore them from the exported file.
  await page.evaluate(async () => {
    const opened = Promise.withResolvers<IDBDatabase>();
    const request = indexedDB.open("chinese-learning-v1");
    request.onsuccess = () => opened.resolve(request.result);
    request.onerror = () => opened.reject(request.error);
    const database = await opened.promise;
    const names = ["lessonProgress", "reviewCards", "reviewLogs"];
    const transaction = database.transaction(names, "readwrite");
    for (const name of names) transaction.objectStore(name).clear();
    const complete = Promise.withResolvers<void>();
    transaction.oncomplete = () => complete.resolve();
    await complete.promise;
    database.close();
  });
  await expect
    .poll(async () => (await records(page, "lessonProgress")).length)
    .toBe(0);
  await page.locator("input[type=file]").setInputFiles(path);
  await page.getByRole("button", { name: "Restore selected backup" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Restored/ })).toContainText("Restored");
  expect((await records(page, "lessonProgress")).length).toBe(1);
  expect((await records(page, "reviewCards")).length).toBe(1);
  await page.goto("/lessons/4");
  await expectRevealed(page);
  await expect(
    page
      .locator("#dc2-ec1-l04-s03")
      .getByRole("button", { name: "Studied · undo", exact: true }),
  ).toBeVisible();
});

test("desktop and phone capture in one inspection batch", async ({
  page,
  browser,
  baseURL,
}) => {
  await mkdir(".impeccable/review", { recursive: true });
  await page.goto("/");
  await expectRevealed(page);
  await expect(
    page.getByRole("heading", { name: "Your study space" }),
  ).toBeVisible();
  await page.screenshot({
    path: ".impeccable/review/mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  // Verify tablet widths: 760px, 768px, 820px have no overflow
  const tablet = await browser.newPage({
    viewport: { width: 768, height: 1024 },
  });
  for (const width of [760, 768, 820]) {
    await tablet.setViewportSize({ width, height: 1024 });
    await tablet.goto(`${baseURL}/`);
    await expectRevealed(tablet);
    await expect(tablet.getByRole("heading", { name: "Your study space" })).toBeVisible();
    await expect(tablet.locator("[data-lesson-row]")).toHaveCount(3);
    expect(
      await tablet.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  await tablet.screenshot({
    path: ".impeccable/review/tablet.png",
    fullPage: true,
  });
  await tablet.close();

  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  await desktop.goto(`${baseURL}/`);
  await expectRevealed(desktop);
  await expect(
    desktop.getByRole("heading", { name: "Your study space" }),
  ).toBeVisible();
  await desktop.screenshot({
    path: ".impeccable/review/desktop.png",
    fullPage: true,
  });
  expect(
    await desktop.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);

  // Check desktop active indicators for Vocabulary and Settings
  await desktop.goto(`${baseURL}/vocabulary`);
  await expectRevealed(desktop);
  await expect(
    desktop.locator('.desktop-nav a[href="/vocabulary"][aria-current="page"]'),
  ).toBeVisible();
  await desktop.goto(`${baseURL}/settings`);
  await expectRevealed(desktop);
  await expect(
    desktop.locator('.desktop-nav a[href="/settings"][aria-current="page"]'),
  ).toBeVisible();

  await page.goto("/lessons/4");
  await expectRevealed(page);
  await expect(
    page.getByRole("heading", { name: "你学习法语吗", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: ".impeccable/review/mobile-reader.png" });
  await page.getByRole("button", { name: "Explore 学习", exact: true }).click();
  await page.screenshot({ path: ".impeccable/review/mobile-vocabulary.png" });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Explore 学习", exact: true })).toBeFocused();

  // Mobile writing positioning check
  await page.goto("/writing?character=习&source=dc2-ec1-l04-s14");
  await expectRevealed(page);
  await expect(
    page.getByRole("button", { name: "Practice writing", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Practice writing", exact: true }).click();
  const canvasBox = await page.locator(".writing-canvas").boundingBox();
  const navBox = await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .boundingBox();
  expect(canvasBox).not.toBeNull();
  expect(navBox).not.toBeNull();
  expect(canvasBox!.y).toBeGreaterThanOrEqual(0);
  expect(canvasBox!.y + canvasBox!.height).toBeLessThan(navBox!.y);
  await page.screenshot({ path: ".impeccable/review/mobile-writing.png" });

  // Source search has its own tab; Express belongs to Learn.
  await page.goto("/vocabulary");
  await expectRevealed(page);
  await expect(page.getByRole("link", { name: "Back to Express Learn" })).toBeVisible();
  await page.getByRole("link", { name: "Back to Express Learn" }).click();
  await expect(page.locator('.bottom-nav a[href="/learn"][aria-current="page"]')).toBeVisible();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const labelsFit = await page.locator(".bottom-nav a").evaluateAll((links) => {
      const labels = links.map((link) => link.querySelector("span")!.getBoundingClientRect());
      return links.every((link, index) => {
        const label = labels[index];
        return label.left >= 0 && label.right <= window.innerWidth &&
          link.getBoundingClientRect().width >= 44 &&
          (index === 0 || label.left - labels[index - 1].right >= 4);
      });
    });
    expect(labelsFit).toBe(true);
  }
  await page.goto("/settings");
  await expectRevealed(page);
  await expect(page.locator('.header-settings[aria-current="page"]')).toBeVisible();

  await desktop.close();
});

test("curated learning keeps usable material, labeled English, and complete source access", async ({ page }) => {
  await page.goto("/lessons/15");
  await expectRevealed(page);
  await expect(page.getByRole("button", { name: "Learning", exact: true })).toHaveAttribute("aria-pressed", "true");
  const exerciseSection = page.locator("#dc2-ec1-l15-s10");
  await expect(exerciseSection).toBeVisible();
  const readingEnglish = page.locator("#dc2-ec1-l15-s02 .dialogue-content [data-learning-translation]");
  await expect(readingEnglish).toContainText("Zhu Yun");
  const meanings = page.getByRole("checkbox", { name: "Meanings", exact: true });
  await meanings.click();
  await expect(readingEnglish).toBeHidden();

  await page.getByRole("button", { name: "Original source", exact: true }).click();
  await expect(exerciseSection).toContainText("选择合适的助动词填空");
  await expect(exerciseSection).toContainText("听读辨调");
  await expect(exerciseSection.getByRole("heading", { name: /^Exercise [1-7]$/ })).toHaveCount(7);
  await expect(exerciseSection.getByRole("heading", { name: "Exercise 1", exact: true })).toBeVisible();
  await expect(page.locator("[data-learning-translation]")).toHaveCount(0);
  // The record the server hands out stays canonical: learning aids never reach it.
  const canonical = await (await page.request.get("/api/corpus/items/dc2-ec1-l15-t001")).json();
  expect(canonical.data.id).toBe("dc2-ec1-l15-t001");
  expect(canonical.data.translation).toBeUndefined();
  await page.getByRole("button", { name: "Learning", exact: true }).click();
  await meanings.click();
  await expect(exerciseSection.getByRole("heading", { name: "Exercise 1", exact: true })).toHaveCount(0);
  await expect(exerciseSection).not.toContainText("听读辨调");
  await expect(page.locator("#dc2-ec1-l15-ex03-i01-blank-1")).toBeVisible();
  await expect(page.locator("#dc2-ec1-l15-ex04-item-1")).toBeVisible();
  await expect(page.locator("#dc2-ec1-l15-ex05-item-1")).toBeVisible();

  const optionalExercises = exerciseSection.locator(".optional-practice");
  await expect(optionalExercises).toHaveCount(1);
  await expect(page.locator("#dc2-ec1-l15-ex07-self-rated")).toBeHidden();
  await optionalExercises.locator("summary").click();
  await expect(page.locator("#dc2-ec1-l15-ex07-self-rated")).toBeVisible();
  await expect(exerciseSection.getByText("说一说，写一写")).toBeVisible();
  await expect(
    exerciseSection.locator(".source-group")
      .filter({ has: page.locator("#dc2-ec1-l15-ex07-self-rated") })
      .getByRole("button", { name: "Save self-rated practice", exact: true }),
  ).toBeVisible();

  await expect(page.locator("#dc2-ec1-l15-s11")).toBeHidden();
  await page.locator(".reader > .optional-practice > summary").click();
  await expect(page.locator("#dc2-ec1-l15-s11")).toBeVisible();
  await expect(page.locator(".reader > .optional-practice").getByRole("button", { name: "Mark studied", exact: true })).toHaveCount(0);

  await page.goto("/lessons/6");
  await expectRevealed(page);
  const measureWord = page.locator("#dc2-ec1-l06-s10").getByRole("button", { name: "Explore 书", exact: true });
  await expect(measureWord).toContainText("Measure words: 本");
  await measureWord.click();
  await expect(page.getByRole("dialog")).toContainText("Measure words: 本");
  await page.getByRole("button", { name: "Close vocabulary" }).click();

  await page.goto("/lessons/12");
  await expectRevealed(page);
  await expect(page.locator("#dc2-ec1-l12-s10")).toContainText("你的爱好是什么？请把你的爱好写下来");
});

test("resume reveals saved reference and optional positions without losing core progress", async ({ page }) => {
  await page.goto("/lessons/15");
  await expectRevealed(page);
  const studied = page.locator("#dc2-ec1-l15-s01").getByRole("button", { name: "Mark studied", exact: true });
  await studied.click();
  await expect(page.locator("#dc2-ec1-l15-s01").getByRole("button", { name: "Studied · undo", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Original source", exact: true }).click();
  const mapTrigger = page.getByRole("button", { name: "Open section map" });
  const map = page.getByRole("dialog", { name: "Lesson sections" });
  await mapTrigger.click();
  await map.getByRole("link", { name: /^10\. Comprehensive Exercises/ }).click();
  await expect.poll(async () => (await records(page, "lessonProgress"))[0]?.lastSectionId)
    .toBe("dc2-ec1-l15-s10");
  await page.goto("/lessons/15?resume=1");
  await expectRevealed(page);
  await expect(page.getByRole("button", { name: "Learning", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#dc2-ec1-l15-s10")).toBeVisible();
  await expect(page.locator("#dc2-ec1-l15-s10").getByRole("button", { name: "Mark studied", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".reader > .optional-practice")).not.toHaveAttribute("open", "");
  await mapTrigger.click();
  await expect(map.locator('[aria-current="location"]')).toHaveAttribute("href", "#dc2-ec1-l15-s10");
  await page.keyboard.press("Escape");
  expect((await records(page, "lessonProgress"))[0]?.completedSectionIds)
    .toContain("dc2-ec1-l15-s01");

  await page.locator(".reader > .optional-practice > summary").click();
  await expect(page.locator("#dc2-ec1-l15-s11")).toBeVisible();
  await mapTrigger.click();
  await map.getByRole("link", { name: /^11\. Part Two Writing Chinese Characters/ }).click();
  await expect.poll(async () => (await records(page, "lessonProgress"))[0]?.lastSectionId)
    .toBe("dc2-ec1-l15-s11");
  await page.goto("/lessons/15?resume=1");
  await expectRevealed(page);
  await expect(page.getByRole("button", { name: "Learning", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".reader > .optional-practice")).toHaveAttribute("open", "");
  await expect(page.locator("#dc2-ec1-l15-s11")).toBeVisible();
  await mapTrigger.click();
  await expect(map.locator('[aria-current="location"]')).toHaveAttribute("href", "#dc2-ec1-l15-s11");
  await page.keyboard.press("Escape");
  await expect(page.locator(".reader > .optional-practice").getByRole("button", { name: "Mark studied", exact: true })).toHaveCount(0);
  expect((await records(page, "lessonProgress"))[0]?.completedSectionIds)
    .toContain("dc2-ec1-l15-s01");
});
