import { expect, type Locator, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * A streamed server page is staged in a hidden segment container until React
 * completes the boundary. That hidden copy duplicates ids and page landmarks
 * for a few frames, so strict locators wait for the reveal to remove it.
 */
export async function expectRevealed(page: Page) {
  await expect(page.locator('div[hidden][id^="S:"]')).toHaveCount(0);
}

/**
 * The canonical source lesson from the same corpus root the server reads
 * (`CHINESE_CORPUS_ROOT`, else this checkout), for comparing page structure.
 */
export async function sourceLesson(lessonNumber: number) {
  const root = process.env.CHINESE_CORPUS_ROOT || process.cwd();
  const name = `l${String(lessonNumber).padStart(2, "0")}.json`;
  return JSON.parse(await readFile(join(root, "books/dc2-ec1/lessons", name), "utf8"));
}

/**
 * Waits until the app has created the learner database and its object stores.
 * Opening the database earlier would create an empty version-1 database. The
 * check polls through `page.evaluate`: WebKit resolves `waitForFunction` with
 * an async predicate before the predicate's promise settles.
 */
export async function waitForLearnerDatabase(page: Page) {
  await expect.poll(() => page.evaluate(async () => {
    const listed = (await indexedDB.databases()).some(
      (database) => database.name === "chinese-learning-v1" && (database.version ?? 0) >= 5,
    );
    if (!listed) return false;
    const database = await new Promise<IDBDatabase | null>((resolve) => {
      const request = indexedDB.open("chinese-learning-v1");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    });
    if (!database) return false;
    const ready = database.objectStoreNames.contains("reviewCards");
    database.close();
    return ready;
  }).catch(() => false), { timeout: 15000 }).toBe(true);
}

/**
 * WebKit reports a route prefetch that a hard navigation cancels as an
 * unhandled "Fetch API cannot load … due to access control checks" rejection.
 * It is navigation noise from the test's own `page.goto`, not an app error.
 */
export function isCancelledPrefetch(message: string) {
  return /_rsc=.* due to access control checks\.?$/u.test(message);
}

/**
 * `page.goto` that tolerates a client-side transition still settling. WebKit
 * rejects a hard navigation started while a soft one is committing.
 */
export async function gotoSettled(page: Page, url: string) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await page.goto(url);
    } catch (error) {
      if (attempt >= 4 || !/interrupted by another navigation/u.test(String(error))) throw error;
      await page.waitForLoadState("load").catch(() => undefined);
    }
  }
}

/**
 * Waits until React has attached its handlers to the element. Server-rendered
 * controls are visible before hydration, and WebKit hydrates late enough for
 * an immediate click or keystroke to be lost.
 */
export async function expectHydrated(target: Locator) {
  await expect.poll(() => target.first().evaluate(
    (element) => Object.keys(element).some((key) => key.startsWith("__reactProps$")),
  ).catch(() => false), { timeout: 15000 }).toBe(true);
}

/** Opens the reader's View menu (layout and display switches) if it is closed
 * and returns it. */
export async function openReaderView(page: Page) {
  const menu = page.getByRole("dialog", { name: "Reading view" });
  const trigger = page.getByRole("button", { name: "View", exact: true });
  await expectHydrated(trigger);
  // A closing menu can still be visible while it animates out; the trigger's
  // state is the reliable signal.
  if ((await trigger.getAttribute("aria-expanded")) !== "true") await trigger.click();
  await expect(menu).toBeVisible();
  return menu;
}

/** Closes the reader's View menu. */
export async function closeReaderView(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Reading view" })).toBeHidden();
}

/** Chooses a reader layout from the View menu and closes the menu. */
export async function setReaderLayout(page: Page, layout: "Paged" | "Full page") {
  const menu = await openReaderView(page);
  const button = menu.getByRole("button", { name: layout, exact: true });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
}

/** Searches from whichever field the width shows: the page field on phones,
 * the rail's field from 760px. Enter commits the term. */
export async function searchFor(page: Page, term: string) {
  const pageField = page.locator("#search-query");
  const field = (await pageField.isVisible()) ? pageField : page.getByRole("searchbox", { name: "Search words, grammar, sentences" });
  await field.fill(term);
  await field.press("Enter");
}

/** The Lantern Haven arrival scene shows once on a first visit; tests that start at the landing skip it. */
export async function markArrivalSeen(page: Page) {
  await page.addInitScript(() => window.localStorage.setItem("express-arrival-seen:hsk-1", "1"));
}
