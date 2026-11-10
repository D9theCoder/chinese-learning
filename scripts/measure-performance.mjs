// Run against an isolated production server. Each navigation has fresh storage
// and HTTP caches; service-worker installation is excluded from page metrics.
import { chromium, devices } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";

const baseURL = process.env.PERF_BASE_URL ?? "http://127.0.0.1:3100";
const output = process.argv[2] ?? "/tmp/chinese-learning-performance.json";
const browser = await chromium.launch();
const results = { baseURL, cpuSlowdown: 4, samples: 3, pages: {}, api: {}, storage: {} };
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

try {
  for (const route of ["/", "/lessons/4", "/study", "/downloads", "/writing"]) {
    const samples = [];
    for (let sample = 0; sample < results.samples; sample++) {
      const context = await browser.newContext({ ...devices["Pixel 7"], serviceWorkers: "block" });
      const page = await context.newPage();
      const session = await context.newCDPSession(page);
      await session.send("Emulation.setCPUThrottlingRate", { rate: results.cpuSlowdown });
      await page.addInitScript(() => {
        window.perfMetrics = { lcp: 0, cls: 0, longTaskMs: 0 };
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) window.perfMetrics.lcp = entry.startTime;
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            if (!entry.hadRecentInput) window.perfMetrics.cls += entry.value;
        }).observe({ type: "layout-shift", buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) window.perfMetrics.longTaskMs += Math.max(0, entry.duration - 50);
        }).observe({ type: "longtask", buffered: true });
      });
      await page.goto(`${baseURL}${route}`, { waitUntil: "networkidle" });
      const metrics = await page.evaluate(() => {
        const resources = performance.getEntriesByType("resource");
        const scripts = resources.filter((entry) => new URL(entry.name).pathname.endsWith(".js"));
        return {
          ...window.perfMetrics,
          fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0,
          scriptBytes: scripts.reduce((sum, entry) => sum + entry.decodedBodySize, 0),
          scriptRequests: scripts.length,
          domElements: document.querySelectorAll("*").length,
          overflow: document.documentElement.scrollWidth > window.innerWidth,
        };
      });
      samples.push(metrics);
      if (sample === 0) {
        await mkdir(".impeccable/review/performance", { recursive: true });
        await page.screenshot({ path: `.impeccable/review/performance/mobile-${route.replaceAll("/", "-") || "home"}.png` });
      }
      await context.close();
    }
    results.pages[route] = Object.fromEntries(
      Object.keys(samples[0]).map((key) => [key, typeof samples[0][key] === "number" ? median(samples.map((sample) => sample[key])) : samples.some((sample) => sample[key])]),
    );
  }
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1440, height: 1000 } });
  for (const route of ["/api/corpus/items/dc2-ec1-l04-v003", "/api/corpus/search?kind=all&q=study&language=all", "/api/corpus/characters"]) {
    await context.request.get(`${baseURL}${route}`);
    const times = [];
    for (let i = 0; i < 7; i++) {
      const started = performance.now();
      const response = await context.request.get(`${baseURL}${route}`);
      if (!response.ok()) throw new Error(`API failed: ${route}`);
      times.push(performance.now() - started);
    }
    results.api[route] = { medianMs: median(times) };
  }
  const page = await context.newPage();
  await page.goto(baseURL, { waitUntil: "networkidle" });
  await page.screenshot({ path: ".impeccable/review/performance/desktop-home.png" });
  const lessons = await Promise.all(Array.from({ length: 15 }, async (_, index) => {
    const lessonNumber = index + 1;
    const payload = JSON.parse(await readFile(`books/dc2-ec1/lessons/l${String(lessonNumber).padStart(2, "0")}.json`, "utf8"));
    return { key: `dc2-ec1:${lessonNumber}`, lessonId: payload.id, payload, corpusRevision: "a".repeat(64), downloadedAt: "2026-10-14T00:00:00Z", strokeDataRevision: "perf-fixture", availableCharacters: [], missingCharacters: [] };
  }));
  const inventory = JSON.parse(await readFile("public/hanzi-data/inventory.json", "utf8"));
  const assets = await Promise.all(inventory.supported.map(async (character) => ({
    key: `perf-fixture:${character}`, character, revision: "perf-fixture",
    data: JSON.parse(await readFile(`public/hanzi-data/${character}.json`, "utf8")),
  })));
  await page.evaluate(async ({ lessons, assets }) => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open("chinese-learning-v1");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = database.transaction(["lessonDownloads", "assetInventory"], "readwrite");
    for (const lesson of lessons) transaction.objectStore("lessonDownloads").put(lesson);
    for (const asset of assets) transaction.objectStore("assetInventory").put(asset);
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  }, { lessons, assets });
  await page.addInitScript(() => {
    window.storageReads = [];
    for (const method of ["getAll", "get", "count"]) {
      const original = IDBObjectStore.prototype[method];
      IDBObjectStore.prototype[method] = function (...args) {
        const started = performance.now();
        const request = original.apply(this, args);
        const store = this.name;
        request.addEventListener("success", () => {
          window.storageReads.push({ store, method, ms: performance.now() - started, bytes: new TextEncoder().encode(JSON.stringify(request.result ?? null)).length });
        });
        return request;
      };
    }
  });
  for (const route of ["/", "/downloads"]) {
    await page.goto(`${baseURL}${route}`, { waitUntil: "networkidle" });
    results.storage[route] = await page.evaluate(() => window.storageReads);
  }
  results.storage.fixture = { lessons: lessons.length, assets: assets.length };
  await context.close();
  await writeFile(output, `${JSON.stringify(results, null, 2)}\n`);
  console.log(JSON.stringify({
    output,
    pages: results.pages,
    api: results.api,
    storage: Object.fromEntries(Object.entries(results.storage)
      .filter(([, reads]) => Array.isArray(reads))
      .map(([route, reads]) => [route, {
        requests: reads.length,
        returnedBytes: reads.reduce((sum, read) => sum + read.bytes, 0),
      }])),
  }, null, 2));
} finally {
  await browser.close();
}
