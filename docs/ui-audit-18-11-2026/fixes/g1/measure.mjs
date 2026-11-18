import { chromium } from "../../../../node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const phase = process.argv[2] || "before";
if (!["before", "after"].includes(phase)) {
  throw new Error(`Usage: node measure.mjs <before|after> (got ${phase})`);
}

const PORT = 3133;
const BASE = `http://127.0.0.1:${PORT}`;
const SHOTS_DIR = `/tmp/ui-fix-g1/${phase}`;
const OUT_DIR = path.resolve("docs/ui-audit-18-11-2026/fixes/g1");
fs.mkdirSync(SHOTS_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const viewports = [
  { key: "m", width: 390, height: 844 },
  { key: "d", width: 1280, height: 800 },
];
const themes = ["light", "dark"];

async function freezeAndShot(page, name) {
  await page.evaluate(() => {
    for (const anim of document.getAnimations()) {
      anim.pause();
    }
  });
  await page.screenshot({
    path: `${SHOTS_DIR}/${name}.png`,
    fullPage: false,
    animations: "disabled",
  });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function getFocusRing(page, locator) {
  // Trigger keyboard focus-visible using Tab after focusing previous or via keyboard navigation,
  // or check computed style while keyboard-focused.
  await page.keyboard.press("Tab");
  // Wait a tick
  await page.waitForTimeout(50);
  // Also allow focusing specific locator via script + keyboard Tab simulation if needed:
  return await locator.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      matchesFocusVisible: el.matches(":focus-visible"),
      outlineWidth: s.outlineWidth,
      outlineStyle: s.outlineStyle,
      outlineColor: s.outlineColor,
      outlineOffset: s.outlineOffset,
      boxShadow: s.boxShadow,
    };
  });
}

const results = { phase, port: PORT, runs: [] };

const browser = await chromium.launch();

for (const theme of themes) {
  for (const vp of viewports) {
    const run = { theme, viewport: `${vp.width}x${vp.height}`, checks: {} };
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1,
      hasTouch: vp.key === "m",
      isMobile: vp.key === "m",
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

    // 1. Settings reading: C1 Switches (size + label association + focus ring) & C6 SettingsIcon
    await page.goto(`${BASE}/settings?section=reading`, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(300);

    const switches = await page.evaluate(() => {
      return [...document.querySelectorAll('[role="switch"]')].map((el) => {
        const r = el.getBoundingClientRect();
        const labelEl = el.id ? document.querySelector(`label[for="${el.id}"]`) : null;
        return {
          id: el.id || null,
          ariaLabelledBy: el.getAttribute("aria-labelledby"),
          ariaLabel: el.getAttribute("aria-label"),
          hasHtmlForLabel: Boolean(labelEl),
          labelText: (labelEl?.textContent || document.getElementById(el.getAttribute("aria-labelledby") || "")?.textContent || "").trim(),
          w: Math.round(r.width * 10) / 10,
          h: Math.round(r.height * 10) / 10,
          checked: el.getAttribute("aria-checked"),
        };
      });
    });

    // Test clicking the first switch label text (Show pinyin) to verify htmlFor / activation
    const firstSwitchBefore = await page.locator('[role="switch"]').first().getAttribute("aria-checked");
    const firstLabelText = switches[0]?.labelText || "Show pinyin";
    await page.getByText(firstLabelText, { exact: true }).first().click();
    await page.waitForTimeout(150);
    const firstSwitchAfterLabelClick = await page.locator('[role="switch"]').first().getAttribute("aria-checked");
    // restore if toggled
    if (firstSwitchAfterLabelClick !== firstSwitchBefore) {
      await page.locator('[role="switch"]').first().click();
      await page.waitForTimeout(150);
    }

    // Keyboard focus first switch to measure focus ring
    await page.locator('[role="switch"]').first().focus();
    // Simulate keyboard modality by pressing Shift+Tab then Tab
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await page.waitForTimeout(100);
    const switchFocus = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return null;
      const s = getComputedStyle(el);
      return {
        tag: el.tagName,
        role: el.getAttribute("role"),
        matchesFocusVisible: el.matches(":focus-visible"),
        outline: `${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor}`,
        outlineOffset: s.outlineOffset,
        boxShadow: s.boxShadow,
      };
    });

    // Check Switch ::after pseudo hit-area geometry & hit-testing at y - 8px (inside 44px band)
    const switchHitTarget = await page.evaluate(() => {
      const el = document.querySelector('[role="switch"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const afterStyle = getComputedStyle(el, "::after");
      const hitTop = document.elementFromPoint(r.left + r.width / 2, r.top - 8);
      const hitBottom = document.elementFromPoint(r.left + r.width / 2, r.bottom + 7);
      return {
        afterWidth: parseFloat(afterStyle.width) || null,
        afterHeight: parseFloat(afterStyle.height) || null,
        topEdgeHitsSwitch: hitTop === el || el.contains(hitTop),
        bottomEdgeHitsSwitch: hitBottom === el || el.contains(hitBottom),
      };
    });

    // SettingsIcon rect + clip screenshot (22px at rest + 16px small-size check)
    const settingsIconInfo = await page.evaluate(() => {
      const svgs = [...document.querySelectorAll('[data-icon="settings"]')].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      const svg = svgs[0];
      if (!svg) return null;
      const r = svg.getBoundingClientRect();
      return {
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
        parts: [...svg.querySelectorAll("[data-part]")].map((p) => p.getAttribute("data-part")),
        accents: svg.querySelectorAll('[fill="var(--icon-accent)"]').length,
      };
    });
    const settingsHost = page.locator("a:has([data-icon='settings']):visible").first();
    if (await settingsHost.count()) {
      await settingsHost.screenshot({ path: `${SHOTS_DIR}/${vp.key}-${theme}-settings-icon-host.png`, animations: "disabled" });
    }
    if (vp.key === "d" && phase === "after") {
      await page.evaluate(() => {
        const src = [...document.querySelectorAll('[data-icon="settings"]')].find((el) => el.getBoundingClientRect().width > 0);
        if (!src) return;
        const wrap = document.createElement("div");
        wrap.id = "g1-icon-16-preview";
        wrap.style.cssText = "position:fixed;top:12px;right:12px;z-index:9999;display:inline-flex;align-items:center;gap:8px;padding:8px;background:var(--surface);border:1px solid var(--border);color:var(--primary)";
        const clone = src.cloneNode(true);
        clone.setAttribute("width", "16");
        clone.setAttribute("height", "16");
        clone.style.width = "16px";
        clone.style.height = "16px";
        wrap.appendChild(clone);
        document.body.appendChild(wrap);
      });
      await page.locator("#g1-icon-16-preview").screenshot({ path: `${SHOTS_DIR}/${vp.key}-${theme}-settings-icon-16px.png`, animations: "disabled" });
      await page.evaluate(() => document.getElementById("g1-icon-16-preview")?.remove());
    }
    await freezeAndShot(page, `${vp.key}-${theme}-settings-reading`);

    run.checks.settings = {
      switches,
      switchHitTarget,
      labelClickToggled: firstSwitchBefore !== firstSwitchAfterLabelClick,
      switchFocus,
      settingsIconInfo,
    };

    // 2. Lessons catalog: C2 Locked HSK cards
    await page.goto(`${BASE}/lessons`, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(300);
    const lockedCards = await page.evaluate(() => {
      return [...document.querySelectorAll("[data-locked-level]")].map((el) => ({
        level: el.getAttribute("data-locked-level"),
        tag: el.tagName,
        tabIndex: el.getAttribute("tabindex"),
        role: el.getAttribute("role"),
        disabled: el.hasAttribute("disabled"),
        ariaLabel: el.getAttribute("aria-label"),
        isFocusableInTabOrder: el.tabIndex >= 0,
      }));
    });
    await freezeAndShot(page, `${vp.key}-${theme}-lessons`);
    run.checks.lessons = { lockedCards };

    // 3. Lesson 1 reader: C3 Heading hierarchy + C5 Studied/Flagged/Voice toggles + View switches
    await page.goto(`${BASE}/lessons/1`, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(300);

    const headings = await page.evaluate(() => {
      const h1 = document.querySelector("h1");
      const h2s = [...document.querySelectorAll("h2")].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      const h1Style = h1 ? getComputedStyle(h1) : null;
      return {
        h1Text: h1?.textContent?.trim() || null,
        h1FontSize: h1Style ? parseFloat(h1Style.fontSize) : null,
        h1Rect: h1 ? { w: Math.round(h1.getBoundingClientRect().width), h: Math.round(h1.getBoundingClientRect().height) } : null,
        h2s: h2s.slice(0, 5).map((h2) => ({
          text: h2.textContent?.trim().slice(0, 40),
          fontSize: parseFloat(getComputedStyle(h2).fontSize),
        })),
      };
    });

    // Check Studied & Flagged button stable accessible names before/after toggle (C5)
    const studiedBtn = page.locator('[data-study-action="studied"]').first();
    const flagBtn = page.locator('.section-actions button:has([data-icon="bookmark"])').first();
    const readBtnState = async (loc) => {
      if (!(await loc.count())) return null;
      return await loc.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return {
          text: el.textContent?.trim(),
          ariaLabel: el.getAttribute("aria-label"),
          ariaPressed: el.getAttribute("aria-pressed"),
          disabled: el.hasAttribute("disabled"),
          w: Math.round(r.width * 10) / 10,
          h: Math.round(r.height * 10) / 10,
        };
      });
    };

    const studiedBefore = await readBtnState(studiedBtn);
    if (await studiedBtn.count()) {
      await studiedBtn.click();
      await page.waitForTimeout(250);
    }
    const studiedAfter = await readBtnState(studiedBtn);
    // Toggle back so state stays clean
    if (await studiedBtn.count()) {
      await studiedBtn.click();
      await page.waitForTimeout(200);
    }

    const flagBefore = await readBtnState(flagBtn);
    if ((await flagBtn.count()) && !(await flagBtn.isDisabled())) {
      await flagBtn.click();
      await page.waitForTimeout(250);
    }
    const flagAfter = await readBtnState(flagBtn);
    if ((await flagBtn.count()) && !(await flagBtn.isDisabled())) {
      await flagBtn.click();
      await page.waitForTimeout(200);
    }

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(100);
    await freezeAndShot(page, `${vp.key}-${theme}-lesson-1`);

    // Check Lesson 15 (longest lesson title) for wrapping & no horizontal overflow
    let lesson15Check = null;
    if (phase === "after") {
      await page.goto(`${BASE}/lessons/15`, { waitUntil: "networkidle", timeout: 30000 });
      await page.waitForTimeout(200);
      lesson15Check = await page.evaluate(() => {
        const h1 = document.querySelector("h1");
        const h2 = document.querySelector("h2");
        return {
          h1Text: h1?.textContent?.trim() || null,
          h1FontSize: h1 ? parseFloat(getComputedStyle(h1).fontSize) : null,
          h2FontSize: h2 ? parseFloat(getComputedStyle(h2).fontSize) : null,
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
    }

    run.checks.lesson1 = {
      headings,
      studiedToggle: { before: studiedBefore, after: studiedAfter },
      flagToggle: { before: flagBefore, after: flagAfter },
      lesson15Check,
    };

    // 4. Quiz Bubble: C4 bubble close button + C7 Tabs focus ring
    await page.goto(`${BASE}/quiz`, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(300);
    const bubbleTrigger = page.locator(".bubble-trigger").first();
    let bubbleInfo = null;
    if (await bubbleTrigger.count()) {
      await bubbleTrigger.click();
      await page.waitForTimeout(250);
      const closeBtn = page.locator(".bubble-close").first();
      bubbleInfo = await closeBtn.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return {
          dataSlot: el.getAttribute("data-slot"),
          dataBubbleClose: el.hasAttribute("data-bubble-close"),
          dataVariant: el.getAttribute("data-variant"),
          dataSize: el.getAttribute("data-size"),
          w: Math.round(r.width * 10) / 10,
          h: Math.round(r.height * 10) / 10,
          borderRadius: s.borderTopLeftRadius,
          borderBottom: `${s.borderBottomWidth} ${s.borderBottomColor}`,
          bg: s.backgroundColor,
        };
      });
      await closeBtn.focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      await page.waitForTimeout(100);
      bubbleInfo.focus = await closeBtn.evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          matchesFocusVisible: el.matches(":focus-visible"),
          outline: `${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor}`,
          outlineOffset: s.outlineOffset,
          boxShadow: s.boxShadow,
        };
      });
      await freezeAndShot(page, `${vp.key}-${theme}-quiz-bubble`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(100);
    }
    run.checks.bubble = bubbleInfo;

    // 5. Vocabulary TabsTrigger focus ring (C7) & Writing CharacterPicker (C1 + C7)
    await page.goto(`${BASE}/vocabulary`, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(200);
    let tabsFocus = null;
    const firstTab = page.locator('[role="tab"]').first();
    if (await firstTab.count()) {
      await firstTab.focus();
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(80);
      tabsFocus = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return null;
        const s = getComputedStyle(el);
        return {
          role: el.getAttribute("role"),
          matchesFocusVisible: el.matches(":focus-visible"),
          outline: `${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor}`,
          outlineOffset: s.outlineOffset,
          boxShadow: s.boxShadow,
        };
      });
    }
    await page.goto(`${BASE}/writing?character=你&source=dc2-ec1-l01-v001`, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(300);
    const pickerTrigger = page.locator(".character-picker-trigger").first();
    let pickerInfo = null;
    if (await pickerTrigger.count()) {
      await pickerTrigger.click();
      await page.waitForTimeout(300);
      pickerInfo = await page.evaluate(() => {
        const popover = document.querySelector(".character-picker");
        if (!popover) return null;
        const searchInput = popover.querySelector('input[type="search"]');
        const searchGroup = popover.querySelector('[data-slot="input-group"]');
        const closeBtn = popover.querySelector('button[aria-label*="Close"], button[aria-label*="Tutup"]');
        const controls = [...popover.querySelectorAll("button, input, select, [role='option']")].map((el) => {
          const r = el.getBoundingClientRect();
          return {
            tag: el.tagName,
            role: el.getAttribute("role"),
            ariaLabel: el.getAttribute("aria-label"),
            w: Math.round(r.width * 10) / 10,
            h: Math.round(r.height * 10) / 10,
          };
        });
        const siRect = searchInput?.getBoundingClientRect();
        const sgRect = searchGroup?.getBoundingClientRect();
        return {
          searchInputRect: siRect ? { w: Math.round(siRect.width * 10) / 10, h: Math.round(siRect.height * 10) / 10 } : null,
          searchGroupRect: sgRect ? { w: Math.round(sgRect.width * 10) / 10, h: Math.round(sgRect.height * 10) / 10 } : null,
          closeRect: closeBtn ? { w: Math.round(closeBtn.getBoundingClientRect().width * 10) / 10, h: Math.round(closeBtn.getBoundingClientRect().height * 10) / 10 } : null,
          smallControls: controls.filter((c) => c.w > 0 && c.h > 0 && (c.w < 44 || c.h < 44)),
          allControlsCount: controls.length,
        };
      });
      const selectedOption = page.locator('.character-picker [role="option"][aria-selected="true"]').first();
      if (await selectedOption.count()) {
        await page.locator('.character-picker input[type="search"]').focus();
        await page.keyboard.press("ArrowDown");
        await page.waitForTimeout(80);
        pickerInfo.selectedOptionFocus = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el) return null;
          const s = getComputedStyle(el);
          return {
            role: el.getAttribute("role"),
            ariaSelected: el.getAttribute("aria-selected"),
            matchesFocusVisible: el.matches(":focus-visible"),
            outline: `${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor}`,
            outlineOffset: s.outlineOffset,
            boxShadow: s.boxShadow,
          };
        });
      }
      await freezeAndShot(page, `${vp.key}-${theme}-writing-picker`);
    }
    run.checks.tabsFocus = tabsFocus;
    run.checks.characterPicker = pickerInfo;

    results.runs.push(run);
    await ctx.close();
  }
}

await browser.close();
fs.writeFileSync(`${OUT_DIR}/${phase}-measurements.json`, JSON.stringify(results, null, 2));
console.log(`Saved ${phase} measurements to ${OUT_DIR}/${phase}-measurements.json and shots to ${SHOTS_DIR}`);
