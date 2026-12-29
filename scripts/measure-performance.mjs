// Run against an isolated production server. Each page sample has fresh storage
// and HTTP caches; service-worker installation is excluded from page metrics.
import { chromium, devices } from "@playwright/test";
import { writeFile } from "node:fs/promises";

const baseURL = process.env.PERF_BASE_URL ?? "http://127.0.0.1:3100";
const output = process.argv[2] ?? "/tmp/chinese-learning-performance.json";
const browser = await chromium.launch();
const results = { baseURL, cpuSlowdown: 4, samples: 3, pages: {}, navigation: {}, api: {} };
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function openPhone() {
  const context = await browser.newContext({ ...devices["Pixel 7"], serviceWorkers: "block" });
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate: results.cpuSlowdown });
  return { context, page, session };
}

/** Taps a visible link and resolves with the time until `ready` is on the new screen. */
async function tap(page, href, ready) {
  const link = page.locator(`a[href="${href}"]:visible`).first();
  await link.waitFor();
  await page.waitForTimeout(700);
  return link.evaluate((anchor, [path, selector]) => new Promise((resolve) => {
    const started = performance.now();
    const check = () => requestAnimationFrame(() => {
      if (location.pathname === path && document.querySelector(selector)) resolve(performance.now() - started);
      else check();
    });
    anchor.click();
    check();
  }), [href, ready]);
}

try {
  for (const route of ["/", "/lessons", "/lessons/4", "/vocabulary", "/writing", "/review", "/express"]) {
    const samples = [];
    for (let sample = 0; sample < results.samples; sample++) {
      const { context, page } = await openPhone();
      await page.addInitScript(() => {
        window.perfMetrics = { lcp: 0, cls: 0, longTaskMs: 0 };
        const observe = (type, record) =>
          new PerformanceObserver((list) => list.getEntries().forEach(record)).observe({ type, buffered: true });
        observe("largest-contentful-paint", (entry) => { window.perfMetrics.lcp = entry.startTime; });
        observe("layout-shift", (entry) => { if (!entry.hadRecentInput) window.perfMetrics.cls += entry.value; });
        observe("longtask", (entry) => { window.perfMetrics.longTaskMs += Math.max(0, entry.duration - 50); });
      });
      await page.goto(`${baseURL}${route}`, { waitUntil: "networkidle" });
      samples.push(await page.evaluate(() => ({
        ...window.perfMetrics,
        scriptBytes: performance.getEntriesByType("resource")
          .filter((entry) => new URL(entry.name).pathname.endsWith(".js"))
          .reduce((sum, entry) => sum + entry.decodedBodySize, 0),
        domElements: document.querySelectorAll("*").length,
      })));
      await context.close();
    }
    results.pages[route] = Object.fromEntries(
      Object.keys(samples[0]).map((key) => [key, median(samples.map((sample) => sample[key]))]),
    );
  }

  const taps = {};
  for (let sample = 0; sample < results.samples; sample++) {
    const { context, page, session } = await openPhone();
    await session.send("Network.enable");
    await session.send("Network.emulateNetworkConditions", {
      offline: false, latency: 100, downloadThroughput: 1.25e6, uploadThroughput: 6e5,
    });
    await page.goto(`${baseURL}/lessons`, { waitUntil: "networkidle" });
    for (const [name, href, ready] of [
      ["review, first visit", "/review", "main h1"],
      ["lessons, again", "/lessons", "a[href^='/lessons/1']"],
      ["lesson 1, first visit", "/lessons/1", ".reader section"],
      ["lessons, third visit", "/lessons", "a[href^='/lessons/1']"],
      ["lesson 1, again", "/lessons/1", ".reader section"],
    ]) (taps[name] ??= []).push(await tap(page, href, ready));
    await context.close();
  }
  for (const [name, times] of Object.entries(taps)) results.navigation[name] = { medianMs: median(times) };

  const context = await browser.newContext();
  for (const route of ["/api/corpus/items/dc2-ec1-l04-v003", "/api/corpus/search?kind=all&q=study&language=all", "/api/corpus/characters"]) {
    const times = [];
    for (let i = 0; i < 8; i++) {
      const started = performance.now();
      const response = await context.request.get(`${baseURL}${route}`);
      if (!response.ok()) throw new Error(`API failed: ${route}`);
      times.push(performance.now() - started);
    }
    results.api[route] = { medianMs: median(times.slice(1)) };
  }
  await context.close();
  await writeFile(output, `${JSON.stringify(results, null, 2)}\n`);
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
