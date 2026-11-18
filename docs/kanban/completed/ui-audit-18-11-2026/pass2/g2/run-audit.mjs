import { chromium } from "/home/kevin/coding/chinese-learning/node_modules/playwright/index.mjs";
import fs from "node:fs";

const BASE = "http://127.0.0.1:3122";
const OUT_DIR =
  "/home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g2";
const SHOTS_DIR = `${OUT_DIR}/shots`;
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const CORE_ROUTES = [
  "/",
  "/lessons",
  "/lessons/1",
  "/express",
  "/vocabulary?q=%E4%BD%A0",
  "/writing",
  "/review",
  "/quiz",
  "/settings",
  "/practice",
];

const EXTRA_ROUTES = [
  "/express/words",
  "/express/grammar",
  "/express/hsk-1/1",
  "/express/hsk-1/1/1",
  "/express/hsk-1/1/boss",
  "/offline",
  "/nope-404",
  "/learn",
];

const ALL_ROUTES = [...CORE_ROUTES, ...EXTRA_ROUTES];

// In-page diagnostic function for a11y, contrast, touch targets, landmarks, headings
const AUDIT_PAGE_FN = () => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const overflowX = document.documentElement.scrollWidth - vw;
  const scrollHeight = document.documentElement.scrollHeight;

  function parseColor(str) {
    if (!str || str === "transparent") return [0, 0, 0, 0];
    const m = str.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const parts = m[1].split(",").map((s) => parseFloat(s.trim()));
    return [parts[0], parts[1], parts[2], parts.length === 4 ? parts[3] : 1];
  }
  function blend(fg, bg) {
    const a = fg[3];
    if (a >= 1) return [fg[0], fg[1], fg[2], 1];
    return [
      fg[0] * a + bg[0] * (1 - a),
      fg[1] * a + bg[1] * (1 - a),
      fg[2] * a + bg[2] * (1 - a),
      1,
    ];
  }
  function lum([r, g, b]) {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function contrastRatio(c1, c2) {
    const l1 = lum(c1);
    const l2 = lum(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function effectiveBg(el) {
    const stack = [];
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const bg = parseColor(getComputedStyle(cur).backgroundColor);
      if (bg && bg[3] > 0) stack.push(bg);
      cur = cur.parentElement;
    }
    let acc = [255, 255, 255, 1];
    // Respect dark html ground if transparent
    const htmlBg = parseColor(getComputedStyle(document.documentElement).backgroundColor);
    const bodyBg = parseColor(getComputedStyle(document.body).backgroundColor);
    if (htmlBg && htmlBg[3] === 1) acc = htmlBg;
    else if (bodyBg && bodyBg[3] === 1) acc = bodyBg;
    for (let i = stack.length - 1; i >= 0; i--) {
      acc = blend(stack[i], acc);
    }
    return acc;
  }

  function isVisible(el) {
    const c = getComputedStyle(el);
    if (c.display === "none" || c.visibility === "hidden" || parseFloat(c.opacity) === 0)
      return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    // sr-only check
    if (r.width <= 2 && r.height <= 2 && c.overflow === "hidden") return false;
    return true;
  }

  function accessibleName(el) {
    const aria = el.getAttribute("aria-label");
    if (aria && aria.trim()) return aria.trim();
    const lby = el.getAttribute("aria-labelledby");
    if (lby) {
      const txt = lby
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent?.trim() || "")
        .join(" ")
        .trim();
      if (txt) return txt;
    }
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT") {
      if (el.id) {
        const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (lbl && lbl.textContent?.trim()) return lbl.textContent.trim();
      }
      const parentLbl = el.closest("label");
      if (parentLbl && parentLbl.textContent?.trim()) return parentLbl.textContent.trim();
      if (el.getAttribute("placeholder")) return `[placeholder:${el.getAttribute("placeholder")}]`;
    }
    const imgAlt = el.querySelector("img[alt]")?.getAttribute("alt");
    if (imgAlt && imgAlt.trim()) return imgAlt.trim();
    const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (txt) return txt;
    if (el.getAttribute("title")) return `[title:${el.getAttribute("title")}]`;
    return "";
  }

  // 1. Landmarks & Headings
  const mains = document.querySelectorAll("main, [role='main']").length;
  const navs = [...document.querySelectorAll("nav, [role='navigation']")].map((n) => ({
    label: n.getAttribute("aria-label") || n.getAttribute("aria-labelledby") || null,
    visible: isVisible(n),
  }));
  const headers = document.querySelectorAll("header, [role='banner']").length;
  const headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => ({
    level: Number(h.tagName[1]),
    text: (h.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60),
    visible: isVisible(h),
    srOnly: h.classList.contains("sr-only"),
  }));
  const h1Count = headings.filter((h) => h.level === 1).length;
  const headingSkips = [];
  for (let i = 1; i < headings.length; i++) {
    if (headings[i].level - headings[i - 1].level > 1) {
      headingSkips.push(`${headings[i - 1].level}->${headings[i].level} (${headings[i].text})`);
    }
  }

  // 2. Interactive controls: accessible names, roles, touch targets
  const interactiveSel =
    'a[href], button, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';
  const missingNames = [];
  const focusableNonControls = [];
  const smallTargets = [];
  const clippedControls = [];

  document.querySelectorAll(interactiveSel).forEach((el) => {
    if (!isVisible(el)) return;
    const r = el.getBoundingClientRect();
    const c = getComputedStyle(el);
    const tag = el.tagName;
    const role = el.getAttribute("role");
    const name = accessibleName(el);

    if (!name || name.startsWith("[placeholder:") || name.startsWith("[title:")) {
      missingNames.push({
        tag,
        role,
        cls: String(el.className).slice(0, 50),
        name: name || "(empty)",
        w: Math.round(r.width),
        h: Math.round(r.height),
      });
    }

    if (
      (tag === "DIV" || tag === "SPAN" || tag === "LI" || tag === "SECTION") &&
      !role &&
      el.hasAttribute("tabindex") &&
      el.getAttribute("tabindex") !== "-1"
    ) {
      focusableNonControls.push({
        tag,
        cls: String(el.className).slice(0, 50),
        name: name.slice(0, 40),
        dataAttrs: [...el.attributes]
          .filter((a) => a.name.startsWith("data-"))
          .map((a) => a.name)
          .join(","),
      });
    }

    // Check inline prose link exception
    const isInlineLink =
      tag === "A" &&
      el.closest("p, li, dd, td") &&
      el.closest("p, li, dd, td").textContent.trim().length > el.textContent.trim().length + 5 &&
      c.display === "inline";

    // Check hit area including ::before/::after pseudo elements and parent label
    let hitW = r.width;
    let hitH = r.height;
    for (const pseudo of ["::before", "::after"]) {
      const pc = getComputedStyle(el, pseudo);
      if (pc.content && pc.content !== "none" && pc.position === "absolute") {
        const pw = parseFloat(pc.width) || 0;
        const ph = parseFloat(pc.height) || 0;
        if (pw > hitW) hitW = pw;
        if (ph > hitH) hitH = ph;
      }
    }
    const parentLabel = el.closest("label");
    if (parentLabel && (tag === "INPUT" || role === "switch" || role === "checkbox")) {
      const lr = parentLabel.getBoundingClientRect();
      hitW = Math.max(hitW, lr.width);
      hitH = Math.max(hitH, lr.height);
    }

    if (!isInlineLink && (hitW < 43.5 || hitH < 43.5)) {
      smallTargets.push({
        tag,
        role,
        name: name.slice(0, 35),
        cls: String(el.className).slice(0, 45),
        w: Math.round(r.width),
        h: Math.round(r.height),
        hitW: Math.round(hitW),
        hitH: Math.round(hitH),
        under24: hitW < 24 || hitH < 24,
      });
    }

    if (el.scrollWidth > el.clientWidth + 2 && (c.overflowX === "hidden" || c.overflowX === "clip")) {
      clippedControls.push({
        tag,
        name: name.slice(0, 35),
        scrollW: el.scrollWidth,
        clientW: el.clientWidth,
      });
    }
  });

  // Check clipped non-interactive tabs/scroll containers (e.g. tabs strip)
  const clippedContainers = [];
  document.querySelectorAll('[role="tablist"], .quiz-modes, nav').forEach((el) => {
    if (!isVisible(el)) return;
    if (el.scrollWidth > el.clientWidth + 4) {
      clippedContainers.push({
        role: el.getAttribute("role") || el.tagName,
        cls: String(el.className).slice(0, 45),
        scrollW: el.scrollWidth,
        clientW: el.clientWidth,
      });
    }
  });

  // 3. Contrast audit on visible text nodes
  const contrastFailures = [];
  const seenText = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const txt = node.nodeValue?.trim();
    if (!txt) continue;
    const el = node.parentElement;
    if (!el || !isVisible(el)) continue;
    const c = getComputedStyle(el);
    if (c.clip === "rect(0px, 0px, 0px, 0px)") continue;
    const fgRaw = parseColor(c.color);
    if (!fgRaw || fgRaw[3] === 0) continue;
    const bg = effectiveBg(el);
    const fg = fgRaw[3] < 1 ? blend(fgRaw, bg) : fgRaw;
    const ratio = contrastRatio(fg, bg);
    const fsPx = parseFloat(c.fontSize);
    const fw = parseFloat(c.fontWeight) || 400;
    const isLarge = fsPx >= 24 || (fsPx >= 18.66 && fw >= 700);
    const threshold = isLarge ? 3.0 : 4.5;
    if (ratio < threshold) {
      const key = `${el.tagName}|${el.className}|${txt.slice(0, 20)}`;
      if (!seenText.has(key)) {
        seenText.add(key);
        contrastFailures.push({
          text: txt.slice(0, 40),
          tag: el.tagName,
          cls: String(el.className).slice(0, 50),
          ratio: Number(ratio.toFixed(2)),
          threshold,
          fg: c.color,
          bg: `rgb(${Math.round(bg[0])},${Math.round(bg[1])},${Math.round(bg[2])})`,
          fontSize: Math.round(fsPx),
          fontWeight: fw,
        });
      }
    }
  }

  // 4. Scrollable regions without accessible name
  const unlabeledScrollRegions = [];
  document.querySelectorAll("div, section, aside").forEach((el) => {
    if (!isVisible(el)) return;
    const c = getComputedStyle(el);
    if (
      (c.overflowX === "auto" || c.overflowX === "scroll") &&
      el.scrollWidth > el.clientWidth + 4
    ) {
      if (!el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby")) {
        unlabeledScrollRegions.push({
          tag: el.tagName,
          cls: String(el.className).slice(0, 50),
          scrollW: el.scrollWidth,
          clientW: el.clientWidth,
        });
      }
    }
  });

  // 5. Images / SVGs missing alt or aria-hidden
  const unlabeledImages = [];
  document.querySelectorAll("img").forEach((img) => {
    if (!isVisible(img)) return;
    if (img.getAttribute("alt") === null && img.getAttribute("aria-hidden") !== "true") {
      unlabeledImages.push({ src: img.getAttribute("src")?.slice(0, 50) });
    }
  });

  return {
    vw,
    vh,
    overflowX,
    scrollHeight,
    landmarks: { mains, headers, navs },
    h1Count,
    headingSkips,
    missingNames,
    focusableNonControls,
    smallTargets,
    clippedControls,
    clippedContainers,
    contrastFailures,
    unlabeledScrollRegions,
    unlabeledImages,
  };
};

const report = {
  routes: [],
  zoom200: [],
  reducedMotion: [],
  interactiveStates: [],
  keyboardPass: [],
  seededStates: [],
};

const browser = await chromium.launch();

// PART 1: Full route audit across light & dark, 390x844 & 1280x800
for (const theme of ["light", "dark"]) {
  for (const [vpName, vp] of [
    ["m", { width: 390, height: 844 }],
    ["d", { width: 1280, height: 800 }],
  ]) {
    const ctx = await browser.newContext({
      viewport: vp,
      deviceScaleFactor: 1,
      hasTouch: vpName === "m",
      isMobile: vpName === "m",
      colorScheme: theme,
    });
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem("theme-preference", t);
        localStorage.setItem("express-arrival-seen:hsk-1", "1");
        localStorage.setItem("ge-chan-off", "1");
      } catch {}
    }, theme);
    const page = await ctx.newPage();
    const consoleErrors = [];
    page.on("pageerror", (e) => consoleErrors.push(String(e)));

    for (const r of ALL_ROUTES) {
      try {
        await page.goto(BASE + r, { waitUntil: "networkidle", timeout: 30000 });
        await page.waitForTimeout(500);
        const domTheme = await page.evaluate(
          () => document.documentElement.dataset.theme
        );
        const res = await page.evaluate(AUDIT_PAGE_FN);
        report.routes.push({
          route: r,
          vp: vpName,
          theme,
          domTheme,
          ...res,
        });

        // Save screenshots for desktop + Express world + offline/404/practice (things pass 1 didn't view)
        const slug = r === "/" ? "home" : r.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "");
        if (
          vpName === "d" ||
          r.startsWith("/express") ||
          r === "/practice" ||
          r === "/offline" ||
          r === "/nope-404"
        ) {
          await page.screenshot({
            path: `${SHOTS_DIR}/${vpName}-${theme}-${slug}.png`,
            fullPage: false,
          });
        }
      } catch (e) {
        report.routes.push({
          route: r,
          vp: vpName,
          theme,
          error: String(e).slice(0, 150),
        });
      }
    }
    await ctx.close();
  }
}

// PART 2: 200% Text Zoom check at 390x844 and 1280x800 (light mode)
for (const [vpName, vp] of [
  ["m", { width: 390, height: 844 }],
  ["d", { width: 1280, height: 800 }],
]) {
  const ctx = await browser.newContext({
    viewport: vp,
    hasTouch: vpName === "m",
    isMobile: vpName === "m",
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("theme-preference", "light");
      localStorage.setItem("express-arrival-seen:hsk-1", "1");
      localStorage.setItem("ge-chan-off", "1");
    } catch {}
  });
  const page = await ctx.newPage();
  for (const r of [...CORE_ROUTES, "/express/words", "/express/grammar"]) {
    await page.goto(BASE + r, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "32px";
    });
    await page.waitForTimeout(300);
    const z = await page.evaluate(() => {
      const vw = window.innerWidth;
      const overflowX = document.documentElement.scrollWidth - vw;
      const clipped = [];
      document.querySelectorAll("button, a, [role='tab'], [role='tablist'], .study-bar, .mobile-nav, .today-chip").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        const c = getComputedStyle(el);
        if (el.scrollWidth > el.clientWidth + 4 && (c.overflowX === "hidden" || c.overflowX === "clip" || el.tagName === "NAV")) {
          clipped.push({
            tag: el.tagName,
            cls: String(el.className).slice(0, 40),
            text: (el.textContent || "").trim().slice(0, 30),
            scrollW: el.scrollWidth,
            clientW: el.clientWidth,
          });
        }
      });
      const nav = document.querySelector(".mobile-nav");
      const navH = nav ? Math.round(nav.getBoundingClientRect().height) : 0;
      const header = document.querySelector("header");
      const headerH = header ? Math.round(header.getBoundingClientRect().height) : 0;
      const headerScrollW = header ? header.scrollWidth : 0;
      return { overflowX, clipped: clipped.slice(0, 12), navH, headerH, headerScrollW };
    });
    const slug = r === "/" ? "home" : r.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "");
    if (["home", "lessons", "vocabulary_q_E4_BD_A0", "quiz", "settings"].includes(slug)) {
      await page.screenshot({ path: `${SHOTS_DIR}/zoom200-${vpName}-${slug}.png` });
    }
    report.zoom200.push({ route: r, vp: vpName, ...z });
  }
  await ctx.close();
}

// PART 3: prefers-reduced-motion check
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await ctx.addInitScript(() => {
    localStorage.setItem("theme-preference", "light");
    localStorage.setItem("express-arrival-seen:hsk-1", "1");
  });
  const page = await ctx.newPage();
  for (const r of ["/", "/lessons/1", "/express", "/express/hsk-1/1", "/writing", "/quiz"]) {
    await page.goto(BASE + r, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    const anims = await page.evaluate(() => {
      const active = [];
      document.querySelectorAll("*").forEach((el) => {
        const c = getComputedStyle(el);
        if (c.animationName && c.animationName !== "none" && parseFloat(c.animationDuration) > 0) {
          active.push({ type: "anim", name: c.animationName, dur: c.animationDuration, cls: String(el.className).slice(0, 40) });
        }
        if (c.transitionDuration && c.transitionDuration !== "0s" && parseFloat(c.transitionDuration) > 0) {
          active.push({ type: "trans", dur: c.transitionDuration, prop: c.transitionProperty, cls: String(el.className).slice(0, 40) });
        }
      });
      return active.slice(0, 20);
    });
    report.reducedMotion.push({ route: r, nonZeroCount: anims.length, sample: anims });
  }
  await ctx.close();
}

// PART 4: Interactive States (Quiz play stage, Express Star Chart, Vocab sheet on 390x667, Review Deck sheet, Home Ge-chan note, Writing picker, Lesson View & Minimap)
for (const theme of ["light", "dark"]) {
  // 4a. Desktop 1280x800 interactive states
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: theme });
    await ctx.addInitScript((t) => {
      localStorage.setItem("theme-preference", t);
      localStorage.setItem("express-arrival-seen:hsk-1", "1");
      localStorage.setItem("ge-chan-off", "1");
    }, theme);
    const page = await ctx.newPage();

    // Quiz play stage (verify A19 desktop 44px scroll)
    await page.goto(BASE + "/quiz", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Start quiz/i }).click();
    await page.waitForURL("**/quiz/play**", { timeout: 10000 });
    await page.waitForTimeout(500);
    const quizPlayD = await page.evaluate(() => {
      const stage = document.querySelector(".quiz-stage");
      const sr = stage?.getBoundingClientRect();
      return {
        innerH: window.innerHeight,
        docScrollH: document.documentElement.scrollHeight,
        stageH: sr ? Math.round(sr.height) : null,
        overflowY: document.documentElement.scrollHeight - window.innerHeight,
      };
    });
    await page.screenshot({ path: `${SHOTS_DIR}/state-d-${theme}-quiz-play.png` });
    const qAudit = await page.evaluate(AUDIT_PAGE_FN);
    report.interactiveStates.push({ state: "quiz-play-desktop", theme, ...quizPlayD, a11y: qAudit });

    // Express Star Chart (click planet chip)
    await page.goto(BASE + "/express", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.locator('a[href*="/express/chart"], button:has-text("Lantern Haven")').first().click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${SHOTS_DIR}/state-d-${theme}-star-chart.png` });
    const scAudit = await page.evaluate(AUDIT_PAGE_FN);
    report.interactiveStates.push({ state: "star-chart-desktop", theme, url: page.url(), a11y: scAudit });

    // Review Deck dialog
    await page.goto(BASE + "/review", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Deck/ }).first().click();
    await page.waitForSelector('[data-slot="dialog-content"], [data-slot="sheet-content"]');
    await page.waitForTimeout(400);
    const deckMetrics = await page.evaluate(() => {
      const s = document.querySelector('[data-slot="dialog-content"], [data-slot="sheet-content"]');
      const r = s?.getBoundingClientRect();
      return { h: r ? Math.round(r.height) : 0, scrollH: s?.scrollHeight, clientH: s?.clientHeight, scrolls: s ? s.scrollHeight > s.clientHeight + 2 : false };
    });
    await page.screenshot({ path: `${SHOTS_DIR}/state-d-${theme}-review-deck.png` });
    report.interactiveStates.push({ state: "review-deck-desktop", theme, ...deckMetrics });

    await ctx.close();
  }

  // 4b. Mobile 390x844 & short 390x667 interactive states
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme: theme });
    await ctx.addInitScript((t) => {
      localStorage.setItem("theme-preference", t);
      localStorage.setItem("express-arrival-seen:hsk-1", "1");
      localStorage.setItem("ge-chan-off", "1");
    }, theme);
    const page = await ctx.newPage();

    // Quiz play stage mobile (verify A20 start bar overlap)
    await page.goto(BASE + "/quiz", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    const quizSetupOverlap = await page.evaluate(() => {
      const bar = document.querySelector(".quiz-start-bar");
      const nav = document.querySelector(".mobile-nav");
      const br = bar?.getBoundingClientRect();
      const nr = nav?.getBoundingClientRect();
      return {
        barBottom: br ? Math.round(br.bottom) : null,
        navTop: nr ? Math.round(nr.top) : null,
        overlapPx: br && nr ? Math.round(br.bottom - nr.top) : null,
      };
    });
    await page.getByRole("button", { name: /Start quiz/i }).click();
    await page.waitForURL("**/quiz/play**", { timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS_DIR}/state-m-${theme}-quiz-play.png` });
    // Click first ChoiceTile
    const tile = page.locator('[data-slot="choice-tile"], .choice-tile').first();
    if (await tile.count()) {
      await tile.click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${SHOTS_DIR}/state-m-${theme}-quiz-answered.png` });
    }
    report.interactiveStates.push({ state: "quiz-mobile", theme, quizSetupOverlap });

    // Express Star Chart mobile
    await page.goto(BASE + "/express", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.locator('a[href*="/express/chart"], button:has-text("Lantern Haven")').first().click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${SHOTS_DIR}/state-m-${theme}-star-chart.png` });

    // Settings mobile section detail
    await page.goto(BASE + "/settings?section=study", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    const settingsAudit = await page.evaluate(AUDIT_PAGE_FN);
    await page.screenshot({ path: `${SHOTS_DIR}/state-m-${theme}-settings-study.png` });
    report.interactiveStates.push({ state: "settings-study-mobile", theme, a11y: settingsAudit });

    // Lesson reader slide 2 + minimap popover
    await page.goto(BASE + "/lessons/1", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    const mapBtn = page.locator(".lesson-map-trigger, button[aria-label*='section' i], button[aria-label*='map' i]").first();
    if (await mapBtn.count()) {
      await mapBtn.click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${SHOTS_DIR}/state-m-${theme}-lesson-minimap.png` });
    }

    // Short phone 390x667 vocab sheet + review deck scroll check
    await page.setViewportSize({ width: 390, height: 667 });
    await page.goto(BASE + "/vocabulary?q=%E4%BD%A0", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.locator('main button:has-text("你")').first().click();
    await page.waitForSelector('[data-slot="sheet-content"]');
    await page.waitForTimeout(400);
    const vocabSheet667 = await page.evaluate(() => {
      const s = document.querySelector('[data-slot="sheet-content"]');
      const c = s ? getComputedStyle(s) : null;
      return {
        clientH: s?.clientHeight,
        scrollH: s?.scrollHeight,
        scrolls: s ? s.scrollHeight > s.clientHeight + 2 : false,
        radius: c?.borderTopLeftRadius,
      };
    });
    await page.screenshot({ path: `${SHOTS_DIR}/state-m667-${theme}-vocab-sheet.png` });
    report.interactiveStates.push({ state: "vocab-sheet-390x667", theme, ...vocabSheet667 });

    await page.goto(BASE + "/review", { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.getByRole("button", { name: /Deck/ }).first().click();
    await page.waitForSelector('[data-slot="dialog-content"], [data-slot="sheet-content"]');
    await page.waitForTimeout(400);
    const deckSheet667 = await page.evaluate(() => {
      const s = document.querySelector('[data-slot="dialog-content"], [data-slot="sheet-content"]');
      return {
        clientH: s?.clientHeight,
        scrollH: s?.scrollHeight,
        scrolls: s ? s.scrollHeight > s.clientHeight + 2 : false,
      };
    });
    await page.screenshot({ path: `${SHOTS_DIR}/state-m667-${theme}-review-deck.png` });
    report.interactiveStates.push({ state: "review-deck-390x667", theme, ...deckSheet667 });

    await ctx.close();
  }
}

// PART 5: Keyboard-only navigation & focus ring check
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => {
    localStorage.setItem("theme-preference", "light");
    localStorage.setItem("express-arrival-seen:hsk-1", "1");
    localStorage.setItem("ge-chan-off", "1");
  });
  const page = await ctx.newPage();
  for (const r of ["/", "/lessons", "/express/hsk-1/1"]) {
    await page.goto(BASE + r, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    const tabs = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return null;
        const c = getComputedStyle(el);
        return {
          tag: el.tagName,
          role: el.getAttribute("role"),
          cls: String(el.className).slice(0, 40),
          text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30),
          outline: `${c.outlineWidth} ${c.outlineStyle} ${c.outlineColor}`,
          offset: c.outlineOffset,
        };
      });
      tabs.push(info);
    }
    report.keyboardPass.push({ route: r, tabs });
  }
  // Test '/' shortcut on Home
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.keyboard.press("/");
  const focusedAfterSlash = await page.evaluate(() => ({
    tag: document.activeElement?.tagName,
    type: document.activeElement?.getAttribute("type"),
    placeholder: document.activeElement?.getAttribute("placeholder"),
  }));
  report.keyboardPass.push({ shortcut: "/", focusedAfterSlash });
  await ctx.close();
}

// PART 6: Seeded IndexedDB learner state (Today strip, seals, status marks, score tickets, Review active card)
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => {
    localStorage.setItem("theme-preference", "light");
    localStorage.setItem("express-arrival-seen:hsk-1", "1");
    localStorage.setItem("ge-chan-off", "1");
  });
  const page = await ctx.newPage();
  await page.goto(BASE + "/settings", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const env = await (await page.request.get(BASE + "/api/corpus/items/dc2-ec1-l01-v001")).json();
  const rev = env.corpus_revision || "v1";
  await page.evaluate(async (rev) => {
    const db = await new Promise((res, rej) => {
      const req = indexedDB.open("chinese-learning-v1");
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    const now = new Date().toISOString();
    const fsrsCard = { due: new Date(0), stability: 0, difficulty: 0, elapsed_days: 0, scheduled_days: 0, reps: 0, lapses: 0, state: 0, learning_steps: 0 };
    const tx = db.transaction(
      ["lessonProgress", "writingAttempts", "reviewCards", "studyDestinations", "quizResults", "studyMarks"],
      "readwrite"
    );
    tx.objectStore("lessonProgress").put({
      lessonId: "dc2-ec1-l01",
      lessonNumber: 1,
      lastSectionId: "dc2-ec1-l01-s01",
      completedSectionIds: ["dc2-ec1-l01-s01"],
      updatedAt: now,
    });
    tx.objectStore("studyDestinations").put({
      id: "lesson",
      href: "/lessons/1",
      label: "L1 · 你好",
      position: 1,
      updatedAt: now,
    });
    tx.objectStore("writingAttempts").put({
      id: "w-seed-1",
      character: "你",
      startedAt: now,
      completedAt: now,
      totalMistakes: 0,
      totalStrokes: 7,
      mode: "quiz",
      hintCount: 0,
      completed: true,
    });
    tx.objectStore("writingAttempts").put({
      id: "w-seed-2",
      character: "好",
      startedAt: now,
      completedAt: now,
      totalMistakes: 2,
      totalStrokes: 6,
      mode: "quiz",
      hintCount: 0,
      completed: true,
    });
    for (let i = 0; i < 4; i++) {
      tx.objectStore("reviewCards").put({
        id: `rec-seed-${i}`,
        sourceItemId: "dc2-ec1-l01-v001",
        kind: "recognition",
        front: ["你", "好", "吗", "我"][i],
        back: ["nǐ\nyou", "hǎo\ngood", "ma\nquestion", "wǒ\nI"][i],
        corpusRevision: rev,
        card: fsrsCard,
        due: 0,
        algorithmVersion: "test",
      });
    }
    tx.objectStore("studyMarks").put({ id: "dc2-ec1-l01-v001", studied: false, flagged: true, updatedAt: now });
    tx.objectStore("quizResults").put({
      id: "qr-seed-1",
      game: "flashcards",
      difficulty: "easy",
      score: 120,
      correct: 8,
      total: 10,
      outcome: "cleared",
      chapters: [1],
      finishedAt: now,
    });
    await new Promise((r, j) => { tx.oncomplete = r; tx.onerror = j; });
    db.close();
  }, rev);

  for (const [r, name] of [["/", "home"], ["/lessons", "lessons"], ["/writing", "writing"], ["/review", "review"], ["/quiz", "quiz"]]) {
    await page.goto(BASE + r, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS_DIR}/seeded-d-light-${name}.png` });
    const a11y = await page.evaluate(AUDIT_PAGE_FN);
    report.seededStates.push({ route: r, a11y });
  }
  await ctx.close();
}

await browser.close();
fs.writeFileSync(`${OUT_DIR}/audit-results.json`, JSON.stringify(report, null, 2));
console.log("AUDIT COMPLETE. Routes:", report.routes.length, "Zoom:", report.zoom200.length, "States:", report.interactiveStates.length);
