import { expect, test, type Page, type BrowserContext } from "@playwright/test";
import { mkdir } from "node:fs/promises";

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
  await expect(size).toHaveText("Larger");

  await page.goto("/vocabulary");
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

  await page.goto("/writing?character=习&source=dc2-ec1-l04-v003");
  const character = page.getByRole("combobox", { name: "Choose a source character" });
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
  await expect(page.getByText("Source word:")).toContainText("学习");

  await page.goto("/lessons/4");
  await expect(page.locator(".reader")).toHaveClass(/font-large/);
  await page.getByRole("button", { name: "Original source", exact: true }).click();
  const source = await (await page.request.get("/api/corpus/lessons/4")).json();
  const jump = page.getByRole("combobox", { name: "Jump to an original source section" });
  await jump.click();
  await expect(page.getByRole("option")).toHaveCount(source.data.sections.length);
  await page.getByRole("option").nth(2).click();
  await expect(jump).toBeFocused();
  await expect.poll(async () => (await records(page, "lessonProgress"))[0]?.lastSectionId)
    .toBe(source.data.sections[2].id);
  const target = page.locator(`[id="${source.data.sections[2].id}"]`);
  await expect.poll(async () => (await target.boundingBox())!.y)
    .toBeLessThan(page.viewportSize()!.height / 2);
  expect((await target.boundingBox())!.y).toBeGreaterThanOrEqual(0);
  await page.locator(`[id="${source.data.sections[0].id}"]`)
    .evaluate((section) => section.scrollIntoView());
  await expect.poll(async () => (await records(page, "lessonProgress"))[0]?.lastSectionId)
    .toBe(source.data.sections[0].id);

  await page.route("**/api/corpus/lessons", (route) => route.fulfill({ status: 503, body: "Unavailable" }));
  await page.goto("/downloads");
  const unavailable = page.getByRole("combobox", { name: "Choose an available lesson" });
  await expect(unavailable).toBeDisabled();
  await expect(unavailable).toHaveText("Catalog unavailable offline");
  await expect(page.getByRole("alert").filter({ hasText: "The online catalog is unavailable." })).toBeVisible();

  // The portal is also bounded on desktop, with a distinct highlighted choice.
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await desktop.goto(`${baseURL}/settings`);
  await desktop.getByRole("combobox", { name: "Chinese text size" }).click();
  await expect(desktop.getByRole("listbox")).toBeVisible();
  await desktop.screenshot({ path: ".impeccable/review/desktop-select-settings.png", animations: "disabled" });
  await desktop.close();
  expect(errors).toEqual([]);
});

test("source order, vocabulary focus, ungraded responses, and persisted review", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lessons/4");
  await page.getByRole("button", { name: "Original source", exact: true }).click();
  const source = await (await page.request.get("/api/corpus/lessons/4")).json();
  await expect(page.locator(".lesson-section")).toHaveCount(
    source.data.sections.length,
  );
  expect(
    await page
      .locator(".lesson-section")
      .evaluateAll((nodes) => nodes.map((node) => node.id)),
  ).toEqual(source.data.sections.map((section: { id: string }) => section.id));
  await page.getByRole("button", { name: "Learning", exact: true }).click();
  const pinyin = page.getByRole("checkbox", { name: "Pinyin", exact: true });
  await expect(pinyin).toBeChecked();
  await page.getByText("Pinyin", { exact: true }).click();
  await expect(pinyin).not.toBeChecked();
  await page.reload();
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
    page.getByRole("link", { name: "Practice writing 习", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add to vocabulary review", exact: true })
    .click();
  await expect(
    page.getByText("Added to your vocabulary review.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close vocabulary" }).click();
  await expect(vocabulary).toBeFocused();
  await page.locator("#response-dc2-ec1-l04-ex02").fill("1. 呢\n2. 吗");
  const exercise = page
    .locator("#response-dc2-ec1-l04-ex02")
    .locator("xpath=../..");
  await exercise
    .getByRole("button", { name: "Save response", exact: true })
    .click();
  await expect(
    exercise.getByText("Response saved. This exercise is ungraded."),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator("#response-dc2-ec1-l04-ex02")).toHaveValue(
    "1. 呢\n2. 吗",
  );
  const attempts = await records(page, "exerciseAttempts");
  expect(attempts.every((attempt) => attempt.grading === "ungraded")).toBe(
    true,
  );
  await page.goto("/review");
  await page.getByRole("button", { name: "Reveal source meaning" }).click();
  const ratings = page.locator(".rating-buttons button");
  await expect(ratings).toHaveCount(4);
  for (const rating of await ratings.all()) {
    await expect(rating).toHaveAttribute("data-variant", "secondary");
  }
  const ratingColors = await ratings.evaluateAll((buttons) => buttons.map((button) => {
    const style = getComputedStyle(button);
    return `${style.color}|${style.backgroundColor}|${style.borderColor}`;
  }));
  expect(new Set(ratingColors).size).toBe(1);
  await page.getByRole("button", { name: "Good", exact: true }).click();
  await expect
    .poll(async () => (await records(page, "reviewLogs")).length)
    .toBe(1);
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
  await expect(page.locator(".practice-feedback")).toContainText(
    "No local stroke geometry",
  );
  await expect(
    page.getByRole("navigation", { name: "Mobile navigation" }),
  ).toBeVisible();
});

test("download, cold offline restart, saved writing, and backup restore", async ({
  page,
  context,
  browserName,
}) => {
  test.setTimeout(90000);
  await page.goto("/downloads?lesson=1");
  const lesson = page.getByRole("combobox", { name: "Choose an available lesson" });
  await expect(lesson).toBeEnabled();
  await lesson.click();
  await page.getByRole("option", { name: /^Lesson 4 ·/ }).click();
  await expect(lesson).toContainText("Lesson 4 ·");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => resolve(),
          { once: true },
        ),
      );
  });
  await page
    .getByRole("button", { name: "Download lesson", exact: true })
    .click();
  await expect(
    page.getByText("Ready offline, including writing.", { exact: true }),
  ).toBeVisible({ timeout: 30000 });
  const download = (await records(page, "lessonDownloads"))[0];
  expect(download.lessonId).toBe("dc2-ec1-l04");
  const cacheRequests = await page.evaluate(async () => {
    const cache = await caches.open("chinese-learning-shell");
    return (await cache.keys()).map((request) => new URL(request.url).pathname);
  });
  expect(cacheRequests.some((path) => path.startsWith("/api/corpus"))).toBe(
    false,
  );
  expect(
    cacheRequests.some(
      (path) => path.startsWith("/hanzi-data/") && path.endsWith(".json"),
    ),
  ).toBe(false);
  await context.setOffline(true);
  await page.close();
  const cold = await context.newPage();
  await cold.goto("/study?lesson=4");
  await expect(
    cold.getByRole("heading", { name: "你学习法语吗", exact: true }),
  ).toBeVisible();
  await expect(
    cold.locator("#dc2-ec1-l04-s06 .learning-translation")
      .filter({ hasText: /French/ }).first(),
  ).toBeVisible();
  await cold
    .locator("#dc2-ec1-l04-s03")
    .getByRole("button", { name: "Mark studied", exact: true })
    .click();
  await cold.reload();
  await expect(
    cold
      .locator("#dc2-ec1-l04-s03")
      .getByRole("button", { name: "Studied · undo", exact: true }),
  ).toBeVisible();
  const offlineJump = cold.getByRole("combobox", { name: "Jump to a learning section" });
  await offlineJump.click();
  await expect(cold.getByRole("option")).not.toHaveCount(0);
  await cold.keyboard.press("Escape");
  await expect(offlineJump).toBeFocused();
  await cold.goto("/writing?character=习&source=dc2-ec1-l04-s14");
  await expect(
    cold.getByRole("button", { name: "Practice writing", exact: true }),
  ).toBeEnabled();
  if (browserName === "chromium") {
    await cold
      .getByRole("button", { name: "Practice writing", exact: true })
      .click();
    await drawCharacter(cold, context, "习");
    await expect(cold.locator(".practice-feedback")).toContainText(
      "Practice saved.",
    );
  }
  await context.setOffline(false);
  await cold.goto("/settings");
  const exported = cold.waitForEvent("download");
  await cold.getByRole("button", { name: "Export backup" }).click();
  const file = await exported;
  const path = await file.path();
  if (!path) throw new Error("Backup file missing");
  await cold.locator("input[type=file]").setInputFiles(path);
  await cold.getByRole("button", { name: "Restore selected backup" }).click();
  await expect(cold.getByRole("status")).toContainText("Restored");
});

test("desktop and phone capture in one inspection batch", async ({
  page,
  browser,
  baseURL,
}) => {
  await mkdir(".impeccable/review", { recursive: true });
  await page.goto("/");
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
    await expect(tablet.getByRole("heading", { name: "Your study space" })).toBeVisible();
    await expect(tablet.locator(".lesson-row")).toHaveCount(3);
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
  await expect(
    desktop.locator('.desktop-nav a[href="/vocabulary"][aria-current="page"]'),
  ).toBeVisible();
  await desktop.goto(`${baseURL}/settings`);
  await expect(
    desktop.locator('.desktop-nav a[href="/settings"][aria-current="page"]'),
  ).toBeVisible();

  await page.goto("/lessons/4");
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

  // Mobile active indicators for Vocabulary and Settings
  await page.goto("/vocabulary");
  await expect(
    page.locator('.bottom-nav a[href="/vocabulary"][aria-current="page"]'),
  ).toBeVisible();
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
  await expect(page.locator('.header-settings[aria-current="page"]')).toBeVisible();

  await desktop.close();
});

test("curated learning keeps usable material, labeled English, and complete source access", async ({ page }) => {
  await page.goto("/lessons/15");
  await expect(page.getByRole("button", { name: "Learning", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#dc2-ec1-l15-s10")).toHaveCount(0);
  const readingEnglish = page.locator("#dc2-ec1-l15-s02 .dialogue-content .learning-translation");
  await expect(readingEnglish).toContainText("Zhu Yun");
  await expect(page.getByText("App-added English translations are learning aids, not textbook translations.", { exact: true })).toBeVisible();
  const meanings = page.getByRole("checkbox", { name: "Meanings", exact: true });
  await meanings.click();
  await expect(readingEnglish).toBeHidden();

  await page.getByRole("button", { name: "Original source", exact: true }).click();
  await expect(page.locator("#dc2-ec1-l15-s10")).toContainText("选择合适的助动词填空");
  await expect(page.locator(".learning-translation")).toHaveCount(0);
  const canonical = await (await page.request.get("/api/corpus/lessons/15")).json();
  expect(canonical.data.sections[1].content.lines[0].translation).toBeUndefined();
  await page.getByRole("button", { name: "Learning", exact: true }).click();
  await meanings.click();
  await page.locator(".reader > .optional-practice > summary").click();
  await expect(page.locator("#dc2-ec1-l15-s11")).toBeVisible();
  await expect(page.locator(".reader > .optional-practice").getByRole("button", { name: "Mark studied", exact: true })).toHaveCount(0);

  await page.goto("/lessons/6");
  const measureWord = page.locator("#dc2-ec1-l06-s10").getByRole("button", { name: "Explore 书", exact: true });
  await expect(measureWord).toContainText("Measure words: 本");
  await measureWord.click();
  await expect(page.getByRole("dialog")).toContainText("Measure words: 本");
  await page.getByRole("button", { name: "Close vocabulary" }).click();

  await page.goto("/lessons/12");
  await expect(page.locator("#dc2-ec1-l12-s10")).toContainText("你的爱好是什么？请把你的爱好写下来");
});

test("resume reveals saved reference and optional positions without losing core progress", async ({ page }) => {
  await page.goto("/lessons/15");
  const studied = page.locator("#dc2-ec1-l15-s01").getByRole("button", { name: "Mark studied", exact: true });
  await studied.click();
  await expect(page.locator("#dc2-ec1-l15-s01").getByRole("button", { name: "Studied · undo", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Original source", exact: true }).click();
  const originalJump = page.getByRole("combobox", { name: "Jump to an original source section" });
  await originalJump.click();
  await page.getByRole("option", { name: "10. Comprehensive Exercises", exact: true }).click();
  await expect.poll(async () => (await records(page, "lessonProgress"))[0]?.lastSectionId)
    .toBe("dc2-ec1-l15-s10");
  await page.goto("/lessons/15?resume=1");
  await expect(page.getByRole("button", { name: "Original source", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(originalJump).toHaveText("10. Comprehensive Exercises");
  expect((await records(page, "lessonProgress"))[0]?.completedSectionIds)
    .toContain("dc2-ec1-l15-s01");
  await expect(page.locator(".learning-translation")).toHaveCount(0);

  await page.getByRole("button", { name: "Learning", exact: true }).click();
  await page.locator(".reader > .optional-practice > summary").click();
  const learningJump = page.getByRole("combobox", { name: "Jump to a learning section" });
  await learningJump.click();
  await page.getByRole("option", { name: "11. Part Two Writing Chinese Characters", exact: true }).click();
  await expect.poll(async () => (await records(page, "lessonProgress"))[0]?.lastSectionId)
    .toBe("dc2-ec1-l15-s11");
  await page.goto("/lessons/15?resume=1");
  await expect(page.getByRole("button", { name: "Learning", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".reader > .optional-practice")).toHaveAttribute("open", "");
  await expect(learningJump).toHaveText("11. Part Two Writing Chinese Characters");
  await expect(page.locator(".reader > .optional-practice").getByRole("button", { name: "Mark studied", exact: true })).toHaveCount(0);
  expect((await records(page, "lessonProgress"))[0]?.completedSectionIds)
    .toContain("dc2-ec1-l15-s01");
});
