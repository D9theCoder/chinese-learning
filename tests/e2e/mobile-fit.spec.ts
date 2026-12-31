import { expect, test, type Locator, type Page } from "@playwright/test";
import { waitForLearnerDatabase } from "./support";

const quizLink = (mode: string) => `/quiz/play?mode=${mode}&difficulty=easy&chapters=1&length=10&lives=5&seed=abcd1234`;

/** Where the bottom bar starts: anything below it needs a scroll. */
const fold = (page: Page) => page.evaluate(() => document.querySelector(".bottom-nav")!.getBoundingClientRect().top);
const bottom = async (locator: Locator) => {
  const box = await locator.boundingBox();
  return box!.y + box!.height;
};

test.use({ viewport: { width: 390, height: 844 } });

for (const mode of ["fill", "choice", "listen", "match", "scramble", "tone"]) {
  test(`quiz ${mode}: one question card that holds all its text`, async ({ page }) => {
    await page.goto(quizLink(mode));
    await expect(page.locator("#quiz-question").first()).toBeVisible();
    // Any change draws the stage again, which is when a repeated card appeared.
    await page.getByRole("button", { name: /^Shield:/ }).click();
    await expect(page.getByRole("img", { name: /shield raised/ })).toBeVisible();
    await expect(page.locator(".quiz-paper")).toHaveCount(1);
    const spill = await page.locator(".quiz-paper").evaluate((card) => {
      const box = card.getBoundingClientRect();
      return Math.max(0, ...[...card.querySelectorAll("h2, p, button")].filter((node) => node.checkVisibility() && !node.closest("details:not([open]) > :not(summary)")).map((node) => {
        const inner = node.getBoundingClientRect();
        return Math.max(box.top - inner.top, inner.bottom - box.bottom);
      }));
    });
    expect(spill).toBeLessThanOrEqual(0);
  });
}

test("pair lanterns print pinyin that can be read", async ({ page }) => {
  await page.goto(quizLink("match"));
  const pinyin = page.locator(".quiz-match .pinyin").first();
  await expect(pinyin).toBeVisible();
  const [text, paper] = await pinyin.evaluate((node) => {
    const luminance = (color: string) => {
      const [r, g, b] = color.match(/[\d.]+/g)!.slice(0, 3).map((part) => {
        const value = Number(part) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return [luminance(getComputedStyle(node).color), luminance(getComputedStyle(node.closest("button")!).backgroundColor)];
  });
  expect((Math.max(text, paper) + 0.05) / (Math.min(text, paper) + 0.05)).toBeGreaterThanOrEqual(4.5);
});

test("a phone shows the review card and its answers without scrolling", async ({ page }) => {
  await page.goto("/lessons/1");
  const studied = page.locator("#dc2-ec1-l01-s01").getByRole("button", { name: "Mark studied", exact: true });
  await studied.click();
  await expect(studied).toHaveAttribute("aria-pressed", "true");
  await page.goto("/review");
  const options = page.locator(".review-card [data-slot='button']");
  await expect(page.locator(".review-front")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await bottom(page.locator(".review-sheet"))).toBeLessThan(await fold(page) * 0.75);
  expect(await bottom(options.last())).toBeLessThanOrEqual(await fold(page));
});

test("a phone shows both activities of Practice and Learn without scrolling", async ({ page }) => {
  for (const path of ["/practice", "/learn"]) {
    await page.goto(path);
    expect(await bottom(page.locator(".hub-entry").last())).toBeLessThanOrEqual(await fold(page));
  }
});

test("a phone lists one HSK level at a time, and the level buttons change it", async ({ page }) => {
  await page.goto("/lessons");
  const levels = page.locator(".lesson-level");
  await expect(levels).toHaveCount(3);
  await expect(page.locator(".lesson-level:visible")).toHaveCount(1);
  await page.getByRole("navigation", { name: "HSK levels" }).getByRole("link", { name: "HSK 2" }).click();
  await expect(levels.nth(1)).toBeVisible();
  await expect(levels.nth(0)).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator(".lesson-level:visible")).toHaveCount(3);
});

test("Home on a phone opens on part of the copybook and can show it all", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".copybook-lesson:visible")).toHaveCount(3);
  await page.getByRole("button", { name: "Show all 15 lessons" }).click();
  await expect(page.locator(".copybook-lesson:visible")).toHaveCount(15);
});

test("a lesson text starts in the top third of a phone after the first slide", async ({ page }) => {
  await page.goto("/lessons/6");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Slide 2 of")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  const heading = await page.locator(".lesson-section:visible h2").first().boundingBox();
  expect(heading!.y).toBeLessThan(844 / 3 - 60);
});

for (const [width, height] of [[320, 640], [390, 844], [820, 1000], [1000, 1200], [1440, 1300]]) {
  test(`the lesson pager stays in one place on every slide at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/lessons/1");
    const pager = page.getByRole("navigation", { name: "Slide navigation" });
    const next = pager.getByRole("button", { name: "Next", exact: true });
    const total = Number(/of (\d+)/.exec((await pager.textContent()) ?? "")![1]);
    const floor = await page.evaluate(() => {
      const nav = document.querySelector(".bottom-nav")!;
      return nav.checkVisibility() ? nav.getBoundingClientRect().top : innerHeight;
    });
    await expect.poll(() => bottom(pager)).toBeCloseTo(floor, 0);
    const place = await next.boundingBox();
    const dock = await pager.boundingBox();
    for (let slide = 2; slide < total; slide += 1) {
      await next.click();
      await expect(pager).toContainText(`Slide ${slide} of ${total}`);
      expect(await next.boundingBox()).toEqual(place);
    }
    await next.click();
    await expect(pager).toContainText(`Slide ${total} of ${total}`);
    expect(await pager.boundingBox()).toEqual(dock);
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    const end = await bottom(page.locator(".reader .lesson-section:visible"));
    expect(end).toBeLessThanOrEqual((await pager.boundingBox())!.y);
    const map = page.getByRole("button", { name: "Open section map" });
    if (await map.isVisible()) {
      const button = (await map.boundingBox())!;
      expect(button.y).toBeGreaterThanOrEqual(dock!.y);
      expect(button.x).toBeGreaterThanOrEqual(place!.x + place!.width);
    }
  });
}

/** Puts due, already learned words into Review. */
async function seedDueWords(page: Page) {
  await page.goto("/");
  await waitForLearnerDatabase(page);
  const { corpus_revision } = await (await page.request.get("/api/corpus/items/dc2-ec1-l01-v001")).json();
  await page.evaluate(async (corpusRevision) => {
    const database = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("chinese-learning-v1");
      request.onsuccess = () => resolve(request.result);
    });
    const now = Date.now();
    const day = 86_400_000;
    const tx = database.transaction("reviewCards", "readwrite");
    for (const [index, [front, back]] of [["你", "nǐ\nyou"], ["好", "hǎo\ngood"], ["马丁", "Mǎdīng\nMartin"]].entries())
      tx.objectStore("reviewCards").put({
        id: `vocab:dc2-ec1-l01-v00${index + 1}:recognition`, sourceItemId: `dc2-ec1-l01-v00${index + 1}`, kind: "recognition",
        front, back, corpusRevision, due: now - (9 - index) * day, algorithmVersion: "test",
        card: { due: new Date(now - day), stability: 10, difficulty: 5, elapsed_days: 10, scheduled_days: 10, reps: 4, lapses: 0, state: 2, learning_steps: 0, last_review: new Date(now - 12 * day) },
      });
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    database.close();
  }, corpus_revision);
}

for (const [width, height] of [[360, 780], [390, 844], [1440, 900]]) {
  test(`rating a card moves nothing at ${width}px, and the word takes the ink its answer showed`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await seedDueWords(page);
    await page.goto("/review");
    const sheet = page.locator(".review-sheet");
    const front = page.locator(".review-front");
    await expect(front).toHaveText("你");
    await page.locator("[data-review-primary]").click();
    const good = page.getByRole("button", { name: "Good", exact: true });
    await good.scrollIntoViewIfNeeded();
    const place = async () => (await sheet.boundingBox())!.y + (await page.evaluate(() => scrollY));
    const before = await place();
    const ink = await good.locator(".rating-glyph").getAttribute("data-ink");
    await good.click();
    await expect(front).toHaveText("好");
    await expect(page.getByRole("button", { name: "Undo last rating" })).toBeVisible();
    expect(await place()).toBeCloseTo(before, 0);
    expect(await page.locator(".review-strip span").first().getAttribute("data-ink")).toBe(ink);
  });
}

test("inking a word on Home leads to another word", async ({ page }) => {
  await seedDueWords(page);
  await page.goto("/");
  const word = page.getByRole("region", { name: "Word to ink" });
  await word.getByRole("button", { name: "Ink it all" }).click();
  await expect(word.getByText("Inked for practice. Review it to keep it dark.")).toBeVisible();
  await expect(word.getByRole("button", { name: "Next word" })).toBeFocused();
  await word.getByRole("button", { name: "Next word" }).click();
  await expect(word.getByRole("button", { name: /^Ink 好, stroke 1 of/ })).toBeVisible();
  await expect(word.getByRole("button", { name: "Ink it all" })).toBeFocused();
});

test("Home holds the place of the word while the records load", async ({ page }) => {
  await page.goto("/");
  const rows = page.locator(".home-rows");
  await expect(page.locator(".ink-sheet svg").first()).toBeVisible();
  const loaded = (await rows.boundingBox())!.y;
  await page.route("**/*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator(".word-to-ink[aria-hidden]")).toHaveCount(1);
  expect(Math.abs((await rows.boundingBox())!.y - loaded)).toBeLessThanOrEqual(2);
});

test("the browser bar follows the chosen theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("theme-preference", "dark"));
  await page.reload();
  const bar = () => page.evaluate(() => {
    const first = [...document.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]")].find(({ media }) => !media || matchMedia(media).matches)!;
    const probe = document.createElement("i");
    probe.style.color = first.content;
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return [colour, getComputedStyle(document.body).backgroundColor];
  });
  const [colour, ground] = await bar();
  expect(colour).toBe(ground);
});

test("large text keeps the header and the Review title whole", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await seedDueWords(page);
  await page.goto("/review");
  await expect(page.locator(".review-front")).toBeVisible();
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  const { overlap, lines } = await page.evaluate(() => {
    const text = (node: Element) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return range;
    };
    // Andika's line boxes are much taller than its letters: compare the middle half.
    const letters = (selector: string) => {
      const { left, right, top, height } = text(document.querySelector(selector)!).getBoundingClientRect();
      return { left, right, top: top + height / 4, bottom: top + (height * 3) / 4 };
    };
    const brand = letters(".brand");
    const search = letters(".header-link");
    return {
      overlap: brand.right > search.left && brand.left < search.right && brand.bottom > search.top && brand.top < search.bottom,
      lines: new Set([...text(document.querySelector(".review-hero h1")!).getClientRects()].map(({ top }) => Math.round(top))).size,
    };
  });
  expect(overlap).toBe(false);
  expect(lines).toBeLessThanOrEqual(2);
});

test("paper controls answer a press", async ({ page }) => {
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  for (const [path, selectors] of [
    ["/", [".home-continue", ".ink-sheet", ".copybook-lesson", ".copybook-characters [data-ink]", ".copybook-more", ".bottom-nav a", ".home-page [data-segmented] button"]],
    ["/lessons/6", [".reader-pager button:last-of-type"]],
    ["/practice", [".hub-entry"]],
    ["/quiz", [".quiz-mode", ".quiz-setup [data-tone=gold]", ".quiz-chip", ".quiz-segmented button"]],
  ] as const) {
    await page.goto(path);
    await expect(page.locator(selectors[0]).first()).toBeVisible();
    if (path === "/") await expect(page.locator(".ink-sheet:enabled")).toBeVisible();
    const { root } = await client.send("DOM.getDocument", { depth: 0 });
    for (const selector of selectors) {
      const { nodeId } = await client.send("DOM.querySelector", { nodeId: root.nodeId, selector });
      const wash = () => page.locator(selector).first().evaluate((node) => getComputedStyle(node).backgroundImage);
      const rest = await wash();
      await client.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["active"] });
      expect(await wash(), `${path} ${selector}`).not.toBe(rest);
    }
  }
});

test("large text keeps the lesson bar short", async ({ page }) => {
  await page.goto("/lessons/1");
  const bar = page.getByRole("navigation", { name: "Slide navigation" });
  await expect(bar.getByRole("button", { name: "Next", exact: true })).toBeVisible();
  for (const size of ["130%", "150%", "200%"]) {
    await page.evaluate((value) => { document.documentElement.style.fontSize = value; }, size);
    expect((await bar.boundingBox())!.height, size).toBeLessThanOrEqual(844 * 0.3);
  }
});

test("a second theme choice during the fade counts", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/settings?section=appearance");
  const centre = async (name: string) => {
    const box = (await page.getByRole("button", { name, exact: true }).first().boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };
  const dark = await centre("Dark");
  const light = await centre("Light");
  await page.touchscreen.tap(...dark);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.touchscreen.tap(...light);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light", { timeout: 1500 });
});

for (const [language, pause, paused, undo] of [["en", "Pause this card", "Card paused.", "Undo pause"], ["id", "Jeda kartu ini", "Kartu dijeda.", "Batalkan jeda"]]) {
  test(`pausing a card moves nothing, and the pause can be taken back (${language})`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem("language-preference", value), language);
    await seedDueWords(page);
    await page.goto("/review");
    const front = page.locator(".review-front");
    await expect(front).toHaveText("你");
    const place = async () => (await page.locator(".review-sheet").boundingBox())!.y + (await page.evaluate(() => scrollY));
    const before = await place();
    await page.getByRole("button", { name: pause }).click();
    await expect(front).toHaveText("好");
    await expect(page.getByRole("status").filter({ hasText: paused })).toBeAttached();
    expect(await place()).toBeCloseTo(before, 0);
    await page.getByRole("button", { name: undo }).click();
    await expect(front).toHaveText("你");
    expect(await place()).toBeCloseTo(before, 0);
  });
}

test("review keeps the keyboard focus from the word to the end of the round", async ({ page }) => {
  await seedDueWords(page);
  await page.goto("/review");
  const front = page.locator(".review-front");
  const focusIn = (selector: string) => expect.poll(() => page.evaluate((target) => document.activeElement?.matches(target), selector)).toBe(true);
  for (const next of ["好", "马丁", null]) {
    await page.locator("[data-review-primary]").focus();
    await page.keyboard.press("Enter");
    await focusIn("div:has(> .review-answer)");
    await page.getByRole("button", { name: "Good", exact: true }).focus();
    await page.keyboard.press("Enter");
    if (next) {
      await expect(front).toHaveText(next);
      await focusIn(".review-front");
    }
  }
  await expect(page.getByRole("heading", { name: "Round complete" })).toBeFocused();
});

test("the chosen quiz game is in view", async ({ page }) => {
  await page.goto("/quiz");
  const games = page.getByRole("group", { name: "Game", exact: true });
  await games.getByRole("button", { name: "Pair lanterns" }).click();
  const spill = () => games.evaluate((row) => {
    const view = row.getBoundingClientRect();
    const card = row.querySelector('[aria-pressed="true"]')!.getBoundingClientRect();
    return Math.round(Math.max(view.left - card.left, card.right - view.right, 0));
  });
  await page.getByRole("button", { name: "Start quiz" }).click();
  await page.waitForURL(/quiz\/play/);
  await page.goto("/quiz");
  await expect(games.getByRole("button", { name: "Pair lanterns" })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(spill).toBe(0);
});

test("the writing goal keeps its place while the records load", async ({ page }) => {
  // Records that never answer: the page must already have its final shape.
  await page.addInitScript(() => {
    const open = indexedDB.open.bind(indexedDB);
    indexedDB.open = (...args) => {
      const request = open(...args);
      Object.defineProperty(request, "onsuccess", { set() {}, get: () => null });
      return request;
    };
  });
  await page.goto("/writing");
  await expect.poll(() => page.locator(".night-panel").first().evaluate((node) => Math.round(node.getBoundingClientRect().height)).catch(() => 0)).toBeGreaterThan(80);
});
