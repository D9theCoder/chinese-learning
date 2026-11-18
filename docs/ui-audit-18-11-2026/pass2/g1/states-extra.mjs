import { chromium } from "/home/kevin/coding/chinese-learning/node_modules/playwright/index.mjs";
import fs from "node:fs";

const S = "/home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1";
const BASE = "http://127.0.0.1:3121";
const log = [];
const measurements = [];

const probeState = async (page, label) => {
  const data = await page.evaluate(() => {
    const over = document.documentElement.scrollWidth - innerWidth;
    const small = [...document.querySelectorAll("a,button,[role=tab],input,select,summary,[role=option]")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const c = getComputedStyle(el);
        return (
          r.width > 0 &&
          r.height > 0 &&
          c.visibility !== "hidden" &&
          c.display !== "none" &&
          (r.height < 44 || r.width < 44) &&
          !(el.tagName === "A" && el.closest("p,li,span,dd")?.textContent?.trim() !== el.textContent?.trim())
        );
      })
      .map((el) => ({
        tag: el.tagName,
        slot: el.getAttribute("data-slot") || "",
        cls: String(el.className).slice(0, 50),
        name: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 35),
        w: Math.round(el.getBoundingClientRect().width),
        h: Math.round(el.getBoundingClientRect().height),
      }));

    const pick = (sel) =>
      [...document.querySelectorAll(sel)]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        })
        .slice(0, 12)
        .map((e) => {
          const c = getComputedStyle(e);
          const r = e.getBoundingClientRect();
          return {
            slot: e.getAttribute("data-slot") || "",
            state: e.getAttribute("data-state") || e.getAttribute("aria-pressed") || e.getAttribute("data-result") || "",
            cls: String(e.className).slice(0, 60),
            text: (e.textContent || "").trim().slice(0, 28),
            w: Math.round(r.width),
            h: Math.round(r.height),
            radius: c.borderTopLeftRadius,
            bg: c.backgroundColor,
            color: c.color,
            bt: c.borderTopWidth + " " + c.borderTopColor,
            bb: c.borderBottomWidth + " " + c.borderBottomColor,
            scrollH: e.scrollHeight,
            clientH: e.clientHeight,
          };
        });

    return {
      overflowX: over,
      small,
      buttons: pick('[data-slot="button"]'),
      choices: pick('.quiz-choice, [data-slot="choice-tile"]'),
      sheets: pick('[data-slot="sheet-content"], [data-slot="select-content"], [data-slot="select-item"]'),
    };
  });
  measurements.push({ label, ...data });
};

const browser = await chromium.launch();

for (const theme of ["light", "dark"]) {
  for (const [sk, vp] of [
    ["m", { width: 390, height: 844 }],
    ["d", { width: 1280, height: 800 }],
  ]) {
    const ctx = await browser.newContext({ viewport: vp, hasTouch: sk === "m", isMobile: sk === "m" });
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem("theme-preference", t);
        localStorage.setItem("express-arrival-seen:hsk-1", "1");
        localStorage.setItem("ge-chan-off", "1");
      } catch {}
    }, theme);
    const page = await ctx.newPage();
    const step = async (n, fn) => {
      try {
        await fn();
        await page.waitForTimeout(550);
        await page.screenshot({ path: `${S}/shots/s2-${sk}-${theme}-${n}.png` });
        await probeState(page, `${sk}-${theme}-${n}`);
        log.push(`OK ${sk}-${theme}-${n}`);
      } catch (e) {
        log.push(`FAIL ${sk}-${theme}-${n}: ${String(e).slice(0, 140)}`);
      }
    };

    // 1. Vocabulary sheet from Lesson 1 section 2 (both mobile & desktop)
    await step("vocab-sheet-from-lesson", async () => {
      await page.goto(BASE + "/lessons/1#dc2-ec1-l01-s02", { waitUntil: "networkidle", timeout: 30000 });
      await page.locator('#dc2-ec1-l01-s02 button:has-text("你")').first().click();
      await page.waitForSelector('[data-slot="sheet-content"]', { timeout: 8000 });
    });

    // 2. Express World words bottom sheet (desktop & mobile)
    await step("world-words-sheet", async () => {
      await page.goto(BASE + "/express/words", { waitUntil: "networkidle", timeout: 30000 });
      await page.locator('main button:has-text("工作")').first().click();
      await page.waitForSelector('[data-slot="sheet-content"]', { timeout: 8000 });
    });

    // 3. Enabled Select menu open in Writing -> CharacterPicker
    await step("select-menu-open", async () => {
      await page.goto(BASE + "/writing?character=你&source=dc2-ec1-l01-v001", { waitUntil: "networkidle", timeout: 30000 });
      await page.locator(".character-picker-trigger").first().click();
      await page.waitForSelector(".character-picker-lesson", { timeout: 8000 });
      await page.locator(".character-picker-lesson").click();
      await page.waitForSelector('[data-slot="select-content"]', { timeout: 8000 });
    });

    // 4. Express World words filter Select menu open
    await step("world-words-select-open", async () => {
      await page.goto(BASE + "/express/words", { waitUntil: "networkidle", timeout: 30000 });
      await page.locator('button[aria-label*="Filter"], button:has-text("Filter")').first().click();
      await page.waitForSelector("#word-go-to", { timeout: 8000 });
      await page.locator("#word-go-to").click();
      await page.waitForSelector('[data-slot="select-content"]', { timeout: 8000 });
    });

    // 5. Quiz play answered (QuizFeedback + .quiz-choice[data-result])
    await step("quiz-play-answered", async () => {
      await page.goto(BASE + "/quiz", { waitUntil: "networkidle", timeout: 30000 });
      if (sk === "m") {
        await page.locator(".quiz-start-bar button").click();
      } else {
        await page.locator(".quiz-start-button").click();
      }
      await page.waitForSelector(".quiz-stage .quiz-choice", { timeout: 10000 });
      await page.locator(".quiz-stage .quiz-choice").first().click();
      await page.waitForSelector(".quiz-feedback", { timeout: 8000 });
    });

    // 6. Seeded Home with Express Newer ("Other activity" strip)
    await step("home-other-activity", async () => {
      await page.goto(BASE + "/settings?section=reading", { waitUntil: "networkidle", timeout: 30000 });
      await page.evaluate(async () => {
        const db = await new Promise((res, rej) => {
          const req = indexedDB.open("chinese-learning-v1");
          req.onsuccess = () => res(req.result);
          req.onerror = () => rej(req.error);
        });
        const t1 = new Date(Date.now() - 60000).toISOString();
        const t2 = new Date().toISOString();
        await new Promise((res, rej) => {
          const tx = db.transaction(["lessonProgress", "studyDestinations"], "readwrite");
          tx.objectStore("lessonProgress").put({
            lessonId: "dc2-ec1-l01",
            lessonNumber: 1,
            lastSectionId: "dc2-ec1-l01-s03",
            completedSectionIds: ["dc2-ec1-l01-s01"],
            updatedAt: t1,
          });
          tx.objectStore("studyDestinations").put({
            id: "lesson",
            href: "/lessons/1#dc2-ec1-l01-s03",
            label: "Lesson 1 · 你好",
            position: 0,
            updatedAt: t1,
          });
          tx.objectStore("studyDestinations").put({
            id: "express",
            href: "/express/hsk-1/r01/l1",
            label: "Say hello",
            position: 2,
            updatedAt: t2,
          });
          tx.oncomplete = () => res();
          tx.onerror = () => rej(tx.error);
        });
        db.close();
      });
      await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 30000 });
    });

    // 7. Express World Level Practice step (mobile & desktop light only to save time)
    if (theme === "light") {
      await step("world-level-practice", async () => {
        await page.goto(BASE + "/express/hsk-1/r01/l1", { waitUntil: "networkidle", timeout: 30000 });
        for (let i = 0; i < 6; i++) {
          const hasChoice = await page.locator('.world-player [data-slot="choice-tile"]').count();
          if (hasChoice > 0) {
            await page.locator('.world-player [data-slot="choice-tile"]').first().click();
            await page.waitForTimeout(350);
            break;
          }
          const nextBtn = page.locator(".world-player-primary-action").first();
          if (await nextBtn.count()) {
            await nextBtn.click();
            await page.waitForTimeout(300);
          } else break;
        }
      });
    }

    await ctx.close();
  }
}

await browser.close();
fs.writeFileSync(`${S}/states-extra.log`, log.join("\n"));
fs.writeFileSync(`${S}/states-extra-measurements.json`, JSON.stringify(measurements, null, 2));
console.log("extra done:", log.length, "steps,", log.filter((l) => l.startsWith("FAIL")).length, "failures");
console.log(log.join("\n"));
