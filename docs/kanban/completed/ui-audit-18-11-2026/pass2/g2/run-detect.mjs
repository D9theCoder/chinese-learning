import { chromium } from "/home/kevin/coding/chinese-learning/node_modules/playwright/index.mjs";
import { spawnSync } from "node:child_process";
import fs from "node:fs";

const IMPECCABLE =
  "/home/kevin/.claude/plugins/cache/impeccable/impeccable/4.9.1/skills/impeccable/scripts/impeccable";
const BASE = "http://127.0.0.1:3122";
const OUT_DIR =
  "/home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g2";

const ROUTES = [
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
];

function runCliDetect(url, viewport) {
  const args = ["detect", "--json", "--viewport", viewport, url];
  const res = spawnSync(IMPECCABLE, args, {
    env: {
      ...process.env,
      TMPDIR: "/tmp",
      IMPECCABLE_BROWSER:
        "/home/kevin/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome",
    },
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  let findings = [];
  let parseError = null;
  try {
    findings = JSON.parse(res.stdout || "[]");
  } catch (e) {
    parseError = String(e);
  }
  return {
    mode: "cli-url",
    url,
    viewport,
    theme: "light",
    exitCode: res.status,
    stderr: (res.stderr || "").trim(),
    parseError,
    count: findings.length,
    findings,
  };
}

function runCdpDetect(port) {
  const args = [
    "detect",
    "--cdp",
    String(port),
    "--target",
    "127.0.0.1:3122",
    "--json",
  ];
  const res = spawnSync(IMPECCABLE, args, {
    env: { ...process.env, TMPDIR: "/tmp" },
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });
  let findings = [];
  let parseError = null;
  try {
    findings = JSON.parse(res.stdout || "[]");
  } catch (e) {
    parseError = String(e);
  }
  return {
    exitCode: res.status,
    stderr: (res.stderr || "").trim(),
    parseError,
    count: findings.length,
    findings,
  };
}

const results = [];

// 1. Direct CLI URL scans in light mode at 1280x800 and 390x844
for (const vp of ["1280x800", "390x844"]) {
  for (const r of ROUTES) {
    const url = BASE + r;
    const res = runCliDetect(url, vp);
    console.log(
      `[CLI light ${vp}] ${r} -> exit=${res.exitCode}, findings=${res.count}${res.stderr ? " stderr=" + res.stderr.slice(0, 80) : ""}`
    );
    results.push(res);
  }
}

// 2. CDP scans in dark mode (1280x800 and 390x844) + extra routes (light & dark)
for (const theme of ["dark", "light"]) {
  const routesToScan =
    theme === "dark" ? [...ROUTES, ...EXTRA_ROUTES] : EXTRA_ROUTES;
  const viewports =
    theme === "dark"
      ? [
          ["1280x800", { width: 1280, height: 800 }],
          ["390x844", { width: 390, height: 844 }],
        ]
      : [["1280x800", { width: 1280, height: 800 }]];

  for (const [vpLabel, vp] of viewports) {
    const port = 9225;
    const userDir = `/tmp/pw-cdp-${theme}-${vpLabel}-${Date.now()}`;
    const ctx = await chromium.launchPersistentContext(userDir, {
      headless: true,
      args: [`--remote-debugging-port=${port}`],
      viewport: vp,
      colorScheme: theme,
      isMobile: vpLabel === "390x844",
      hasTouch: vpLabel === "390x844",
    });
    const page = ctx.pages()[0] || (await ctx.newPage());
    await page.addInitScript((t) => {
      try {
        localStorage.setItem("theme-preference", t);
        localStorage.setItem("express-arrival-seen:hsk-1", "1");
      } catch {}
    }, theme);

    for (const r of routesToScan) {
      const url = BASE + r;
      await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
      await page.waitForTimeout(400);
      const actualTheme = await page.evaluate(
        () => document.documentElement.dataset.theme
      );
      const cdpRes = runCdpDetect(port);
      console.log(
        `[CDP ${theme}(dom=${actualTheme}) ${vpLabel}] ${r} -> exit=${cdpRes.exitCode}, findings=${cdpRes.count}`
      );
      results.push({
        mode: "cdp",
        url,
        viewport: vpLabel,
        theme,
        domTheme: actualTheme,
        ...cdpRes,
      });
    }
    await ctx.close();
    fs.rmSync(userDir, { recursive: true, force: true });
  }
}

fs.writeFileSync(`${OUT_DIR}/detect-live.json`, JSON.stringify(results, null, 2));
console.log("Saved detect-live.json, total scans:", results.length);
