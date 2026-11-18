import { chromium } from "/home/kevin/coding/chinese-learning/node_modules/playwright/index.mjs";
import { spawnSync } from "node:child_process";
import fs from "node:fs";

const BASE = "http://127.0.0.1:3122";
const OUT_DIR =
  "/home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g2";
const SHOTS = `${OUT_DIR}/shots`;
const CLI =
  "/home/kevin/.claude/plugins/cache/impeccable/impeccable/4.9.1/skills/impeccable/scripts/impeccable";

const REAL_EXPRESS_ROUTES = [
  "/express/hsk-1/r01",
  "/express/hsk-1/r01/l1",
  "/express/hsk-1/r01/a1",
  "/express/hsk-1/r01/boss",
  "/express/chart",
];

function slug(r) {
  return r.replace(/^\//, "").replace(/[^a-zA-Z0-9]+/g, "_");
}

function runDetect(args, envExtra = {}) {
  const res = spawnSync(CLI, args, {
    encoding: "utf8",
    timeout: 45000,
    env: {
      ...process.env,
      IMPECCABLE_BROWSER:
        "/home/kevin/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome",
      TMPDIR: "/tmp",
      ...envExtra,
    },
  });
  let parsed = null;
  if (res.stdout?.trim()) {
    try {
      parsed = JSON.parse(res.stdout);
    } catch {}
  }
  return {
    exitCode: res.status,
    count: parsed?.findings?.length ?? 0,
    findings: parsed?.findings ?? [],
    rawLen: (res.stdout || "").length,
    err: (res.stderr || "").slice(0, 200),
  };
}

async function auditDom(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const overflowX = document.documentElement.scrollWidth - vw;
    const h1Count = document.querySelectorAll("h1").length;
    const mains = document.querySelectorAll("main, [role='main']").length;
    const headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => ({
      lvl: Number(h.tagName[1]),
      txt: (h.textContent || "").trim().slice(0, 40),
      fs: getComputedStyle(h).fontSize,
    }));
    const bodyFs = getComputedStyle(document.body).fontSize;
    const small44 = [];
    const missingNames = [];
    const focusableNonControls = [];
    const sel =
      'a[href], button, [role="button"], [role="tab"], [role="switch"], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    for (const el of document.querySelectorAll(sel)) {
      const c = getComputedStyle(el);
      if (c.display === "none" || c.visibility === "hidden" || parseFloat(c.opacity) === 0) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (r.width <= 2 && r.height <= 2 && c.overflow === "hidden") continue;
      const name =
        el.getAttribute("aria-label") ||
        el.textContent?.replace(/\s+/g, " ").trim() ||
        el.getAttribute("title") ||
        "";
      if (!name) missingNames.push({ tag: el.tagName, cls: String(el.className).slice(0, 40) });
      if (
        (el.tagName === "DIV" || el.tagName === "SPAN" || el.tagName === "LI") &&
        !el.getAttribute("role") &&
        el.hasAttribute("tabindex")
      ) {
        focusableNonControls.push({ tag: el.tagName, name: name.slice(0, 40) });
      }
      if (r.width < 43.5 || r.height < 43.5) {
        small44.push({
          tag: el.tagName,
          name: name.slice(0, 32),
          w: Math.round(r.width),
          h: Math.round(r.height),
        });
      }
    }
    return { vw, vh, overflowX, scrollHeight: document.documentElement.scrollHeight, h1Count, mains, bodyFs, headings, small44, missingNames, focusableNonControls };
  });
}

async function main() {
  const results = { expressWorldDom: [], expressWorldDetect: [], extraChecks: {} };

  // 1. Playwright audit + screenshots of real Express world routes
  const browser = await chromium.launch({ headless: true });
  for (const theme of ["light", "dark"]) {
    for (const vp of [
      { name: "d", width: 1280, height: 800 },
      { name: "m", width: 390, height: 844 },
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        colorScheme: theme,
      });
      await ctx.addInitScript((th) => {
        localStorage.setItem("theme-preference", th);
        localStorage.setItem("express-arrival-seen:hsk-1", "1");
      }, theme);
      const page = await ctx.newPage();
      for (const route of REAL_EXPRESS_ROUTES) {
        await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
        await page.waitForTimeout(350);
        const dom = await auditDom(page);
        const sname = `${vp.name}-${theme}-${slug(route)}.png`;
        await page.screenshot({ path: `${SHOTS}/${sname}` });
        results.expressWorldDom.push({ theme, vp: vp.name, route, shot: sname, ...dom });
      }
      await ctx.close();
    }
  }

  // 2. Extra checks:
  // A) AppShell stale --chrome-top check: load /express -> click Search or navigate client-side to /quiz
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: "light" });
    await ctx.addInitScript(() => {
      localStorage.setItem("theme-preference", "light");
      localStorage.setItem("express-arrival-seen:hsk-1", "1");
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/express`, { waitUntil: "networkidle" });
    const chromeTopOnExpress = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--chrome-top")
    );
    // Client-side click sidebar "Quiz" link
    await page.locator('nav[aria-label="Main navigation"] a[href="/quiz"]').click();
    await page.waitForURL("**/quiz");
    await page.waitForTimeout(350);
    const afterNav = await page.evaluate(() => {
      const header = document.querySelector("header");
      const main = document.querySelector("main");
      const ct = getComputedStyle(document.documentElement).getPropertyValue("--chrome-top");
      const hr = header ? header.getBoundingClientRect() : null;
      const mr = main ? main.getBoundingClientRect() : null;
      return { chromeTopAfterNav: ct, headerRect: hr ? { top: hr.top, bottom: hr.bottom, h: hr.height } : null, mainTop: mr?.top ?? null };
    });
    await page.screenshot({ path: `${SHOTS}/state-appshell-after-express-to-quiz.png` });
    results.extraChecks.appShellChromeTop = { chromeTopOnExpress, ...afterNav };
    await ctx.close();
  }

  // B) Quiz ResultBand (answer + check reveal) in light + dark mobile & desktop
  for (const theme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme });
    await ctx.addInitScript((th) => {
      localStorage.setItem("theme-preference", th);
    }, theme);
    const page = await ctx.newPage();
    await page.goto(`${BASE}/quiz`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Start quiz/i }).click();
    await page.waitForTimeout(300);
    // Click first option button
    await page.locator(".quiz-choice").first().click({ timeout: 5000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SHOTS}/state-m-${theme}-quiz-result.png` });
    const resultMetrics = await page.evaluate(() => {
      const band = document.querySelector("[data-result-band], .quiz-result, [class*='result']");
      const r = band ? band.getBoundingClientRect() : null;
      return {
        scrollH: document.documentElement.scrollHeight,
        innerH: window.innerHeight,
        bandRect: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) } : null,
      };
    });
    results.extraChecks[`quizResult_${theme}`] = resultMetrics;
    await ctx.close();
  }

  // C) Writing canvas touch-action + mobile settings switch hit sizes check
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/writing`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Practice writing/i }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/state-m-light-writing-practice.png` });
    const writingTouch = await page.evaluate(() => {
      const svgs = [...document.querySelectorAll("svg")].map((s) => ({
        w: Math.round(s.getBoundingClientRect().width),
        h: Math.round(s.getBoundingClientRect().height),
        touchAction: getComputedStyle(s).touchAction,
        parentTouchAction: s.parentElement ? getComputedStyle(s.parentElement).touchAction : null,
      }));
      return svgs.filter((s) => s.w >= 150);
    });
    results.extraChecks.writingTouchAction = writingTouch;

    await page.goto(`${BASE}/settings`, { waitUntil: "networkidle" });
    const settingsMobileSwitches = await page.evaluate(() => {
      return [...document.querySelectorAll('[role="switch"]')].map((el) => {
        const r = el.getBoundingClientRect();
        const bef = getComputedStyle(el, "::before");
        const par = el.closest("label, .setting-row");
        return {
          name: el.getAttribute("aria-label") || el.id,
          w: Math.round(r.width),
          h: Math.round(r.height),
          beforeW: bef.width,
          beforeH: bef.height,
          parentTag: par?.tagName,
        };
      });
    });
    results.extraChecks.settingsMobileSwitches = settingsMobileSwitches;
    await ctx.close();
  }

  // D) Boss stage interactive attempt + PaperPlayer interactive step
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" });
    await ctx.addInitScript(() => {
      localStorage.setItem("theme-preference", "light");
      localStorage.setItem("express-arrival-seen:hsk-1", "1");
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/express/hsk-1/r01/boss`, { waitUntil: "networkidle" });
    await page.waitForTimeout(350);
    // Try starting boss if there's a Start button
    const startBtn = page.getByRole("button", { name: /start|begin|challenge/i });
    if ((await startBtn.count()) > 0) {
      await startBtn.first().click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${SHOTS}/state-m-light-boss-active.png` });
    }
    const bossHtmlSummary = await page.evaluate(() => ({
      h1: document.querySelector("h1")?.textContent?.trim(),
      buttons: [...document.querySelectorAll("button, a")].slice(0, 12).map((b) => b.textContent?.trim()),
    }));
    results.extraChecks.bossInteractive = bossHtmlSummary;
    await ctx.close();
  }

  await browser.close();

  // 3. Run impeccable detect --json on real Express world routes (light + dark)
  for (const route of REAL_EXPRESS_ROUTES) {
    const res1280 = runDetect(["detect", `${BASE}${route}`, "--viewport", "1280x800", "--json"]);
    const res390 = runDetect(["detect", `${BASE}${route}`, "--viewport", "390x844", "--json"]);
    results.expressWorldDetect.push({ theme: "light", vp: "1280x800", route, ...res1280 });
    results.expressWorldDetect.push({ theme: "light", vp: "390x844", route, ...res390 });
  }

  // Dark CDP for real Express world routes
  const userDataDir = "/tmp/imp-cdp-supp";
  fs.rmSync(userDataDir, { recursive: true, force: true });
  const cdpCtx = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    colorScheme: "dark",
    viewport: { width: 1280, height: 800 },
    args: ["--remote-debugging-port=9226"],
  });
  await cdpCtx.addInitScript(() => {
    localStorage.setItem("theme-preference", "dark");
    localStorage.setItem("express-arrival-seen:hsk-1", "1");
  });
  const cdpPage = await cdpCtx.newPage();
  for (const route of REAL_EXPRESS_ROUTES) {
    await cdpPage.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
    await cdpPage.waitForTimeout(250);
    const res = runDetect(["detect", "--cdp", "9226", "--target", "127.0.0.1:3122", "--json"]);
    results.expressWorldDetect.push({ theme: "dark", vp: "1280x800", route, ...res });
  }
  await cdpCtx.close();

  fs.writeFileSync(`${OUT_DIR}/supplement-results.json`, JSON.stringify(results, null, 2));
  console.log("SUPPLEMENT COMPLETE.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
