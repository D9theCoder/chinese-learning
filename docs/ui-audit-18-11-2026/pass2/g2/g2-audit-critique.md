# EZ Chinese — Pass 2 Comprehensive UI Audit & Design Critique (`g2`)

**Target**: `/home/kevin/coding/chinese-learning` (Next.js 16.4.6 production server on `http://127.0.0.1:3122`, Tailwind v4)  
**Benchmark Specs**: `DESIGN.md` (Warm Copybook & Celestial Express World v2), `PRODUCT.md`  
**Method**: Read-only audit & critique Pass 2 completing all untested Pass 1 checks — automated `impeccable detect --json` across live light/dark URLs and CDP sessions, Playwright DOM/a11y/contrast/touch/zoom/reduced-motion/keyboard/seeded-IDB sweeps, and direct visual inspection of 45+ desktop & mobile screenshots.

---

## Executive Summary

- **Audit Score**: **12 / 20** — *Acceptable (significant work needed)*
- **Critique Score**: **27 / 40** — *Acceptable (doorstep of Good; strong product craft undermined by dark-mode contrast drift, mobile viewport collisions, and 200% zoom header/nav failure)*
- **Counts by Severity** (deduplicated across Audit & Critique): **0 × P0**, **9 × P1**, **11 × P2**, **4 × P3**

---

# Part A — Code & Rendered Implementation Audit (`/20`)

## Audit Health Score

| # | Dimension | Score | Key Finding |
|---|-----------|-------|-------------|
| 1 | **Accessibility** | **2 / 4** | Dark `/quiz` `.art-glyph-pick` `1.5:1`; `/express/hsk-1/r01/boss` CTA `3.0:1`; 5 focusable non-controls on `/lessons`; 200% zoom mobile header & nav collision; missing `<h1>` on Express `PaperPlayer` (`/l1`) |
| 2 | **Performance** | **3 / 4** | Crisp Next.js 16 SSR & CSS-first animations; heavy inline SVG scene composition (`PlanetLanternHaven` 48 primitives, 7 animated quiz cards) |
| 3 | **Theming** | **2 / 4** | Light tokens adhere tightly to `DESIGN.md`; dark mode breaks 3px copybook edges (`1.04–1.36:1`), selected segmented thumbs (`1.09:1`), quiz chapter chips, and `.art-glyph-pick` ink |
| 4 | **Responsive Design** | **2 / 4** | Mobile `<44px` chips/tabs/switches/filter icons; clipped mobile tab strip & quiz carousel with no overflow affordance; mobile `Writing` tabs & `Quiz` `Next` push behind fixed bottom nav; 200% zoom nav wraps |
| 5 | **Implementation Integrity** | **3 / 4** | Authentic copybook + celestial identity verified across live renders; 3 real `exit=2` detector warnings (`/lessons/1`, dark `/quiz`, `/boss`), orphaned `straggler` copy, and sun-shaped Settings icon |
| **Total** | | **12 / 20** | **Acceptable** (address dark-mode tokens, contrast warnings, mobile touch/zoom, and `LessonReader` heading hierarchy) |

---

## Implementation Integrity Verdict

**Verdict: PASS with targeted remediation.**  
Across live desktop and mobile renders, EZ Chinese delivers a cohesive, product-authored design system (`DESIGN.md`): warm `#faf9f5` rice-paper cards with subtle grid-paper rulings, Tianzige stroke cells, red seal stamps (`完`), a deep `#1f2a44` night hero panel, and a bespoke celestial Express World (`StarChart`, `Trail`, `PaperPlayer`, `BossStage`). This is *not* generic SaaS AI slop. However, the dark theme systematically flattens tactile copybook edges and active selection states, three routes still exit code `2` under `impeccable detect --json`, and mobile/200%-zoom layouts exhibit genuine viewport clipping.

---

## Live Detector Findings (`impeccable detect --json`)

Scanned live `127.0.0.1:3122` across CLI light (`1280x800` & `390x844`) and headless CDP dark (`1280x800` & `390x844` via `localStorage.theme-preference = "dark"` + `colorScheme: "dark"`), capturing `stdout` on exit code `2` (total **64 live URL scans**: 49 in `detect-live.json` + 15 Express World routes in `run-supplement.mjs` + direct Boss stdout verification).

### True Warnings (`exit=2`)
1. **`flat-type-hierarchy` (`warning`, category: `slop`) — `/lessons/1`** (all 4 combinations: light/dark × desktop/mobile):
   - Measured: `Role sizes: body 16px, h1 18px, h4 18px, h2 22px (largest adjacent step 1.13:1 on desktop, 1.22:1 on mobile; target >= 1.25:1)`.
   - Cause: `LessonReader` renders the chapter `<h1>` (`你好`) inside a compact header bar at `18px`, smaller than Part `<h2>` headings (`22px`).
2. **`low-contrast` (`warning`, category: `quality`) — `/quiz` (dark mode only, `1280x800` & `390x844`)**:
   - Measured: `sel=g.art-drop > text.art-glyph.art-glyph-pick` (`"很"`) — `pixel contrast 1.5:1 median 1.5:1 (need 4.5:1)`.
   - Cause: [quiz.css:249](file:///home/kevin/coding/chinese-learning/components/quiz/quiz.css#L249) sets `.art-glyph { fill: var(--foreground); }`, which switches to near-white `#f5f4f0` in dark mode while sitting atop the bright gold pill (`var(--quiz-gold)`).
3. **`low-contrast` (`warning`, category: `quality`) — `/express/hsk-1/r01/boss` (`Start the fight` CTA, light & dark)**:
   - Measured: `text #f4f4f0 on #e2665e = 3.0:1 (need 4.5:1)` on `button.shrink-0.rounded-md` at `14.4px` semi-bold (`600`).

### True Advisories (`exit=0`)
- **`straggler` (`advisory`, category: `quality`, 50+ hits across scans)**: Single orphan words trailing short paragraphs without `text-wrap: pretty`, observed on:
  - `/` (`"learn."` at 15% measure on 390px)
  - `/express` Ge-chan bubble (`"Mostly."` at 13% measure)
  - `/settings` `#data` hints (`"window."` 24%, `"backups."` 19%)
  - `/vocabulary?q=你` (`"it."` 4%, `"'吗'"` 11%, multiple glosses on 390px)
  - `/express/words` & `/express/grammar` (10–20 orphan lines on 390px)
  - `/express/hsk-1/r01/boss` taunt (`"before."` 17% on 390px)

### Verified False Positives (Intentional Domain Craft)
- **`repeating-stripes-gradient` & `codex-grid-background`** (`advisory`, 27 scans across standard paper routes): Deliberate lined-notebook and Tianzige copybook surface motifs mandated by `DESIGN.md`.
- **`shape-assembled-illustration`** (`advisory`, `/express` 48 SVG primitives ~320×320px; `/express/hsk-1/r01/boss` 12 primitives ~240×240px): Purpose-built celestial illustrations (`PlanetLanternHaven`, `The Gate Lantern`), not generic clip-art placeholders.

---

## Automated Accessibility, Touch, Zoom & Motion Sweep Summary

Across **18 standard/alias routes × 4 viewport/theme pairs (72 scans)** + **5 real Express World routes × 4 pairs (20 scans)** + **24 200%-zoom scans** + **14 interactive state captures** + **5 seeded IndexedDB states**:

### 1. Axe-style DOM A11y Checks
- **Landmarks & Skip Link**: Every audited page has exactly `1 <main>`, labeled `<nav aria-label="Main navigation">` / `"Mobile navigation"`, and a working skip link (`3px solid rgb(50, 111, 228)`, `4px` offset).
- **Accessible Names & Alt Text**: **0 missing names** on interactive controls and **0 unlabeled images** across all 92 scans.
- **Heading Structure**: `h1Count = 1` and 0 heading-level skips on 17/18 standard routes and 4/5 Express World routes. **Failure**: `/express/hsk-1/r01/l1` (`PaperPlayer`) renders **`h1Count = 0`** across all 4 viewports/themes.
- **Focusable Non-Controls**: **5 violations on `/lessons`** ([LessonCatalog.tsx:199-203](file:///home/kevin/coding/chinese-learning/components/lessons/LessonCatalog.tsx#L199-L203)): locked HSK 2–6 `<li tabIndex={0} data-locked-level>` cards sit in the keyboard tab order with no interactive `role` or click behavior.
- **Keyboard Navigation & Focus Rings**:
  - Tab order on `/`, `/lessons` flows cleanly: `Skip to content -> EZ Chinese brand -> Search -> Dark theme -> Main nav items`.
  - Global `/` shortcut focuses the Search input cleanly.
  - **Focus-ring inconsistency**: Standard links/buttons use `3px solid rgb(50, 111, 228)` (`--focus`) at `4px` offset, while ThemeToggle (`2px solid rgb(255, 210, 122)`, `2px` offset) and global Search (`outline: none` replaced only by border/container ring) diverge.

### 2. Measured Contrast & Dark Token Math (`tokens.py` + Live DOM)
- **Dark 3px copybook edge collapse**:
  - `--control-edge` (`#0a0908`) vs `--surface` (`#1d1c19`) = **`1.17:1`** (and vs `--background` `#141413` = **`1.06:1`**)
  - `--area-lessons-edge` (`#0e2419`) vs `--surface` (`#1d1c19`) = **`1.04:1`**
  - `--accent-edge` = **`1.36:1`**, `--danger-edge` = **`1.23:1`**, `--success-edge` = **`1.29:1`**
- **Dark border & selection boundary collapse**:
  - `--border` (`#35322c`) vs `--surface` (`#1d1c19`) = **`1.33:1`** (fails WCAG 1.4.11 `3.0:1` UI boundary)
  - Selected segmented control thumb on `/settings` & `/vocabulary` (`#1d1c19` on `--muted` `#26241f`) = **`1.09:1`** (visually verified in `/home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g2/shots/d-dark-settings.png` and `d-dark-vocabulary_q_E4_BD_A0.png`: selected tabs/pills have no filled elevation contrast against track).
  - Selected chapter chips `1`–`15` in dark `/quiz` `NightPanel` turn `#1d1c19` inside `#1e2538`, appearing sunken/disabled vs crisp white in light mode (`d-dark-quiz.png` vs `d-light-quiz.png`).
- **Live Pixel Contrast Warnings**: `/quiz` dark SVG `.art-glyph-pick` = **`1.5:1`**; `/express/hsk-1/r01/boss` `"Start the fight"` = **`3.0:1`**.

### 3. Touch Targets (`44×44px` Guideline & `24×24px` WCAG 2.5.8)
Measured accounting for `::before`/`::after` pseudo-element hit extensions:
- **`390×844` Mobile**:
  - `/quiz`: **17 buttons** at `44×40px` (`All`, chapters `1`–`15`) — 4px short vertically.
  - `/vocabulary?q=你`: **4 tab buttons** (`All 50`, `Vocabulary 2`, `Grammar 10`, `Sentences 38`) at `83–146×40px` — 4px short vertically.
  - `/express/words` & `/express/grammar`: **Filters button** at **`36×36px`** — 8px short on both axes.
  - `/settings?section=study` & `?section=reading`: **`[role="switch"]` buttons** are **`42×24px`** (`SettingRow` uses `<span>`, not `<label htmlFor>`, so tapping the label text does not toggle; the switch sits right at the `24px` WCAG 2.5.8 floor).
- **`1280×800` Desktop**: Same targets plus global Search `<input>` (`460×37px`) and Settings restore `<input type="file">` (`26×44px`, text clipped `scrollW=209 / clientW=24`).

### 4. `200%` Text Zoom (`html { font-size: 32px }`)
Tested at `390×844` and `1280×800` across 12 routes (24 captures):
- **`390×844` Header Collision (P1)**: At 200% text size, the `"EZ Chinese"` wordmark expands horizontally straight through/behind the mobile Search button and Sky `ThemeToggle` pill (`zoom200-m-home.png`, `zoom200-m-quiz.png`, `zoom200-m-settings.png`, `zoom200-m-vocabulary_q_E4_BD_A0.png`).
- **`390×844` Bottom Navigation Wrap (P1)**: `grid-cols-5` bottom bar wraps onto 2 rows (`~110px` tall) on all non-world routes; on `/`, the floating Ge-chan `FUN FACT` popover covers `Home` and `Learn` tabs (`zoom200-m-home.png`).
- **`1280×800` Mid-word Sidebar & Carousel Breaks (P2)**: Fixed `216px` sidebar splits `"Lesson / s"`, `"Expres / s Learn"`, `"Vocabu / lary"`; `/quiz` cards split `"Multipl / e choice"`, `"Senten / ce scrambl"`; Home hero Ge-chan popover fills ~85% of the `NightPanel` card (`zoom200-d-home.png`).

### 5. `prefers-reduced-motion: reduce`, Touch Interaction & Viewport Overlap
- **Reduced Motion**: Express landing (`0` running animations), PaperPlayer, and Writing transitions honor reduced-motion rules (`0.001s` clamps remain on SVG transitions on `/lessons/1`, `/writing`, `/quiz`, benign visually).
- **Touch Interaction**: `StrokePractice.tsx:29` and `HandwritingItem.tsx:259` set `[touch-action:none]` on the outer writing pad wrapper (PASS, though the inner HanziWriter `<svg>` inherits `auto`); however, horizontal scroll strips on `390×844` (`/vocabulary` `525/302px` tabs and `/quiz` `1051/354px` carousel) show no edge fade or scroll-hint affordance.
- **Interactive Viewport Collisions**:
  - `/writing` active practice (`390×844`): `"Animate | Outline | Review"` segmented bar sits half-occluded behind the fixed mobile bottom tab bar (`state-m-light-writing-practice.png`).
  - `/quiz` ResultBand (`390×844`): Long scenario miss explanations push the `"Next question ->"` primary CTA completely below the fixed bottom tab bar (`state-m-light-quiz-result.png`).
  - `/express/chart` (`390×844`): `"Moon Archive"` clips at `x = 0` left edge (`state-m-light-star-chart.png`, `m-dark-express_chart.png`).
  - `/express` (`390×844`): Constellation top-left node tucks under the floating `"Lantern Haven v"` pill (`m-dark-express.png`).
  - `/` (`1280×800`): Ge-chan `FUN FACT Study tip` popover overlaps bottom `NightPanel` `"Nǐ hǎo / Hello / Lesson 1"` hero text (`d-dark-home.png`).
  - `/vocabulary?q=你` (`390×667`): Word detail sheet opens fullscreen with `border-radius: 0px` (`clientH=567`, `scrollH=611`, scrolls cleanly).
  - `/quiz` desktop play (`1280×800`): Fits cleanly at `800px` (`scrollHeight=800`, `overflowY=0`) — **retracting** any desktop scroll-trap claim; **confirmed fixed on desktop**, issue remains on **mobile ResultBand**.
  - `AppShell.tsx` client nav (`/express` -> `/quiz` without resize): Passed cleanly (`headerRect: 0–68px`, `mainTop: 68px`, zero overlap).

---

## Detailed Audit Findings by Severity

1. **[P1] Dark-mode Contrast Breakdown on Quiz SVG & Tactile Tokens**  
   - **Location**: `components/quiz/quiz.css:249`, `app/tokens.css`, `app/base.css:553`  
   - **Category**: Theming / Accessibility (`WCAG 1.4.3`, `1.4.11`)  
   - **Impact**: `"很"` in dark `/quiz` Fill-in-the-blanks art drops to `1.5:1`; 3px copybook bottom edges (`1.04–1.36:1`), card borders (`1.33:1`), and active segmented pills (`1.09:1`) vanish in dark mode; active chapter chips in Quiz look sunken/disabled.  
   - **Fix**: Give `.art-glyph-pick` dark ink (`#141827`) inside gold fills in both themes; raise dark `--border` to `>=3:1` against `--surface`, give active dark segmented thumbs elevated `#2e2c27` or primary paper fill, and use luminous edges/borders on dark copybook buttons.  
   - **Suggested command**: `$impeccable colorize`

2. **[P1] Boss Primary CTA `"Start the fight"` Fails WCAG AA Contrast (`3.0:1`)**  
   - **Location**: `components/express/world/boss/BossStage.tsx` / `express.css`  
   - **Category**: Accessibility (`WCAG 1.4.3`)  
   - **Impact**: `#f4f4f0` text on `#e2665e` coral button at `14.4px` semi-bold achieves only `3.0:1` (needs `4.5:1`).  
   - **Fix**: Darken the boss CTA background (`#c23c35` yields `>=5.1:1` with `#f4f4f0`) or switch button ink to `#141827` on a brighter coral (`>=6.4:1`).  
   - **Suggested command**: `$impeccable colorize`

3. **[P1] 200% Text Zoom Breaks Mobile Header & Bottom Tab Bar**  
   - **Location**: `components/layout/AppShell.tsx`, header & mobile nav CSS  
   - **Category**: Responsive / Accessibility (`WCAG 1.4.4`, `1.4.10`)  
   - **Impact**: At `font-size: 32px` on `390×844`, `"EZ Chinese"` collides behind the Search icon & ThemeToggle, and the bottom nav wraps to 2 rows (`~110px`), colliding with floating popovers and main content.  
   - **Fix**: Allow `brand` text to truncate or hide wordmark when space tightens; use `min-height`/scroll or compact icon+short-label reflow on `.mobile-nav` at `200%` text scaling; widen desktop sidebar (`clamp(200px, 18vw, 260px)`).  
   - **Suggested command**: `$impeccable adapt`

4. **[P1] Mobile Fixed Bottom Tab Bar Occludes Active `Writing` Tabs & `Quiz` `Next` CTA**  
   - **Location**: `components/writing/`, `components/quiz/QuizParts.tsx`, `AppShell` mobile padding  
   - **Category**: Responsive  
   - **Impact**: On `390×844`, `"Animate | Outline | Review"` sits half behind the bottom nav during active writing, and long `"Not quite"` explanations push `"Next question"` below the bottom bar without an obvious cue.  
   - **Fix**: Compact vertical spacing above the Writing canvas on `<640px` (`padding-bottom` + smaller goal banner) and pin or condense the Quiz Result `"Next question"` bar above `--tabbar-h`.  
   - **Suggested command**: `$impeccable layout`

5. **[P1] Locked HSK 2–6 Cards Are Focusable Non-Controls on `/lessons`**  
   - **Location**: `components/lessons/LessonCatalog.tsx:199-203`  
   - **Category**: Accessibility (`WCAG 4.1.2`, `2.4.3`)  
   - **Impact**: Screen-reader & keyboard users land on 5 `<li>` items (`tabIndex={0}`) with no role or action.  
   - **Fix**: Remove `tabIndex={0}` from non-interactive `<li>` cards (keep visible `"Coming later"` text accessible to screen readers in normal reading order).  
   - **Suggested command**: `$impeccable harden`

6. **[P1] Flat Heading Hierarchy on `/lessons/1` (`18px` H1 < `22px` H2)**  
   - **Location**: `components/lessons/LessonReader.tsx`, `StudyBar.tsx`  
   - **Category**: Implementation Integrity / Accessibility  
   - **Impact**: `impeccable detect` exits `2` (`flat-type-hierarchy`, `1.13:1` step); chapter title feels subordinate to Part subheadings.  
   - **Fix**: Promote the lesson title `<h1>` to `>=24px` (`--type-page` or `--type-title`) or adjust heading scale so `H1 > H2 > body` with `>=1.25×` step.  
   - **Suggested command**: `$impeccable typeset`

7. **[P1] Sub-44px Touch Targets on Mobile Interactive Controls**  
   - **Location**: `components/quiz/`, `components/vocabulary/`, `components/express/PaperFind.tsx`, `app/styles/ui.css:206-216`, `components/ui/setting-row.tsx`  
   - **Category**: Responsive (`WCAG 2.5.5` / `2.5.8`)  
   - **Impact**: Quiz chapter chips (`40px` h), Vocabulary tabs (`40px` h), Express Filters (`36×36px`), and Settings switches (`42×24px` without `<label htmlFor>` row activation) cause mis-taps on phones.  
   - **Fix**: Expand chip/tab/filter min-height/width to `44px` (or `::before` 44px hit extension) and make the full `SettingRow` or `44×44px` switch hit box clickable via `htmlFor`.  
   - **Suggested command**: `$impeccable polish`

8. **[P2] Express World Mobile Trail, Star Chart & Home StudyTip Overlaps**  
   - **Location**: `components/express/world/chart/StarChart.tsx`, `Trail.tsx`, `Landing.tsx`, Home `StudyTip` popover  
   - **Category**: Responsive / Visual Layout  
   - **Impact**: `"Moon Archive"` clips at `x=0` on `390px` StarChart; Express trail node 15 tucks under `"Lantern Haven v"` pill; Ge-chan `FUN FACT` covers Home hero text on `1280×800` dark.  
   - **Fix**: Add horizontal viewport padding to mobile StarChart labels; offset Express trail top margin below header pill height; dock or inline Home `Study tip` below hero copy rather than floating over `NightPanel`.  
   - **Suggested command**: `$impeccable layout`

9. **[P2] Missing `<h1>` on Express `PaperPlayer` (`/express/hsk-1/r01/l1`)**  
   - **Location**: `components/express/world/player/PaperPlayer.tsx`  
   - **Category**: Accessibility (`WCAG 1.3.1`)  
   - **Impact**: `h1Count = 0` on learning step screens.  
   - **Fix**: Promote the level header title (`Say hello`) or step prompt to `<h1>` (visually scoped if needed).  
   - **Suggested command**: `$impeccable harden`

10. **[P2] Clipped Horizontal Strips & Settings File Input**  
    - **Location**: `/vocabulary` tabs (`scrollW=525/302`), `/quiz` carousel (`scrollW=1051/354`), `/settings` file restore (`24px` visible `<input>`)  
    - **Category**: Responsive  
    - **Impact**: Mobile users get no visual hint that more tabs/quiz modes exist off-screen; restore filename is clipped at `24px`.  
    - **Fix**: Add edge fade gradient / scroll indicator on mobile horizontal strips; style custom file picker trigger paired with full filename display.  
    - **Suggested command**: `$impeccable polish`

---

## Positive Findings & Systemic Strengths
- **100% accessible names & landmarks** across all 92 DOM route scans (`mains=1`, labeled navs, skip link, 0 missing button/link names, 0 unlabeled images).
- **Keyboard ergonomics**: `/` global search shortcut, visible `#326fe4` focus outline on standard controls, and live `1–4 / Space / Enter` quiz shortcuts with desktop footer guide.
- **`NightPanel` quiz runner fits `1280×800` cleanly (`overflowY=0`)**, proving dense play states can avoid desktop scroll when bounded properly.
- **Handwriting `touch-action: none` verified** on both `StrokePractice.tsx` and Express `HandwritingItem.tsx`.
- **Express World Paper & Boss views** (`PaperPlayer`, `Shadow duel 1`, `The Gate Lantern` challenge) maintain `0px` horizontal overflow and generous `>=44px` controls.

---

# Part B — Design Critique (`/40`)

## Design Health Score (Nielsen's 10 Heuristics)

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | **3 / 4** | Dark segmented selection thumbs (`1.09:1`) & quiz chips appear unselected; Lesson 1 minimap skips index `11` (`1–10, 12–14` for `0/13`); direct `/boss` URL ignores `"Not ready yet"` lock |
| 2 | Match System / Real World | **3 / 4** | Copybook, Tianzige, red `完` seals, and gentle practice copy shine; **Settings icon is literally a sun** next to Day/Night toggle; dual-track `"Lessons"` vs `"Express Learn"` vs mobile `"Learn"`/`"Practice"` unclear |
| 3 | User Control and Freedom | **3 / 4** | Strong back/close exits, Review `"Take these back"` undo, chapter clear button; mobile Vocab sheet flattens to `0px` radius covering bottom nav; Quiz long misses push `"Next"` off-fold |
| 4 | Consistency and Standards | **2 / 4** | Desktop 8-item sidebar vs Mobile 5-tab groupings; Express `/words` & `/grammar` exit night world into paper shell; `/grammar` `"Reveal check"` is invisible ghost text beside underlined links; Writing `"Practice writing"` & active `"Outline"` share identical primary button fills |
| 5 | Error Prevention | **3 / 4** | Reset data guardrails, Review auto-fill toggle + undo, forgiving stroke/duel rules work well; direct `/express/.../boss` URL allows entering unready boss fight; file restore input clips filename at `24px` |
| 6 | Recognition Rather Than Recall | **2 / 4** | Sun icon for Settings, icon-only Express Filters (`36×36`), hidden off-screen mobile Vocabulary tabs & Quiz cards without scroll cues, dark-mode invisible active pills |
| 7 | Flexibility and Efficiency | **3 / 4** | `/` search shortcut, `1–4 / Space / Enter` quiz keys, `"Pick up where you left off"` hubs, bulk `"Add a chapter"` in Deck; no section-jump shortcuts in Lessons or Writing character filtering |
| 8 | Aesthetic and Minimalist Design | **3 / 4** | Calm copybook restraint & crafted Express starfield; marred by overlapping Ge-chan `FUN FACT` popover over Home hero, persistent `"Device pronunciation · Unavailable"` banner across 3 routes, and mobile trail node under top pill |
| 9 | Error Recovery | **3 / 4** | Empathetic `/offline`, `/nope-404`, unavailable content screens, and rich pedagogical Quiz `"Not quite"` explanations; repeated unavailable-voice banner lacks inline local-device workaround; mobile `"Next question"` hides under tab bar on multi-line feedback |
| 10 | Help and Documentation | **2 / 4** | Contextual Quiz mode `i` info & Ge-chan notes help, yet Ge-chan floats over hero content, and newcomers get no concise map of when to use Textbook vs Express vs Review |
| **Total** | | **27 / 40** | **Acceptable** (`67.5%` — strong core identity and craft; consistency, recognition, and dark/mobile execution hold it below Good) |

---

## Design Specificity & AI-Slop Check (`DESIGN.md` Benchmark)

- **LLM Design-Specificity Verdict**: **Unmistakably Product-Authored (PASS).**  
  Could an unrelated flashcards or SaaS app wear this skin unchanged? No. Tianzige four-quadrant Hanzi character cells, `完` vermilion completion seals, sky-window `ThemeToggle` showing day clouds vs starry night, HSK1 `"The Hello Gate"` constellation trail, and lantern-life fuses ground every screen in Chinese handwriting and textbook study (`DESIGN.md`).
- **Where Craft Slips Against `DESIGN.md`**:
  1. **Dark Mode Copybook Betrayal**: `DESIGN.md` specifies warm copybook tactility (`3px` bottom pressable edges, crisp paper selection contrast). In dark mode, black-on-charcoal edges (`1.04–1.36:1`) and dark-on-dark active pills (`1.09:1`) make interactive controls look dead/recessed instead of ink-on-slate paper.
  2. **Iconography Drift**: Using a 6-ray sun SVG for Settings (`SettingsIcon.tsx:6-10`) right next to a Day/Night Sun-Cloud ThemeToggle breaks instant semantic mapping.
  3. **Action Hierarchy Drift**: In `/writing` (light & dark), primary CTA (`"Practice writing"`) and active view mode tab (`"Outline"`) wear identical solid primary fills. In `/express/grammar` and `/review` empty state, `variant="ghost"`/`variant="link"` buttons render as bare text (`"Reveal check"`, `"Explore vocabulary"`) next to bordered buttons.
- **Deterministic Slop Triage**: Confirmed the detector's `repeating-stripes-gradient`, `codex-grid-background`, and `shape-assembled-illustration` flags are **intentional copybook & celestial artwork false positives**, while `flat-type-hierarchy` (`/lessons/1`), `low-contrast` (dark `/quiz` SVG & `/boss` CTA), and `straggler` orphans are **genuine polish regressions**.

---

## Cognitive Load Assessment (`critique-rubric.md`)

| Checklist Item | Pass / Fail | Evidence |
|----------------|-------------|----------|
| **1. Single focus** | **Fail** | `/` mixes hero preview + Ge-chan `Study tip` floating over it + `"Device pronunciation · Unavailable"` notice + lesson stack. Mobile `/writing` stacks Goal NightPanel + picker + practice CTA + canvas + tab bar. |
| **2. Chunking (≤4 items/group)** | **Fail** | `/quiz` exposes 16 chapter chips (`All` + `1–15`) + 3×3×2 settings in one right-hand panel; `/settings` stacks 6+ toggles per card on desktop. |
| **3. Grouping** | **Pass** | Clean hairline-separated `SettingGroup` cards, grouped sidebar primary/utility split, clear `Word / Grammar / Sentence` tabs. |
| **4. Visual hierarchy** | **Fail** | `/lessons/1` `<h1>` (`18px`) is smaller than `<h2>` (`22px`); `/writing` primary CTA matches active `"Outline"` tab weight; dark segmented thumbs merge into track. |
| **5. One thing at a time** | **Pass** | `PaperPlayer`, `QuizStage`, `BossStage`, and `Shadow duel` execute single-focus progressive steps cleanly. |
| **6. Minimal choices (≤4 visible)** | **Fail** | `/quiz` presents 7 mode tiles + 16 chapter chips + 8 difficulty/length/lantern options (`>30` simultaneous choices on desktop); `LessonReader` minimap shows 13 boxes (`1–14`) at once. |
| **7. Working memory** | **Pass** | Pinyin, gloss, `L1 · 你好` StudyBar progress, and Boss goal reminders stay in-context without cross-screen memorization. |
| **8. Progressive disclosure** | **Pass** | Mobile Settings splits into 5 index rows; Vocabulary opens details in a sheet; Express levels hide Boss fight behind Shadow duel narrative (URL lock aside). |

- **Score**: **4 failures** -> **High extraneous load hotspots** concentrated in `/quiz` setup density, `/` floating notice overlap, and dark-mode button/tab hierarchy (while active learning flows — `PaperPlayer`, `BossStage`, `QuizStage` — keep extraneous load admirably low).
- **Working Memory Rule (`>4` decision points)**:
  - **Quiz Setup** (`1280×800`): 7 mode tiles + 16 chapter chips + 3 segmented controls (`>25` visible choices).
  - **Main Navigation**: Desktop exposes **8** top-level links + Search + ThemeToggle + StudyBar links (`11` persistent chrome targets vs `<=5` mobile bottom nav).

---

## Emotional Journey

- **Peaks**: Entering Express World (`/express` landing, `/express/hsk-1/r01` trail, `Shadow duel 1`, and `/express/hsk-1/r01/boss`) delivers genuine warmth and delight — Ge-chan's reassuring voice (`"This is only practice. Nothing is lost if you miss"`), lantern fuses, and red `完` stamps make early Mandarin feel inviting rather than intimidating. Seeded `/review` (`"13 cards are ready. A round of 13 takes about 2 minutes"` + `"Take these back"` undo) also creates high trust.
- **Valleys**:
  1. Switching to **dark mode** dims tactile depth and makes active choices (`Quiz` chips, `Settings` segments) look broken or unclickable.
  2. Seeing **`Device pronunciation · Unavailable / Voice setup`** pinned above `/` Explore lessons, `/lessons`, and `/review` creates low-grade anxiety before a new learner even hears a word.
  3. Express `/words` & `/grammar` eject the learner from the cohesive night world back into plain chrome with bare `"Reveal check"` text.

---

## Priority Issues (Critique Top 5)

1. **[P1] Unify & Repair Dark-Mode Control Contrast, Edges, and Quiz Art**  
   - **Why it matters**: Learners studying at night lose visual feedback on active settings, selected quiz chapters, pressable copybook buttons, and literally cannot read `"很"` (`1.5:1`) in the Fill-in-the-blanks preview.  
   - **Fix**: Recalibrate dark `--border` (`>=3:1`), `--control-edge`, active segmented thumb fills, `.quiz-chapter` selected chips, and `.art-glyph-pick` ink.  
   - **Suggested command**: `$impeccable colorize`

2. **[P1] Resolve Mobile Tab-Bar Occlusions, 200% Zoom Header Collisions & Sub-44px Targets**  
   - **Why it matters**: One-handed phone learners & low-vision zoom users hit occluded CTAs (`Writing` mode strip, long `Quiz` `"Next question"`), overlapping top bar branding/toggles, and `24–40px` missable targets.  
   - **Fix**: Add bottom clearance above `--tabbar-h` for `Writing` and sticky `Quiz` `ResultBand` footer; make mobile header & nav reflow cleanly at `200%` text size; enforce `>=44px` hit boxes + full-row `<label>` switch activation.  
   - **Suggested command**: `$impeccable adapt`

3. **[P1] Replace Sun Settings Icon & Clarify Navigation Mental Model**  
   - **Why it matters**: First-timers mistake the sun icon next to the Day/Night toggle for a brightness control; learners struggle to map 8 desktop routes (`Lessons` + `Express Learn` vs mobile `Learn` + `Practice`) and lose Express night-world immersion when clicking `Word list`/`Grammar`.  
   - **Fix**: Swap `SettingsIcon.tsx` to a classic gear/sliders glyph; give `Learn` vs `Practice` concise 1-line role clarity; align Express `/words` & `/grammar` button styling (`Reveal check` secondary pill instead of invisible `ghost` text).  
   - **Suggested command**: `$impeccable clarify`

4. **[P1] Fix Contrast on Boss `"Start the fight"` CTA (`3.0:1`) & `LessonReader` H1 Scale (`18px` < `22px`)**  
   - **Why it matters**: Boss battle is the emotional climax of Express Haven, yet its primary CTA fails WCAG AA text contrast and `/lessons/1` chapter titles read smaller than section headers.  
   - **Fix**: Deepen Boss CTA coral `#c23c35` (or use dark ink `#141827`) for `>=4.5:1`; scale chapter `<h1>` to `>=24px`.  
   - **Suggested command**: `$impeccable polish`

5. **[P2] De-overlap Home `StudyTip`, Express Mobile Trail & StarChart Edges, and Reduce Top-of-Page Noise**  
   - **Why it matters**: Overlapping Ge-chan notes cover hero `"Nǐ hǎo"` study info on desktop; StarChart clips `"Moon Archive"` on 390px; repeating `"Device pronunciation · Unavailable"` notice pushes primary content down across 3 core pages.  
   - **Fix**: Dock Home `StudyTip` cleanly inside card flow instead of floating over `NightPanel`; add margin/inset on mobile StarChart & Express trail top nodes; show voice banner once (or compact badge) rather than full-width banner above every list.  
   - **Suggested command**: `$impeccable layout`

---

## Persona Red Flags (`critique-rubric.md` + `PRODUCT.md`)

- **Jordan (Confused First-Timer)**:
  - Clicks the sun icon beside the sky toggle expecting light brightness controls (`SettingsIcon.tsx`).
  - Sees persistent `"Device pronunciation · Unavailable · Voice setup"` on Home, Lessons, and Review, wondering if the app is broken.
  - Lands on `Lesson 1` minimap noticing sections jump `10 -> 12` (`0/13 studied`) and sees `"Lessons"` vs `"Express Learn"` with no 1-sentence guidance on where to start first.
- **Alex (Impatient Power User)**:
  - Hits `/` and `1–4 / Space / Enter` nicely on Desktop Quiz, **but** cannot bulk-bookmark/batch-add filtered vocabulary rows, has no keyboard shortcuts inside `LessonReader` (next/prev section) or `Writing` (next character), and faces 30+ simultaneous setup choices on `/quiz`.
- **Sam (Accessibility-Dependent User)**:
  - Lands on 5 unactionable `<li tabindex="0">` locked HSK cards on `/lessons`; hits `0` `<h1>` headings on Express `PaperPlayer` (`/l1`); hits broken header/bottom-nav overlap at `200%` text zoom on 390px; cannot read `"很"` (`1.5:1`) in dark Quiz art or `"Start the fight"` (`3.0:1`) at AA contrast.
- **Casey (Distracted Mobile User)**:
  - On `390×844`, taps `40px` Quiz chips & Vocabulary tabs, `36×36px` Express Filters, and `42×24px` Settings switches; sees `Writing` mode tabs clipped behind the bottom bar and Quiz `"Next question"` pushed below the fold on multi-line misses; gets no visual cue that Vocabulary tabs or Quiz modes scroll horizontally.
- **PRODUCT.md Persona — Mei (Solo Adult Self-Learner Returning After Work in Dark Mode)**:
  - Switches to dark mode at night for comfort; copybook 3px edges flatten out, active `Settings` segmented controls and `Quiz` selected chapters look muted/unselected, and the floating Ge-chan `Study tip` covers `"你好 / Lesson 1"` on her Home card.

---

## Minor Observations & Provocative Questions

### Minor Observations
- `/lessons/1` Sections minimap lists `1–10, 12–14` (`13` sections total, skipping `11`), which can confuse learners checking completion counts.
- `/writing` displays `"Practice writing"` and the active `"Outline"` tab with identical navy/white primary pill styling (`seeded-d-light-writing.png`, `d-dark-writing.png`).
- `/express/hsk-1/r01/l1` shows no audio replay button beside `你` when device speech is unavailable, whereas `/vocabulary` and `/lessons` show a visible icon.
- Direct URL `/express/hsk-1/r01/boss` renders `"Start the fight"` active even when `/express/hsk-1/r01` states `"Not ready yet. Win a shadow duel at 75% to get ready."`
- `/vocabulary?q=你` detail sheet on `390×667` uses `0px` top border-radius (`state-m667-light-vocab-sheet.png`), looking like a hard cut page instead of a dismissible sheet.
- `50+` single-word `straggler` orphans across microcopy hints (`text-wrap: pretty` missing on `.setting-row-hint`, `.search-result-gloss`, Ge-chan speech bubbles).

### Questions to Consider
1. *What if Express `/words` and `/grammar` stayed inside the night-sky aesthetic or used a crisp paper-sheet modal so learners never feel ejected from Express World?*
2. *Does `/quiz` setup need all 16 chapter chips and 7 mode cards exposed at once, or could default/quick-start (`Resume Chapter 1`) collapse setup behind progressive disclosure?*
3. *Why keep floating `StudyTip` over `NightPanel` on Home at desktop width when reserving a dedicated bottom strip in the card prevents any overlap at every zoom level?*

---

## COVERAGE LEDGER

### What Ran
- **Reference Docs Read**: `DESIGN.md`, `PRODUCT.md`, `docs/ui-audit-18-11-2026/{handoff.md,assessA.md,assessB.md,findings-measured.md,static-ui.md,static-study.md,static-play.md}`, `.agents/skills/impeccable/{SKILL.md,reference/audit.md,reference/critique.md,reference/critique-rubric.md}`.
- **Live Server**: `npx next start -p 3122` (started cleanly, PID `19021` verified & terminated via `ss -ltnp` when finished).
- **`impeccable detect --json` (64 live URL/CDP runs capturing stdout on exit 2)**:
  - Light `1280×800` & `390×844` via CLI: `/`, `/lessons`, `/lessons/1`, `/express`, `/vocabulary?q=你`, `/writing`, `/review`, `/quiz`, `/settings`, `/practice`, plus `/express/hsk-1/{r01,r01/l1,r01/a1,r01/boss}`, `/express/chart`, `/express/{words,grammar}`.
  - Dark `1280×800` & `390×844` via CDP (`--cdp 9225/9226` with `localStorage.theme-preference="dark"` + `colorScheme: "dark"`): all 10 core routes + `/express/{words,grammar}` + Express World routes (`1280×800`), plus direct stdout verification on `/express/hsk-1/r01/boss`.
- **Playwright Automated DOM & Visual Audit (`run-audit.mjs` + `run-supplement.mjs`)**:
  - `18` standard/alias routes + `5` real Express World routes across `{light, dark} × {1280×800, 390×844}` (**92 DOM checks**): landmarks, `h1` & heading skips, accessible names, focusable non-controls, 44px/24px touch targets (checking `::before`/`::after` + `<label>`), pixel/CSS contrast, horizontal overflow, clipped containers/controls, unlabeled scroll/images.
  - **24 `200%` text zoom scans** (`html { font-size: 32px }` at `390×844` & `1280×800` across 12 routes).
  - **`prefers-reduced-motion: reduce`** check across 6 key routes (`/` , `/lessons/1`, `/express`, `/writing`, `/quiz`, Express subroute).
  - **Keyboard-only pass**: Tab order, focus outline color/offset on `/`, `/lessons`, plus `/` search shortcut.
  - **Interactive & Seeded IDB states (`18+` states)**: Quiz active play (`1280×800` & `390×844` light/dark), Quiz ResultBand (`390×844` light/dark), Review Deck (`1280×800` & `390×667`), Vocab detail sheet (`390×667`), Lesson 1 minimap (`390×844`), Settings `?section=study` (`390×844` switch dimensions), Writing active practice (`390×844` `touch-action` & tabbar overlap), Boss active round (`390×844`), AppShell client nav `/express -> /quiz` (`--chrome-top`), StarChart (`1280×800` & `390×844`), and seeded `chinese-learning-v1` IndexedDB renders (`/`, `/lessons`, `/writing`, `/review`, `/quiz`).
- **Artifacts Generated (all strictly under `docs/ui-audit-18-11-2026/pass2/g2/`)**:
  - [g2-audit-critique.md](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g2/g2-audit-critique.md)
  - [detect-live.json](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g2/detect-live.json), [audit-results.json](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g2/audit-results.json), [supplement-results.json](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g2/supplement-results.json)
  - [run-detect.mjs](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g2/run-detect.mjs), [run-audit.mjs](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g2/run-audit.mjs), [run-supplement.mjs](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g2/run-supplement.mjs)
  - Full screenshot suite under [shots/](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g2/shots/)

### What Failed / Caveats
- Initial Express route guesses (`/express/hsk-1/1`, `/1/1`, `/1/boss`) rendered 404 unavailable content; corrected via `lib/express/routes.ts` to `/express/hsk-1/r01`, `/r01/l1`, `/r01/a1`, `/r01/boss`, and `/express/chart` in `run-supplement.mjs`.
- `run-supplement.mjs` parsed `parsed?.findings` instead of top-level JSON arrays from `impeccable detect --json`, masking `exit=2` findings on `/express/hsk-1/r01/boss`; immediately re-verified raw `impeccable detect` JSON stdout on `/boss` (`low-contrast 3.0:1` + `straggler` + `shape-assembled-illustration`).
- First background server (`task-43`) hit 600s harness command timeout mid-supplement; restarted cleanly (`task-214`) and shut down (`PID 19021`) after verification.

### Remaining / Untested
- Synthesized touch-drag gesture execution on physical mobile hardware (Emulated Chromium desktop & 390px viewports used; WebKit/iOS Safari physical device & real Web Speech Mandarin TTS audio playback unavailable in headless Linux Chromium).
- End-of-round Boss victory/defeat reveal (`RevealView`) & active `MatchPairsItem` / `ScrambleItem` in `PaperPlayer` steps 2–8 (inspected source + Boss active Q1 and Quiz ResultBand; full 12-question completion flow not played through).
- Express CDP dark `impeccable detect --json` at `390×844` on `/r01`, `/l1`, `/a1`, `/chart` (dark `1280×800` + Playwright `390×844` DOM/screenshots ran for all 5 routes; `390×844` dark `detect` ran on `/boss` & all 10 core routes).
