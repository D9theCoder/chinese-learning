import { expect, test, type Page } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { RegionContent, RegionItem } from "@/lib/express/world/items";
import { expectRevealed, gotoSettled, isCancelledPrefetch } from "./support";

const EVIDENCE_DIR = join(process.cwd(), "test-results/evidence/stage-c2-engine");

async function loadRegionFixture(): Promise<RegionContent> {
  const raw = await readFile(join(process.cwd(), "content/express/hsk-1/r01.json"), "utf8");
  return JSON.parse(raw) as RegionContent;
}

async function drawCharacterOnCanvas(page: Page, character: string) {
  const raw = await readFile(join(process.cwd(), "public/hanzi-data", `${character}.json`), "utf8");
  const data = JSON.parse(raw) as { medians: number[][][] };
  const surface = page.locator('[data-slot="world-writing-surface"]');
  await expect(surface).toBeVisible();
  // Wait for HanziWriter to finish mounting its SVG/canvas inside the surface
  await expect.poll(async () => surface.locator("svg, canvas").count()).toBeGreaterThan(0);

  const box = await surface.boundingBox();
  expect(box).not.toBeNull();
  const width = box!.width;
  const height = box!.height;
  const padding = 18;
  const scale = (width - padding * 2) / 1024;
  const xOffset = padding;
  const yOffset = padding + 124 * scale;

  for (const stroke of data.medians) {
    if (stroke.length === 0) continue;
    const toClient = (pt: number[]) => ({
      x: box!.x + xOffset + pt[0] * scale,
      y: box!.y + (height - yOffset - pt[1] * scale),
    });
    const first = toClient(stroke[0]);
    await page.mouse.move(first.x, first.y);
    await page.mouse.down();
    for (let i = 1; i < stroke.length; i++) {
      const next = toClient(stroke[i]);
      await page.mouse.move(next.x, next.y, { steps: 6 });
    }
    await page.mouse.up();
  }
}

function exactTileText(text: string): RegExp {
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^\\s*\\d*\\s*${escaped}\\s*\\d*\\s*$`);
}

/** Boss fights ask pooled pinyin-choice items as typed pinyin (lib/express/world/session.ts). */
function asBossItem(item: RegionItem): RegionItem {
  return item.type === "pinyin-choice"
    ? { id: item.id, origin: item.origin, type: "typed-pinyin", levels: item.levels, hanzi: item.hanzi, answer: item.answer }
    : item;
}

async function solveActiveItem(page: Page, item: RegionItem, right: boolean, deferred: boolean) {
  switch (item.type) {
    case "listen-choose":
    case "meaning-choice":
    case "reverse-choice":
    case "fill-blank": {
      const choice = right
        ? item.answer
        : item.options.find((opt) => opt !== item.answer) ?? item.options[0];
      const buttons = page.getByRole("group", { name: "Answers" }).getByRole("button");
      const count = await buttons.count();
      for (let i = 0; i < count; i++) {
        const text = (await buttons.nth(i).innerText()).trim();
        if (text.includes(choice)) {
          await buttons.nth(i).click();
          return;
        }
      }
      await buttons.first().click();
      return;
    }

    case "tone-listen": {
      const tone = right ? item.answerTone : item.answerTone === 1 ? 2 : 1;
      const matcher = tone === 5 ? /Neutral tone/ : new RegExp(`Tone ${tone}`);
      await page.getByRole("group", { name: "Answers" }).getByRole("button", { name: matcher }).click();
      return;
    }

    case "pinyin-choice": {
      const buttons = page.getByRole("group", { name: "Answers" }).getByRole("button");
      const count = await buttons.count();
      for (let i = 0; i < count; i++) {
        const text = (await buttons.nth(i).innerText()).trim();
        const matches = text.includes(item.answer);
        if ((right && matches) || (!right && !matches)) {
          await buttons.nth(i).click();
          return;
        }
      }
      await buttons.first().click();
      return;
    }

    case "typed-pinyin": {
      const input = page.getByRole("textbox", { name: "Pinyin answer" });
      await input.fill(right ? item.answer : "zzzz");
      if (!deferred) {
        await page.getByRole("button", { name: "Check", exact: true }).click();
      }
      return;
    }

    case "scramble": {
      const tiles = right ? item.answer : [...item.tiles].reverse();
      const bank = page.getByRole("group", { name: "Word bank" });
      for (const tile of tiles) {
        await bank.locator("button:not([disabled])").filter({ hasText: tile }).first().click();
      }
      if (!deferred) {
        await page.getByRole("button", { name: "Check", exact: true }).click();
      }
      return;
    }

    case "match-pairs": {
      const chineseGroup = page.getByRole("group", { name: "Chinese words" }).getByRole("button");
      const meaningsGroup = page.getByRole("group", { name: "Meanings" }).getByRole("button");
      const count = await chineseGroup.count();
      // Read rendered pairs directly when failing; match accurately via indexed lookup when passing
      if (right) {
        const wordsMap = await page.evaluate(async () => {
          const res = await fetch("/api/corpus/express/regions/hsk-1/r01?lang=en");
          const env = (await res.json()) as { data?: { words?: Record<string, { hanzi: string; meaning: string }> } };
          return env.data?.words ?? {};
        });
        for (const wordId of item.wordIds) {
          const meta = wordsMap[wordId];
          if (!meta) continue;
          // Whole-text match, so 你 never hits 你们 (deferred tiles may add a pair number).
          await chineseGroup.filter({ hasText: exactTileText(meta.hanzi) }).first().click();
          await meaningsGroup.filter({ hasText: exactTileText(meta.meaning) }).first().click();
        }
      } else {
        for (let i = 0; i < count; i++) {
          await chineseGroup.nth(i).click();
          await meaningsGroup.nth((i + 1) % count).click();
        }
      }
      return;
    }

    case "handwriting": {
      await drawCharacterOnCanvas(page, item.character);
      return;
    }
  }
}

async function readCurrentWorldSession(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("chinese-learning-v1");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const session = await new Promise<{
      paper?: { seed: string; itemIds: string[] };
      position?: number;
    } | null>((resolve) => {
      const tx = db.transaction("worldSessions", "readonly");
      const getReq = tx.objectStore("worldSessions").get("current");
      getReq.onsuccess = () => resolve((getReq.result as { paper?: { seed: string; itemIds: string[] }; position?: number }) ?? null);
      getReq.onerror = () => resolve(null);
    });
    db.close();
    return session;
  });
}

async function readWorldNode(page: Page, nodeId: string) {
  return page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open("chinese-learning-v1");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const row = await new Promise<{ id: string; done?: boolean; stars?: number; bestScore?: number; attempts?: number } | null>((resolve) => {
      const tx = db.transaction("worldNodes", "readonly");
      const getReq = tx.objectStore("worldNodes").get(id);
      getReq.onsuccess = () => resolve((getReq.result as { id: string; done?: boolean; stars?: number; bestScore?: number; attempts?: number }) ?? null);
      getReq.onerror = () => resolve(null);
    });
    db.close();
    return row;
  }, nodeId);
}

async function assertStepFitsMobileViewport(page: Page, contextLabel: string) {
  const metrics = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollWidth, `${contextLabel}: horizontal overflow`).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.scrollHeight, `${contextLabel}: vertical overflow on 390x844`).toBeLessThanOrEqual(metrics.innerHeight);
}

test.describe("Express world player E2E", () => {
  test.use({ serviceWorkers: "block" });

  test("plays all 5 HSK 1 Region 1 levels cleanly at 390x844, preserves theme parity, and toggles SFX in settings", async ({ page }) => {
    test.slow();
    await mkdir(EVIDENCE_DIR, { recursive: true });
    const errors: string[] = [];
    page.on("pageerror", (error) => { if (!isCancelledPrefetch(String(error))) errors.push(String(error)); });

    const region = await loadRegionFixture();
    const poolById = new Map(region.pool.map((item) => [item.id, item]));

    await page.setViewportSize({ width: 390, height: 844 });
    await gotoSettled(page, "/express/hsk-1/r01/l1");
    await expectRevealed(page);
    await expect(page.locator(".world-player")).toBeVisible();

    // Check fixed cosmic palette identity across light & dark themes on .world-player.
    // The player remounts once after first paint, so both reads happen in one synchronous evaluate.
    const palettes = await page.evaluate(() => {
      const read = () => {
        const style = getComputedStyle(document.querySelector(".world-player")!);
        return { bg: style.backgroundColor, color: style.color };
      };
      const root = document.documentElement;
      root.setAttribute("data-theme", "light");
      const light = read();
      root.setAttribute("data-theme", "dark");
      const dark = read();
      root.setAttribute("data-theme", "light");
      return { light, dark };
    });
    expect(palettes.light.bg).not.toBe("");
    expect(palettes.dark).toEqual(palettes.light);

    await page.screenshot({ path: join(EVIDENCE_DIR, "mobile-level-word.png") });

    for (const level of region.levels) {
      if (level.index > 1) {
        await gotoSettled(page, `/express/hsk-1/r01/l${level.index}`);
        await expectRevealed(page);
        await expect(page.locator(".world-player")).toBeVisible();
      }

      for (let stepIdx = 0; stepIdx < level.steps.length; stepIdx++) {
        const step = level.steps[stepIdx];
        await expect(page.getByText(`${stepIdx + 1} / ${level.steps.length}`)).toBeVisible();
        await assertStepFitsMobileViewport(page, `r01-l${level.index}-step-${stepIdx + 1}-${step.kind}`);

        if (level.index === 1 && stepIdx === 5) {
          await page.screenshot({ path: join(EVIDENCE_DIR, "mobile-level-practice.png") });
        }

        if (step.kind === "practice") {
          const item = poolById.get(step.itemId)!;
          await solveActiveItem(page, item, true, false);
          await expect(page.locator('[data-slot="result-band"]')).toBeVisible();
          await assertStepFitsMobileViewport(page, `r01-l${level.index}-step-${stepIdx + 1}-result`);
          await page.getByRole("button", { name: "Continue", exact: true }).click();
        } else {
          const btnName = stepIdx === level.steps.length - 1 ? "Finish level" : "Next";
          await page.getByRole("button", { name: btnName, exact: true }).click();
        }
      }

      await expect(page.getByRole("heading", { name: "Level complete" })).toBeVisible();
      // Every answer was right: three stars, and Ge-chan cheers.
      await expect(page.locator('[data-stars="3"] [data-cast="ge-chan"][data-mood="cheer"]')).toBeVisible();
      await expect(page.getByText("A perfect run. Three stars!")).toBeVisible();

      const savedNode = await readWorldNode(page, `hsk-1-r01-l${level.index}`);
      expect(savedNode?.done).toBe(true);
      expect(savedNode?.stars).toBe(3);
    }

    // Verify Sound Effects toggle persists in Settings -> #sound
    await gotoSettled(page, "/settings?section=sound");
    const soundSwitch = page.getByRole("switch", { name: "Sound effects" });
    await expect(soundSwitch).toBeChecked();
    await soundSwitch.click();
    await expect(soundSwitch).not.toBeChecked();
    await page.reload();
    await expect(page.getByRole("switch", { name: "Sound effects" })).not.toBeChecked();

    expect(errors).toEqual([]);
  });

  test("defers feedback in assessment, passes and fails boss with retries, supports offline cached region, and captures desktop evidence", async ({ page, browser, baseURL }) => {
    test.slow();
    await mkdir(EVIDENCE_DIR, { recursive: true });
    const errors: string[] = [];
    page.on("pageerror", (error) => { if (!isCancelledPrefetch(String(error))) errors.push(String(error)); });

    const region = await loadRegionFixture();
    const poolById = new Map(region.pool.map((item) => [item.id, item]));

    await page.setViewportSize({ width: 390, height: 844 });

    // 1. Assessment runner (deferred mode, new seed on Retry, never clears region)
    await gotoSettled(page, "/express/hsk-1/r01/a1");
    await expectRevealed(page);
    await expect(page.getByText("6 questions. A duel with the boss's shadow, to get ready.")).toBeVisible();
    const initialAssessSession = await readCurrentWorldSession(page);
    const initialAssessSeed = initialAssessSession?.paper?.seed;
    expect(initialAssessSeed).toBeTruthy();

    await page.getByRole("button", { name: "Start the duel", exact: true }).click();
    const assessItems = initialAssessSession!.paper!.itemIds;
    for (let i = 0; i < assessItems.length; i++) {
      const item = poolById.get(assessItems[i])!;
      await solveActiveItem(page, item, true, true);
      // Must NOT show instant result band or Correct/Missed feedback mid-paper
      await expect(page.locator('[data-slot="result-band"]')).toHaveCount(0);
      await expect(page.getByText("Correct", { exact: true })).toHaveCount(0);
      await expect(page.getByText("Missed", { exact: true })).toHaveCount(0);
      if (i < assessItems.length - 1) {
        await page.getByRole("button", { name: "Next", exact: true }).click();
      } else {
        await page.getByRole("button", { name: "Submit", exact: true }).click();
      }
    }

    // The reveal plays the answers back; Skip jumps to the ending.
    await page.getByRole("button", { name: "Skip", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Shadow duel complete" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Answer key" })).toBeVisible();
    await expect(page.locator("[data-answer-item]")).toHaveCount(6);

    await page.getByRole("button", { name: "Retry", exact: true }).click();
    const retriedAssessSession = await readCurrentWorldSession(page);
    expect(retriedAssessSession?.paper?.seed).not.toBe(initialAssessSeed);

    // 2. Boss runner: fail first (<75), then Retry and defeat (>=75)
    await gotoSettled(page, "/express/hsk-1/r01/boss");
    await expectRevealed(page);
    await expect(page.getByText("12 questions. Beat it with 75% or more.")).toBeVisible();
    await page.screenshot({ path: join(EVIDENCE_DIR, "mobile-boss-intro.png") });

    const bossSession1 = await readCurrentWorldSession(page);
    const bossItems1 = bossSession1!.paper!.itemIds;
    await page.getByRole("button", { name: "Start the fight", exact: true }).click();

    for (let i = 0; i < bossItems1.length; i++) {
      const item = asBossItem(poolById.get(bossItems1[i])!);
      // On handwriting fail path, skip or draw intentionally wrong strokes (3+ misses / or let fail on non-handwriting)
      if (item.type === "handwriting") {
        // Draw bottom-to-top bogus strokes 5 times so HanziWriter advances or fails cleanly?
        // Even easier: use real strokes for handwriting so canvas finishes fast, and answer all 10+ other items wrong (<30% total)
        await drawCharacterOnCanvas(page, item.character);
      } else {
        await solveActiveItem(page, item, false, true);
      }
      await expect(page.locator('[data-slot="result-band"]')).toHaveCount(0);
      if (i === 3) await page.screenshot({ path: join(EVIDENCE_DIR, "mobile-boss-fight.png") });
      if (i < bossItems1.length - 1) {
        await page.getByRole("button", { name: "Next", exact: true }).click();
      } else {
        await page.getByRole("button", { name: "Submit", exact: true }).click();
      }
    }

    await expect(page.locator("[data-outcome]")).toHaveCount(3);
    await page.screenshot({ path: join(EVIDENCE_DIR, "mobile-boss-reveal.png") });
    await page.getByRole("button", { name: "Skip", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Boss not defeated" })).toBeVisible();
    await expect(page.locator('[data-boss-art][data-state="triumphant"]')).toBeVisible();
    await expect(page.locator('[data-slot="seal"]')).toHaveCount(0);
    await page.screenshot({ path: join(EVIDENCE_DIR, "mobile-boss-fail.png") });

    // Retry boss and pass 100%
    await page.getByRole("button", { name: "Retry", exact: true }).click();
    const bossSession2 = await readCurrentWorldSession(page);
    expect(bossSession2?.paper?.seed).not.toBe(bossSession1?.paper?.seed);
    const bossItems2 = bossSession2!.paper!.itemIds;

    for (let i = 0; i < bossItems2.length; i++) {
      const item = asBossItem(poolById.get(bossItems2[i])!);
      await solveActiveItem(page, item, true, true);
      if (i < bossItems2.length - 1) {
        await page.getByRole("button", { name: "Next", exact: true }).click();
      } else {
        await page.getByRole("button", { name: "Submit", exact: true }).click();
      }
    }

    await page.getByRole("button", { name: "Skip", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Boss defeated" })).toBeVisible();
    await expect(page.locator('[data-boss-art][data-state="defeated"]')).toBeVisible();
    await expect(page.locator('[data-slot="seal"]')).toBeVisible();
    await expect(page.getByRole("region", { name: "Answer key" })).toBeVisible();
    await page.screenshot({ path: join(EVIDENCE_DIR, "mobile-boss-pass.png") });

    const bossNode = await readWorldNode(page, "hsk-1-r01-boss");
    expect(bossNode?.bestScore).toBeGreaterThanOrEqual(75);

    // 3. Offline cached region fallback vs uncached region notice
    await page.route("**/api/corpus/express**", (route) => route.abort());
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
    });
    await gotoSettled(page, "/express/hsk-1/r01/l2");
    await expectRevealed(page);
    await expect(page.getByText(region.levels[1].title)).toBeVisible();

    await gotoSettled(page, "/express/hsk-1/r02/l1");
    await expectRevealed(page);
    await expect(page.getByText(/This region has not been cached on this device yet/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Retry", exact: true })).toBeVisible();

    // 4. Desktop 1280x800 visual check + ResultBand alignment outside .world-plate
    const desktop = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await gotoSettled(desktop, `${baseURL}/express/hsk-1/r01/l1`);
    await expectRevealed(desktop);
    await expect(desktop.locator(".world-player")).toBeVisible();
    await desktop.screenshot({ path: join(EVIDENCE_DIR, "desktop-level-word.png") });
    // Advance to the first practice step (step 5: listen-choose) and verify the checked-answer band spans the content column clear of the dusk plate.
    for (let s = 0; s < 4; s++) {
      await desktop.getByRole("button", { name: "Next", exact: true }).click();
    }
    await desktop.getByRole("group", { name: "Answers" }).getByRole("button").nth(1).click();
    const band = desktop.locator('[data-slot="result-band"]');
    await expect(band).toBeVisible();
    await expect
      .poll(async () => {
        return desktop.evaluate(() => {
          const rb = document.querySelector<HTMLElement>('[data-slot="result-band"]')!.getBoundingClientRect();
          const plate = document.querySelector<HTMLElement>(".world-plate")!.getBoundingClientRect();
          const rail = document.querySelector<HTMLElement>(".desktop-nav")!.getBoundingClientRect();
          return {
            leftAligned: Math.abs(Math.round(rb.left) - Math.round(rail.right)) <= 2,
            rightAligned: Math.abs(Math.round(rb.right) - window.innerWidth) <= 2,
            bottomAligned: Math.abs(Math.round(rb.bottom) - window.innerHeight) <= 2,
            clearOfPlate: Math.round(rb.top) >= Math.round(plate.bottom) - 1,
          };
        });
      })
      .toEqual({
        leftAligned: true,
        rightAligned: true,
        bottomAligned: true,
        clearOfPlate: true,
      });
    await gotoSettled(desktop, `${baseURL}/express/hsk-1/r01/boss`);
    await expectRevealed(desktop);
    await desktop.screenshot({ path: join(EVIDENCE_DIR, "desktop-boss-intro.png") });
    await desktop.getByRole("button", { name: "Start the fight", exact: true }).click();
    await desktop.screenshot({ path: join(EVIDENCE_DIR, "desktop-boss-fight.png") });
    await desktop.close();

    expect(errors).toEqual([]);
  });
});
