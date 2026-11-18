import { chromium } from "/home/kevin/coding/chinese-learning/node_modules/playwright/index.mjs";
import fs from "node:fs";

const S = "/home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/fixes/final";
const BASE = "http://127.0.0.1:3140";
const log = [];
const measurements = [];

async function waitForLearnerDatabase(page) {
  for (let i = 0; i < 40; i++) {
    const ready = await page.evaluate(async () => {
      try {
        const listed = (await indexedDB.databases()).some(
          (d) => d.name === "chinese-learning-v1" && (d.version ?? 0) >= 9
        );
        if (!listed) return false;
        const db = await new Promise((res) => {
          const req = indexedDB.open("chinese-learning-v1");
          req.onsuccess = () => res(req.result);
          req.onerror = () => res(null);
        });
        if (!db) return false;
        const ok = db.objectStoreNames.contains("worldNodes") && db.objectStoreNames.contains("quizResults");
        db.close();
        return ok;
      } catch {
        return false;
      }
    });
    if (ready) return;
    await page.waitForTimeout(200);
  }
  throw new Error("Timed out waiting for chinese-learning-v1 IndexedDB v9+");
}

async function seedAll(page, corpusRevision) {
  const now = new Date().toISOString();
  const card = {
    due: new Date(0),
    stability: 0,
    difficulty: 0,
    elapsed_days: 0,
    scheduled_days: 0,
    reps: 0,
    lapses: 0,
    state: 0,
    learning_steps: 0,
  };
  await page.evaluate(
    async ({ now, card, rev }) => {
      const db = await new Promise((res, rej) => {
        const req = indexedDB.open("chinese-learning-v1");
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      });
      const stores = [
        "lessonProgress",
        "writingAttempts",
        "studyMarks",
        "studyDestinations",
        "reviewCards",
        "quizResults",
        "worldNodes",
      ];
      await new Promise((res, rej) => {
        const tx = db.transaction(stores, "readwrite");
        tx.objectStore("lessonProgress").put({
          lessonId: "dc2-ec1-l01",
          lessonNumber: 1,
          lastSectionId: "dc2-ec1-l01-s03",
          completedSectionIds: ["dc2-ec1-l01-s01", "dc2-ec1-l01-s02"],
          updatedAt: now,
        });
        tx.objectStore("lessonProgress").put({
          lessonId: "dc2-ec1-l02",
          lessonNumber: 2,
          lastSectionId: "dc2-ec1-l02-s01",
          completedSectionIds: ["dc2-ec1-l02-s01"],
          updatedAt: now,
        });
        tx.objectStore("writingAttempts").put({
          id: "wa-1",
          character: "你",
          sourceItemId: "dc2-ec1-l01-v001",
          startedAt: now,
          completedAt: now,
          totalMistakes: 0,
          totalStrokes: 7,
          mode: "quiz",
          hintCount: 0,
          completed: true,
        });
        tx.objectStore("writingAttempts").put({
          id: "wa-2",
          character: "好",
          sourceItemId: "dc2-ec1-l01-v002",
          startedAt: now,
          completedAt: now,
          totalMistakes: 2,
          totalStrokes: 6,
          mode: "quiz",
          hintCount: 0,
          completed: true,
        });
        tx.objectStore("writingAttempts").put({
          id: "wa-3",
          character: "吗",
          sourceItemId: "dc2-ec1-l01-v003",
          startedAt: now,
          completedAt: now,
          totalMistakes: 0,
          totalStrokes: 6,
          mode: "quiz",
          hintCount: 0,
          completed: true,
        });
        for (const id of ["dc2-ec1-l01-v001", "dc2-ec1-l01-s01", "character:你"]) {
          tx.objectStore("studyMarks").put({
            id,
            studied: id !== "character:你",
            flagged: true,
            updatedAt: now,
          });
        }
        tx.objectStore("studyDestinations").put({
          id: "lesson",
          href: "/lessons/1#dc2-ec1-l01-s03",
          label: "Lesson 1 · 你好",
          position: 0,
          updatedAt: now,
        });
        tx.objectStore("studyDestinations").put({
          id: "express",
          href: "/express/words/dc2-ec1/1",
          label: "Chapter 1 words",
          position: 120,
          updatedAt: now,
        });
        tx.objectStore("reviewCards").put({
          id: "rec-0",
          sourceItemId: "dc2-ec1-l01-v001",
          kind: "recognition",
          front: "你",
          back: "nǐ\nyou",
          corpusRevision: rev,
          card,
          due: 0,
          algorithmVersion: "test",
        });
        tx.objectStore("reviewCards").put({
          id: "rec-1",
          sourceItemId: "dc2-ec1-l01-v002",
          kind: "recognition",
          front: "好",
          back: "hǎo\ngood, fine",
          corpusRevision: rev,
          card,
          due: 0,
          algorithmVersion: "test",
        });
        tx.objectStore("quizResults").put({
          id: "qr-1",
          mode: "choice",
          difficulty: "medium",
          chapters: [1],
          length: 10,
          lives: 5,
          score: 1240,
          correct: 9,
          answered: 10,
          bestStreak: 6,
          outcome: "cleared",
          missedWordIds: [],
          finishedAt: now,
        });
        tx.objectStore("quizResults").put({
          id: "qr-2",
          mode: "flashcards",
          difficulty: "easy",
          chapters: [1, 2],
          length: 10,
          lives: 5,
          score: 850,
          correct: 8,
          answered: 10,
          bestStreak: 4,
          outcome: "cleared",
          missedWordIds: [],
          finishedAt: now,
        });
        tx.objectStore("worldNodes").put({
          id: "hsk-1-r01-l1",
          planetId: "hsk-1",
          regionId: "hsk-1-r01",
          kind: "level",
          done: true,
          stars: 3,
          attempts: 1,
          updatedAt: now,
        });
        tx.objectStore("worldNodes").put({
          id: "hsk-1-r01-l2",
          planetId: "hsk-1",
          regionId: "hsk-1-r01",
          kind: "level",
          done: true,
          stars: 1,
          attempts: 2,
          updatedAt: now,
        });
        tx.objectStore("worldNodes").put({
          id: "hsk-1-r01-a1",
          planetId: "hsk-1",
          regionId: "hsk-1-r01",
          kind: "assessment",
          bestScore: 85,
          attempts: 1,
          updatedAt: now,
        });
        tx.objectStore("worldNodes").put({
          id: "hsk-1-r02-boss",
          planetId: "hsk-1",
          regionId: "hsk-1-r02",
          kind: "boss",
          bestScore: 90,
          attempts: 1,
          updatedAt: now,
        });
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
      db.close();
    },
    { now, card, rev: corpusRevision }
  );
}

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
            state: e.getAttribute("data-state") || e.getAttribute("aria-pressed") || e.getAttribute("data-outcome") || "",
            cls: String(e.className).slice(0, 60),
            text: (e.textContent || "").trim().slice(0, 28),
            w: Math.round(r.width),
            h: Math.round(r.height),
            top: Math.round(r.top),
            bottom: Math.round(r.bottom),
            radius: c.borderTopLeftRadius,
            bg: c.backgroundColor,
            color: c.color,
            bt: c.borderTopWidth + " " + c.borderTopColor,
            bb: c.borderBottomWidth + " " + c.borderBottomColor,
            shadow: c.boxShadow === "none" ? "" : c.boxShadow.slice(0, 80),
            overflowY: c.overflowY,
            scrollH: e.scrollHeight,
            clientH: e.clientHeight,
          };
        });

    return {
      overflowX: over,
      small,
      buttons: pick('[data-slot="button"]'),
      choices: pick('[data-slot="choice-tile"]'),
      resultBands: pick('[data-slot="result-band"]'),
      sheets: pick('[data-slot="sheet-content"], [data-slot="dialog-content"], [data-slot="select-content"], [data-slot="popover-content"]'),
      listCards: pick('[data-slot="list-card"]'),
      seals: pick('[data-slot="seal"], .seal'),
      statusMarks: pick('.status-mark'),
      segmented: pick('[data-segmented] > :is(button, [role="tab"])'),
    };
  });
  measurements.push({ label, ...data });
};

const browser = await chromium.launch();

// Capture ArrivalScene once (clean storage, mobile & desktop light)
for (const [sk, vp] of [
  ["m", { width: 390, height: 844 }],
  ["d", { width: 1280, height: 800 }],
]) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: sk === "m", isMobile: sk === "m" });
  const page = await ctx.newPage();
  try {
    await page.goto(BASE + "/express", { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${S}/shots/s2-${sk}-light-world-arrival.png` });
    await probeState(page, `${sk}-light-world-arrival`);
    log.push(`OK ${sk}-light-world-arrival`);
  } catch (e) {
    log.push(`FAIL ${sk}-light-world-arrival: ${String(e).slice(0, 120)}`);
  }
  await ctx.close();
}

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
      } catch {}
    }, theme);
    const page = await ctx.newPage();
    const shot = (n) => page.screenshot({ path: `${S}/shots/s2-${sk}-${theme}-${n}.png` });
    const step = async (n, fn) => {
      try {
        await fn();
        await page.waitForTimeout(550);
        await shot(n);
        await probeState(page, `${sk}-${theme}-${n}`);
        log.push(`OK ${sk}-${theme}-${n}`);
      } catch (e) {
        log.push(`FAIL ${sk}-${theme}-${n}: ${String(e).slice(0, 140)}`);
      }
    };

    // Initialize IndexedDB & seed learner state
    await page.goto(BASE + "/settings?section=reading", { waitUntil: "networkidle", timeout: 30000 });
    await waitForLearnerDatabase(page);
    const revRes = await page.request.get(BASE + "/api/corpus/items/dc2-ec1-l01-v001");
    const revJson = await revRes.json();
    await seedAll(page, revJson.corpus_revision || "dev");

    // 1. Seeded Home (Ge-chan NOT suppressed so we verify Ge-chan overlap!)
    await step("seeded-home", async () => {
      await page.goto(BASE + "/", { waitUntil: "networkidle" });
      await page.waitForTimeout(500);
    });

    // Now suppress Ge-chan floating note for clean state captures on other pages
    await page.evaluate(() => localStorage.setItem("ge-chan-off", "1"));

    // 2. Seeded Lessons catalog (started cards, progress bars, seals)
    await step("seeded-lessons", async () => {
      await page.goto(BASE + "/lessons", { waitUntil: "networkidle" });
    });

    // 3. Seeded Lesson 1 reader (seals, status marks) + Desktop vocab sheet!
    await step("seeded-lessons-1", async () => {
      await page.goto(BASE + "/lessons/1", { waitUntil: "networkidle" });
    });

    await step("vocab-sheet-from-lesson", async () => {
      await page.goto(BASE + "/lessons/1", { waitUntil: "networkidle" });
      // Click Next slide to get to Vocabulary (or use section map)
      await page.getByRole("button", { name: "Open section map" }).click();
      await page.locator('.lesson-map-link[href="#dc2-ec1-l01-s02"]').click();
      await page.waitForTimeout(400);
      await page.locator('button:has-text("你")').first().click();
      await page.waitForSelector('[data-slot="sheet-content"]', { timeout: 8000 });
    });

    // Mobile vocabulary sheet on /vocabulary?q=你 (plus short phone check on 390x667!)
    await step("vocab-search-detail", async () => {
      await page.goto(BASE + "/vocabulary?q=你", { waitUntil: "networkidle" });
      if (sk === "m") {
        await page.locator('main button:has-text("你")').first().click();
        await page.waitForSelector('[data-slot="sheet-content"]', { timeout: 8000 });
      }
    });

    if (sk === "m") {
      await step("vocab-sheet-short-phone-667", async () => {
        await page.setViewportSize({ width: 390, height: 667 });
        await page.goto(BASE + "/vocabulary?q=工作", { waitUntil: "networkidle" });
        await page.locator('main button:has-text("工作")').first().click();
        await page.waitForSelector('[data-slot="sheet-content"]', { timeout: 8000 });
      });
      await page.setViewportSize(vp);
    }

    // 4. Settings (list on mobile + opened sections + toast + Select menu)
    await step("settings-overview", async () => {
      await page.goto(BASE + "/settings", { waitUntil: "networkidle" });
    });

    await step("settings-reading", async () => {
      await page.goto(BASE + "/settings?section=reading", { waitUntil: "networkidle" });
    });

    await step("settings-study", async () => {
      await page.goto(BASE + "/settings?section=study", { waitUntil: "networkidle" });
    });

    await step("settings-select-open", async () => {
      await page.goto(BASE + "/settings?section=reading", { waitUntil: "networkidle" });
      await page.locator('[data-slot="select-trigger"]').first().click();
      await page.waitForSelector('[data-slot="select-content"]', { timeout: 8000 });
    });

    await step("settings-toast", async () => {
      await page.goto(BASE + "/settings?section=reading", { waitUntil: "networkidle" });
      await page.getByRole("switch", { name: "Show pinyin", exact: true }).click();
      await page.waitForSelector(".settings-toast", { timeout: 5000 });
      // Toggle back so preference returns to default
      await page.getByRole("switch", { name: "Show pinyin", exact: true }).click();
    });

    // 5. ResultBand + ChoiceTile (selected, incorrect, correct)
    await step("choice-selected", async () => {
      await page.goto(BASE + "/express/lessons/4?item=dc2-ec1-l04-ex02", { waitUntil: "networkidle" });
      await page.getByRole("radio", { name: "谁 shéi", exact: true }).click();
    });

    await step("result-band-incorrect", async () => {
      await page.getByRole("button", { name: "Check answer", exact: true }).click();
      await page.waitForSelector('[data-slot="result-band"][data-outcome="incorrect"]', { timeout: 8000 });
    });

    await step("result-band-correct", async () => {
      await page.getByRole("button", { name: "Next question", exact: true }).click();
      await page.locator(".exercise-scored").getByRole("button", { name: "Next", exact: true }).click();
      await page.getByRole("radio", { name: "谁 shéi", exact: true }).click();
      await page.getByRole("button", { name: "Check answer", exact: true }).click();
      await page.waitForSelector('[data-slot="result-band"][data-outcome="correct"]', { timeout: 8000 });
    });

    // 6. Writing canvas states & Character picker
    await step("writing-default", async () => {
      await page.goto(BASE + "/writing?character=你&source=dc2-ec1-l01-v001", { waitUntil: "networkidle" });
      await page.waitForSelector(".writing-canvas svg", { timeout: 10000 });
    });

    await step("writing-character-picker", async () => {
      await page.locator(".character-picker-trigger").first().click();
      await page.waitForSelector('[data-slot="popover-content"]', { timeout: 8000 });
    });

    await step("writing-outline-hidden", async () => {
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
      await page.getByRole("button", { name: /Outline:/ }).click();
    });

    await step("writing-practice-active", async () => {
      await page.getByRole("button", { name: /Outline:/ }).click(); // restore outline
      await page.getByRole("button", { name: "Practice writing", exact: true }).click();
      await page.waitForSelector(".stroke-pips", { timeout: 5000 });
    });

    // 7. Express World screens
    await step("world-landing", async () => {
      await page.goto(BASE + "/express", { waitUntil: "networkidle" });
      await page.waitForSelector('[data-landing-bottom]', { timeout: 10000 });
    });

    await step("world-chart", async () => {
      await page.goto(BASE + "/express/chart", { waitUntil: "networkidle" });
    });

    await step("world-region", async () => {
      await page.goto(BASE + "/express/hsk-1/r01", { waitUntil: "networkidle" });
    });

    await step("world-level", async () => {
      await page.goto(BASE + "/express/hsk-1/r01/l1", { waitUntil: "networkidle" });
    });

    await step("world-boss-intro", async () => {
      await page.goto(BASE + "/express/hsk-1/r01/boss", { waitUntil: "networkidle" });
    });

    await step("world-boss-fight", async () => {
      await page.getByRole("button", { name: "Start the fight", exact: true }).click();
      await page.waitForSelector("[data-boss-stage]", { timeout: 8000 });
    });

    await step("world-words-select", async () => {
      await page.goto(BASE + "/express/words", { waitUntil: "networkidle" });
      // Open Find/filter popover if present
      const filterBtn = page.getByRole("button", { name: /Find|Filter/i }).first();
      if (await filterBtn.count()) await filterBtn.click();
    });

    // 8. Quiz setup (seeded score tickets) & Quiz play stage
    await step("quiz-setup-seeded", async () => {
      await page.goto(BASE + "/quiz", { waitUntil: "networkidle" });
    });

    await step("quiz-play-question", async () => {
      if (sk === "m") {
        await page.locator(".quiz-start-bar button").click();
      } else {
        await page.locator(".quiz-start-button").click();
      }
      await page.waitForSelector(".quiz-stage", { timeout: 10000 });
    });

    await step("quiz-play-answered", async () => {
      const choice = page.locator('.quiz-stage [data-slot="choice-tile"]').first();
      if (await choice.count()) {
        await choice.click();
      } else {
        // Fallback if flashcard mode
        const reveal = page.locator('.quiz-stage button:has-text("Reveal")').first();
        if (await reveal.count()) await reveal.click();
      }
    });

    await ctx.close();
  }
}

await browser.close();
fs.writeFileSync(`${S}/states.log`, log.join("\n"));
fs.writeFileSync(`${S}/states-measurements.json`, JSON.stringify(measurements, null, 2));
console.log("states done:", log.length, "steps,", log.filter((l) => l.startsWith("FAIL")).length, "failures");
console.log(log.join("\n"));
