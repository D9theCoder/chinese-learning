import { expect, type Page } from "@playwright/test";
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
