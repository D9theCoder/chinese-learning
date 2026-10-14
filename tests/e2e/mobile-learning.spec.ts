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

test("source order, vocabulary focus, ungraded responses, and persisted review", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/lessons/4");
  const source = await (await page.request.get("/api/corpus/lessons/4")).json();
  await expect(page.locator(".lesson-section")).toHaveCount(
    source.data.sections.length,
  );
  expect(
    await page
      .locator(".lesson-section")
      .evaluateAll((nodes) => nodes.map((node) => node.id)),
  ).toEqual(source.data.sections.map((section: { id: string }) => section.id));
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
  const exercise = page.locator("#response-dc2-ec1-l04-ex02").locator("..");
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
  await page.goto("/downloads?lesson=4");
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
  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  await desktop.goto("http://127.0.0.1:3000/");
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
  await page.goto("/lessons/4");
  await expect(
    page.getByRole("heading", { name: "你学习法语吗", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: ".impeccable/review/mobile-reader.png" });
  await page.getByRole("button", { name: "Explore 学习", exact: true }).click();
  await page.screenshot({ path: ".impeccable/review/mobile-vocabulary.png" });
  await page.goto("/writing?character=习&source=dc2-ec1-l04-s14");
  await expect(
    page.getByRole("button", { name: "Practice writing", exact: true }),
  ).toBeEnabled();
  await page.screenshot({ path: ".impeccable/review/mobile-writing.png" });
  await desktop.close();
});
