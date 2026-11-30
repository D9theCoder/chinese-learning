import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { markArrivalSeen, waitForLearnerDatabase } from "./support";

/**
 * The world stage keeps one canvas while the learner moves between screens, and
 * three.js and PixiJS share its WebGL context. A fault in that handoff only
 * shows on a screen reached by clicking: a direct load starts a fresh context.
 * So each screen is loaded directly, then reached by tapping, and the two
 * canvases are compared. Both sides read the same saved progress.
 */
test.use({
  serviceWorkers: "block",
  launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
});

const MAP = "/express/hsk-1";
const region = (chapter: string) => `${MAP}/${chapter}`;
const R04 = region("r04");
const LEVEL = `${R04}/l1`;
const BOSS = `${R04}/boss`;
const SCREENS = [MAP, R04, region("r01"), region("r02"), region("r03"), LEVEL, BOSS];

/** The way round, by tapping. Four chapters and the map, so art is unloaded; the word list drops the stage. */
const PATH: readonly string[] = [
  MAP, R04, LEVEL, R04, BOSS, R04,
  MAP, region("r01"), MAP, region("r02"), MAP, region("r03"), MAP, R04, MAP,
  "/express/words", MAP, R04, MAP,
];

/** A canvas as the mean colour of each 8px block. */
type Picture = { width: number; height: number; blocks: number[] };

const read = (page: Page) => page.evaluate((): Picture => {
  const canvas = document.querySelector<HTMLCanvasElement>("[data-world-stage] canvas")!;
  const copy = document.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  const context = copy.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(canvas, 0, 0);
  const { data } = context.getImageData(0, 0, copy.width, copy.height);
  const blocks: number[] = [];
  for (let top = 0; top < copy.height; top += 8) {
    for (let left = 0; left < copy.width; left += 8) {
      const sum = [0, 0, 0];
      let count = 0;
      for (let y = top; y < Math.min(top + 8, copy.height); y += 1) {
        for (let x = left; x < Math.min(left + 8, copy.width); x += 1) {
          for (let channel = 0; channel < 3; channel += 1) sum[channel] += data[(y * copy.width + x) * 4 + channel];
          count += 1;
        }
      }
      blocks.push(...sum.map((value) => Math.round(value / count)));
    }
  }
  return { width: copy.width, height: copy.height, blocks };
});

/** The screen's canvas once it has stopped changing. */
async function settled(page: Page, url: string): Promise<Picture> {
  await expect(page).toHaveURL(new RegExp(`${url}$`));
  await expect(page.locator("[data-world-stage=ready]")).toBeAttached({ timeout: 30000 });
  // A trail or map must really be painted: a flat one would compare equal and prove nothing.
  if (url === MAP || /\/r\d\d$/.test(url)) await expect(page.locator("[data-diorama=ready]")).toBeAttached({ timeout: 30000 });
  if (url === BOSS) await expect(page.locator("[data-boss-stage][data-painted]")).toBeAttached({ timeout: 30000 });
  await page.waitForTimeout(2000);
  let last = await read(page);
  for (let steady = 0, tries = 0; steady < 2; tries += 1) {
    expect(tries, `${url} never came to rest`).toBeLessThan(40);
    await page.waitForTimeout(700);
    const next = await read(page);
    steady = next.blocks.join() === last.blocks.join() ? steady + 1 : 0;
    last = next;
  }
  return last;
}

/** The mean difference per channel, and the share of blocks that are plainly different. */
function difference(a: Picture, b: Picture) {
  let total = 0;
  let far = 0;
  for (let i = 0; i < a.blocks.length; i += 3) {
    const worst = Math.max(...[0, 1, 2].map((channel) => Math.abs(a.blocks[i + channel] - b.blocks[i + channel])));
    total += worst;
    if (worst > 24) far += 1;
  }
  const count = a.blocks.length / 3;
  return { mean: total / count, far: far / count };
}

async function attach(page: Page, testInfo: TestInfo, name: string) {
  await testInfo.attach(name, { body: await page.screenshot(), contentType: "image/png" });
}

/** Two levels done in the open chapter and chapter 1 cleared: lit lanterns, a walked path, a calm boss. */
async function seedProgress(page: Page) {
  await page.goto("/settings");
  await waitForLearnerDatabase(page);
  await page.evaluate(async () => {
    const level = (chapter: string, index: number) => ({
      id: `hsk-1-${chapter}-l${index}`, planetId: "hsk-1", regionId: `hsk-1-${chapter}`, kind: "level", done: true, stars: 3, attempts: 1, updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const boss = { id: "hsk-1-r01-boss", planetId: "hsk-1", regionId: "hsk-1-r01", kind: "boss", bestScore: 100, attempts: 1, updatedAt: "2026-01-01T00:00:00.000Z" };
    const rows = [...[1, 2, 3, 4, 5].map((index) => level("r01", index)), boss, level("r04", 1), level("r04", 2)];
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("chinese-learning-v1");
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    await new Promise<void>((resolve, reject) => {
      const write = database.transaction("worldNodes", "readwrite");
      for (const row of rows) write.objectStore("worldNodes").put(row);
      write.oncomplete = () => resolve();
      write.onerror = () => reject(write.error);
    });
    database.close();
  });
}

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`screens reached by tapping match direct loads (reduced motion: ${reducedMotion})`, async ({ page }, testInfo) => {
    test.setTimeout(420000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.emulateMedia({ reducedMotion });
    await markArrivalSeen(page);
    await seedProgress(page);

    // Once through first: a trail remembers where Ge-chan last stood, and hops when that moves.
    for (const url of SCREENS) {
      await page.goto(url);
      await settled(page, url);
    }
    const direct = new Map<string, Picture>();
    for (const url of SCREENS) {
      await page.goto(url);
      direct.set(url, await settled(page, url));
      await attach(page, testInfo, `direct ${url}`);
    }

    await page.goto(R04);
    await settled(page, R04);
    let from = R04;
    for (const [step, url] of PATH.entries()) {
      // The word list has no stage, and leads back by its own link to the map.
      await page.locator(`a[href="${url}"]:visible`).first().tap();
      if (url === "/express/words") {
        await expect(page).toHaveURL(/\/express\/words$/);
        await expect(page.locator("[data-world-stage]")).toHaveCount(0);
        from = url;
        continue;
      }
      const got = await settled(page, url);
      const want = direct.get(url)!;
      const label = `step ${step + 1}, ${from} to ${url}`;
      expect([got.width, got.height], label).toEqual([want.width, want.height]);
      const { mean, far } = difference(got, want);
      testInfo.annotations.push({ type: "difference", description: `${label}: mean ${mean.toFixed(2)}, far ${(far * 100).toFixed(2)}%` });
      if (mean > 1.5 || far > 0.01) await attach(page, testInfo, `clicked ${step + 1} ${url}`);
      expect.soft(mean, `${label}: mean difference`).toBeLessThan(1.5);
      expect.soft(far, `${label}: share of blocks far off`).toBeLessThan(0.01);
      from = url;
    }
    expect(errors).toEqual([]);
  });
}
