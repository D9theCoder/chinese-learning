# Rendered UI Audit — Pass 2 (g1: Missing States, Dark Contrast & Express World)

**Target:** EZ Chinese (`/home/kevin/coding/chinese-learning`, Next.js 16 production `.next` build, Tailwind v4)  
**Mode:** Read-only rendered audit (zero edits to app source, zero commits, zero rebuilds)  
**Viewports & Themes:** `390x844` (plus `390x667` short-phone sheet test) and `1280x800`; Light and Dark (`localStorage["theme-preference"]`)  
**Seeded State:** IndexedDB `chinese-learning-v1` (started lessons, progress, writing strokes, Express stars/cleared region/flagged word, Quiz high-score tickets) + `localStorage["express-arrival-seen:hsk-1"]`  
**Design Spec:** [DESIGN.md](file:///home/kevin/coding/chinese-learning/DESIGN.md) & [PRODUCT.md](file:///home/kevin/coding/chinese-learning/PRODUCT.md)  
**Evidence:** 178 rendered screenshots in [`shots/`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/), sweep & state logs ([`sweep.json`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/sweep.json), [`states.log`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/states.log), [`states-extra.log`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/states-extra.log), [`analyze-out.txt`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/analyze-out.txt), [`contrast.py`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/contrast.py)).

---

## 1. Pass-1 P1 Verifications (Confirm / Refute)

| Pass-1 P1 | Verdict | Measured & Visual Evidence |
|---|---|---|
| **1. Dark 3px bottom edge invisible** | **CONFIRMED (P1)** | In Dark mode, `--control-edge` (`#0a0908`) vs `--surface` (`#1d1c19`) = **1.17:1** (`--background` `#141311` = **1.07:1**); `--area-lessons-edge` (`#0e2419`) vs `#1d1c19` = **1.04:1**; `--accent-edge` = **1.36:1**; `--success-edge` = **1.29:1**; `--danger-edge` = **1.23:1**; Express world `--control-edge` (`#0b1120`) vs `--night` (`#1f2a44`) = **1.32:1** (`--night-deep` `#141c2e` = **1.11:1**). Pressables look flat and outlined rather than raised tactile tiles in [`s2-m-dark-seeded-lessons.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-seeded-lessons.png), [`s2-m-dark-choice-selected.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-choice-selected.png), and [`s2-d-dark-quiz-setup-seeded.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-dark-quiz-setup-seeded.png). |
| **2. Dark selected-state inversion** | **CONFIRMED (P1)** | Dark segmented active thumb `--surface` (`#1d1c19`) is *darker* than track `--muted` (`#26241f`, **1.10:1** contrast) in [`s2-m-dark-settings-study.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-settings-study.png) and [`s2-m-dark-world-words-select.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-world-words-select.png). Dark Quiz loadout selected chips (`#1d1c19` on `--night` `#1e2538`, **1.12:1**) sink darker than idle chips (`rgb(255 255 255 / 0.08)` ≈ `#2f3648`, **1.27:1**) in [`s2-d-dark-quiz-setup-seeded.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-dark-quiz-setup-seeded.png). Dark selected `ChoiceTile` (`#1a3d2c` vs `#1d1c19` = **1.42:1**) relies almost solely on `--selected-border` (`#5fb58c`, **4.85:1**). |
| **3. Home 390px Ge-chan note covers content** | **CONFIRMED ON BOTH 390x844 & 1280x800 (P1)** | At `390x844`, the floating Study tip (`FUN FACT`) obscures `"Explore lessons"`, `"View all"`, `"Device pronunciation"`, Lesson 3's top edge, or the bottom `"Other activity"` card (`Nǐ hǎo / Lesson 1`) ([`s2-m-light-seeded-home.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-light-seeded-home.png), [`s2-m-dark-seeded-home.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-seeded-home.png), [`s2-m-light-home-other-activity.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-light-home-other-activity.png)). At `1280x800`, it sits directly over the hero NightPanel's `"Nǐ shì nǎ guó rén / Which Country Are You from / Lesson 2"` and `"Other activity"` ([`s2-d-light-seeded-home.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-light-seeded-home.png), [`s2-d-dark-home-other-activity.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-dark-home-other-activity.png)). |
| **4. Settings failed-save toast `#fff` on `#f0868a`** | **CONFIRMED BY TOKEN & CSS INSPECTION (P1)** | [settings.css:98](file:///home/kevin/coding/chinese-learning/components/settings/settings.css#L98) sets `.settings-toast[data-failed] { background: var(--destructive); color: #fff; }`. In dark mode (`--destructive: #f0868a`), `#ffffff` on `#f0868a` computes to **2.48:1** (fails WCAG AA 4.5:1). Runtime `[data-failed]` state requires failing an IndexedDB write and was not triggered in live DOM. |
| **5. Vocabulary sheet inner scrolling** | **CONFIRMED ON SHORT PHONE `390x667` (P1/P2)** | At `390x844` (`scrollH=611, clientH=611`) and `1280x800`, the sheet fits without scroll. On a short phone (`390x667`) with a 2-example word (`工作`), `[data-slot="sheet-content"]` ([VocabularyList.tsx:48](file:///home/kevin/coding/chinese-learning/components/source/VocabularyList.tsx#L48)) measures `390x567` with `scrollH=828 > clientH=567` (261px clipped: `"Add to vocabulary review"` cut in half, `"See in lesson"` and source line hidden) — violating [DESIGN.md:1246](file:///home/kevin/coding/chinese-learning/DESIGN.md#L1246). |

---

## 2. WCAG Contrast & Geometry Measurements

### 2.1 Computed WCAG Contrast Ratios (Light vs Dark)

| Surface / Pair | Light Ratio | Dark Ratio | WCAG / Spec Status |
|---|---:|---:|---|
| Secondary button edge (`--control-edge`) vs `--surface` | 5.96:1 | **1.17:1** | Dark fails edge perceivability ([base.css](file:///home/kevin/coding/chinese-learning/app/styles/base.css)) |
| Secondary button edge (`--control-edge`) vs `--background` | 5.41:1 | **1.07:1** | Dark 3px edge blends into page ground |
| Started ListCard edge (`--area-lessons-edge`) vs `--surface` | 7.24:1 | **1.04:1** | Dark started-lesson edge invisible |
| Selected ChoiceTile edge (`--accent-edge`) vs `--accent` | 3.05:1 | **1.36:1** | Dark selected edge flat |
| Correct ChoiceTile edge (`--success-edge`) vs `--success-background` | 3.37:1 | **1.29:1** | Dark correct edge flat |
| Incorrect ChoiceTile edge (`--danger-edge`) vs `--danger-background` | 3.29:1 | **1.23:1** | Dark incorrect edge flat |
| Quiet `--border` vs `--surface` | 1.57:1 | **1.33:1** | Low border separation on dark Select/cards |
| Segmented active thumb (`--surface`) vs track (`--muted`) | 1.21:1 | **1.10:1 (inverted)** | Dark active thumb is darker than track (`#1d1c19` vs `#26241f`) |
| Quiz chip selected (`--surface`) vs `--night` panel | 14.26:1 | **1.12:1 (inverted)** | Dark selected chip (`#1d1c19` on `#1e2538`) darker than idle (`1.27:1`) |
| Quiz paper (`--quiz-paper`) vs `--night` stage | 14.08:1 | **1.02:1** | Dark `#142a2e` on `#1e2538` nearly identical luminance ([quiz.css:8](file:///home/kevin/coding/chinese-learning/components/quiz/quiz.css#L8)) |
| Quiz answered correct key badge (`#ffffff` vs `--quiz-correct-border`) | **4.14:1** (`#3f8a6f`) | **2.64:1** (`#5fae92`) | Both themes fail 4.5:1 normal-text AA ([quiz.css:756](file:///home/kevin/coding/chinese-learning/components/quiz/quiz.css#L756)) |
| Quiz answered wrong key badge (`#ffffff` vs `--quiz-cinnabar`) | 4.89:1 (`#c8423b`) | **3.34:1** (`#e2665e`) | Dark fails 4.5:1 AA ([quiz.css:758](file:///home/kevin/coding/chinese-learning/components/quiz/quiz.css#L758)) |
| Dark Home NightPanel (`--night` `#1e2538`) vs `--background` (`#141311`) | 13.06:1 | **1.22:1** | Dark NightPanel merges into charcoal study ground |
| Dark ResultBand `Try again` (`#1d1c19`) vs `--danger-background` (`#3b1e21`) | 1.11:1 (diff bg `#fff0ef`) | **1.13:1** | Dark CTA merges into incorrect band |
| Express world night edge (`#0b1120`) vs `--night` (`#1f2a44`) | — | **1.32:1** (`1.11:1` vs `--night-deep`) | Express night controls lack 3px tactile contrast |
| Settings failed toast (`#ffffff` vs `--destructive`) | 6.80:1 (`#a72d33`) | **2.48:1** (`#f0868a`) | Dark fails 4.5:1 AA ([settings.css:98](file:///home/kevin/coding/chinese-learning/components/settings/settings.css#L98)) |
| Dark body (`#e8e5df`), muted (`#aca89e`), semantic alerts, tone inks | ≥7.1:1 | **5.72–14.77:1** | All standard dark text & tone colors pass WCAG AA |

### 2.2 Horizontal Overflow & 44px Touch Targets

- **Horizontal overflow (`scrollWidth > innerWidth`)**: **0 routes and 0 captured states** exhibited horizontal overflow across all 60 sweep runs (`15` routes × `2` viewports × `2` themes) and all 122 seeded state captures.
- **Touch targets `< 44px` height/width** (from [`analyze-out.txt`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/analyze-out.txt)):
  - **Express Words / Grammar `Filters` icon button**: **`36x36px`** (`m` & `d`) — fails 44×44px target.
  - **Settings standalone `[data-slot="switch"]`**: **`42x24px`** (`m` & `d`) on `/settings`, `/settings?section=reading` (lacks 44px hit expander).
  - **Quiz Setup Chapter chips (`All`, `Chapter 1`..`15`)**: **`44x40px`** ([quiz.css:125](file:///home/kevin/coding/chinese-learning/components/quiz/quiz.css#L125)) — 4px short of 44px height with no `::after` hit-box expansion.
  - **Default `[data-segmented]` tab strips** (`/vocabulary` scope tabs `All 50` / `Vocabulary 2` / `Grammar 10` / `Sentences 38` and `/express/words` filter tabs `All (501)` / `Flagged (1)` / `Cleared regions (1)`): **`40px` height** ([ui.css:152](file:///home/kevin/coding/chinese-learning/app/styles/ui.css#L152)). *(Note: `[data-segmented][data-size="sm"]` on Settings/Quiz measures `30px` visually, but [ui.css:190-194](file:///home/kevin/coding/chinese-learning/app/styles/ui.css#L190-L194) expands its interactive hit area to `44px` via `::after { inset: -7px 0; }`.)*
  - **Character Picker `<input>`** (`Search characters`): **`42px` height** (`m` & `d`); study-bar `<input>` desktop **`37px` height**.

---

## 3. Audit Findings (P0–P3)

### P1 — High Severity

#### 1. Dark Mode Pressable 3px Bottom Edges Are Invisible (`1.04–1.36:1`)
- **Severity:** P1
- **Routes / States:** Global dark mode across Lessons (`ListCard`), Writing/Exercise `ChoiceTile` (default/selected/correct/incorrect), Secondary/Outline `Button`, Quiz Setup mode tiles, Express World raised night controls (`/express/hsk-1/r01`, `/express/hsk-1/r01/l1`).
- **Evidence:** [`s2-m-dark-seeded-lessons.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-seeded-lessons.png), [`s2-m-dark-choice-selected.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-choice-selected.png), [`s2-m-dark-result-band-correct.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-result-band-correct.png), [`s2-m-dark-world-level.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-world-level.png), [base.css](file:///home/kevin/coding/chinese-learning/app/styles/base.css). Contrast math: `--control-edge` (`#0a0908`) vs `#1d1c19` = **1.17:1** (`1.07:1` vs `#141311`); `--area-lessons-edge` (`#0e2419`) vs `#1d1c19` = **1.04:1**; `--accent-edge` = **1.36:1**; `--success-edge` = **1.29:1**; `--danger-edge` = **1.23:1**; World `--control-edge` (`#0b1120`) vs `--night` = **1.32:1**.
- **Suggested Fix:** In dark mode, pressable edges must be perceptibly brighter or higher-contrast than the card fill or separated cleanly from `#141311`/`#1d1c19` (e.g., lift dark `--surface` slightly to `#24221e` and use `#565249` / `#2f6a4f` / `#8f4045` for bottom edges, or pair `--control-edge` with an inner highlight so the 3px shelf reads ≥ 2.5–3:1 against the control face, just like `--primary` vs `--primary-edge` `2.00:1` / `7.40:1`).

#### 2. Dark Mode Selected-State Inversion (Segmented Controls, Quiz Chips, ChoiceTiles)
- **Severity:** P1
- **Routes / States:** `/settings` (`Reading`, `Study`), `/express/words` filter tabs, `/quiz` setup chips (`Medium`, `10`, `5, relaxed`, Chapter `All`), Exercise `ChoiceTile` selected.
- **Evidence:** [`s2-m-dark-settings-study.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-settings-study.png), [`s2-d-dark-quiz-setup-seeded.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-dark-quiz-setup-seeded.png), [`s2-m-dark-world-words-select.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-world-words-select.png), [quiz.css:138](file:///home/kevin/coding/chinese-learning/components/quiz/quiz.css#L138), [ui.css:176-182](file:///home/kevin/coding/chinese-learning/app/styles/ui.css#L176-L182). In dark mode, the active segmented thumb (`--surface: #1d1c19`) sits inside a *lighter* track (`--muted: #26241f`, **1.10:1**), and selected Quiz chips (`#1d1c19` on `#1e2538`, **1.12:1**) appear sunken/unselected compared to idle chips (`rgb(255 255 255 / 0.08)`). Violates [DESIGN.md:331](file:///home/kevin/coding/chinese-learning/DESIGN.md#L331) selection emphasis.
- **Suggested Fix:** Invert the dark segmented/chip elevation hierarchy: keep the track darker (`#141311` or `#181714`) and lift the active thumb to `#2e2c27` (or `#e8e5df` with `#141311` text on dark night-panel chips to match light mode's high-contrast paper chip `#ffffff`). For dark selected `ChoiceTile`, boost `--accent` slightly (`#1e4a35`) alongside `#5fb58c` border.

#### 3. Quiz Stage Dark Mode Loses Paper/Stage Separation (`1.02:1`), Strips 3px Edges, & Fails Badge Contrast (`2.64:1`)
- **Severity:** P1
- **Routes / States:** `/quiz` play stage (`question` and `answered` states, light & dark, `390x844` & `1280x800`).
- **Evidence:** [`s2-d-dark-quiz-play-question.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-dark-quiz-play-question.png), [`s2-m-dark-quiz-play-answered.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-quiz-play-answered.png), [`s2-d-light-quiz-play-answered.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-light-quiz-play-answered.png), [quiz.css:7-15](file:///home/kevin/coding/chinese-learning/components/quiz/quiz.css#L7-L15), [quiz.css:728-758](file:///home/kevin/coding/chinese-learning/components/quiz/quiz.css#L728-L758).
  - Dark `--quiz-paper` (`#142a2e`) against `.quiz-stage` (`#1e2538`) has **1.02:1** contrast — question cards and choice tiles disappear into the stage background.
  - `.quiz-choice` overrides `border: 1.5px solid transparent` in both themes, erasing the 3px darker bottom edge specified for pressables ([DESIGN.md:1234](file:///home/kevin/coding/chinese-learning/DESIGN.md#L1234)).
  - `.quiz-choice[data-result="correct"] .quiz-choice-key` (`#fff` on `#5fae92` in dark = **2.64:1**; `#fff` on `#3f8a6f` in light = **4.14:1**) and dark wrong key badge (`#fff` on `#e2665e` = **3.34:1**) all fail WCAG AA 4.5:1.
  - Once `QuizFeedback` expands, `.quiz-stage` ([quiz-classes.ts:98](file:///home/kevin/coding/chinese-learning/components/quiz/quiz-classes.ts#L98)) clips power-ups (`50/50 | Shield | Skip`) on mobile `390x844` and clips `Next question` on desktop `1280x800` inside an inner scrollbox.
- **Suggested Fix:** Keep `--quiz-paper` noticeably lifted from `--night` in dark mode (or preserve paper warmth/teal `#19383d` + `1px solid #355f65`), restore the 3px bottom edge on `.quiz-choice`, switch badge ink to dark `var(--night-deep)` on light mint/cinnabar fills (`#5fae92`/`#e2665e`), and tighten vertical padding/spacing when feedback appears so `Next question` and power-ups stay visible without inner clipping.

#### 4. Home Floating Ge-chan Note Covers Primary Content on Both `390x844` and `1280x800`
- **Severity:** P1
- **Routes / States:** `/` (Home) in seeded and `"Other activity"` states, light & dark, `390x844` & `1280x800`.
- **Evidence:** [`s2-m-light-seeded-home.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-light-seeded-home.png), [`s2-m-dark-home-other-activity.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-home-other-activity.png), [`s2-d-light-seeded-home.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-light-seeded-home.png), [`s2-d-dark-seeded-home.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-dark-seeded-home.png). The fixed floating Study tip (`FUN FACT`) auto-opens at bottom-right and covers: `"Explore lessons"`, `"View all"`, `"Device pronunciation"`, Lesson 3 / `"Other activity"` on `390x844`, and directly overlays the hero NightPanel's `"Nǐ shì nǎ guó rén / Which Country Are You from / Lesson 2"` (plus secondary `"Other activity"`) on `1280x800`.
- **Suggested Fix:** Render Ge-chan's tip collapsed to a compact launcher or inline inside a reserved margin/rail slot so an un-dismissed bubble never overlaps interactive cards, CTAs, or hero text at `390x844` or `1280x800`.

#### 5. Short-Phone Vocabulary Sheet Scrolls (`261px` Clipped) + Desktop `/express/words` Renders a Full-Width `1270px` Bottom Banner
- **Severity:** P1
- **Routes / States:** `/vocabulary?q=你` on `390x667` (`工作` selected), `/express/words` sheet on `1280x800` & `390x844`.
- **Evidence:** [`s2-m-light-vocab-sheet-short-phone-667.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-light-vocab-sheet-short-phone-667.png), [`s2-d-light-world-words-sheet.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-light-world-words-sheet.png), [`analyze-out.txt:195-206`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/analyze-out.txt#L195-L206), [VocabularyList.tsx:48](file:///home/kevin/coding/chinese-learning/components/source/VocabularyList.tsx#L48), [ExpressWorldWords.tsx:516](file:///home/kevin/coding/chinese-learning/components/express/world/ExpressWorldWords.tsx#L516).
  - On `390x667`, `[data-slot="sheet-content"]` measures `390x567` with `scrollH=828 > clientH=567` (`overflow-auto`), slicing `"Add to vocabulary review"` in half and hiding `"See in lesson"` and source provenance against [DESIGN.md:1246](file:///home/kevin/coding/chinese-learning/DESIGN.md#L1246) ("Scrolling inside a dialog is a layout defect").
  - Mobile Vocabulary sheets render top corners `r=0px` (`rounded-none`) instead of `16px`.
  - On `1280x800` `/express/words`, `<SheetContent side="bottom">` opens at `1270x664` (`r=0px`) spanning edge-to-edge across the entire desktop window over the left nav rail instead of centering at `md:w-[min(500px,_calc(100vw_-_48px))]` with `16px` corners like `VocabularyList.tsx:48`.
- **Suggested Fix:** Cap/compact example rows (e.g., show 1 primary example on `<720px` height or tighten vertical padding) so short-phone sheets fit cleanly with zero scroll; apply `rounded-t-(--radius)` on mobile sheets and match `VocabularyList`'s centered desktop sheet width (`500px`, `16px` radius) inside `ExpressWorldWords`.

#### 6. Touch Targets Below 44px Across Express `Filters`, Settings `Switch`, Search Tabs, & Quiz Chapters
- **Severity:** P1
- **Routes / States:** `/express/words`, `/express/grammar`, `/settings`, `/settings?section=reading`, `/vocabulary`, `/quiz`, `/writing` (Character Picker).
- **Evidence:** [`analyze-out.txt:4-192`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/analyze-out.txt#L4-L192), [ui.css:152,211-212](file:///home/kevin/coding/chinese-learning/app/styles/ui.css#L152), [quiz.css:125](file:///home/kevin/coding/chinese-learning/components/quiz/quiz.css#L125):
  - Express `Filters` button: **`36x36px`** (`m` & `d`).
  - Settings `[data-slot="switch"]`: **`42x24px`** (`m` & `d`).
  - Default-size `[data-segmented]` tabs (`/vocabulary` & `/express/words`): **`40px`** height (unlike `data-size="sm"`, no `::after` `44px` hit expander).
  - Quiz Setup Chapter chips (`All`, `1`–`15`): **`44x40px`** (`min-height: 40px`, no `::after`).
  - Character Picker search input: **`42px`** height; Desktop search bar input: **`37px`** height.
- **Suggested Fix:** Increase `Filters` button to `44x44px` (`h-11 w-11`), add `min-height: 44px` to `[data-segmented]` tabs and `.quiz-chip`, and attach a `44x44px` transparent `::after` hit-box (or ensure `SwitchField`'s 44px label row wraps all switches) to `[data-slot="switch"]`.

#### 7. Settings Failed-Save Toast Fails Contrast (`2.48:1`) in Dark Mode
- **Severity:** P1 (token/CSS verified; runtime trigger not forced)
- **Routes / States:** `/settings` save-failure toast (`.settings-toast[data-failed]`).
- **Evidence:** [settings.css:98](file:///home/kevin/coding/chinese-learning/components/settings/settings.css#L98) hardcodes `.settings-toast[data-failed] { background: var(--destructive); color: #fff; }`. In dark mode, `--destructive` is `#f0868a`, yielding `#ffffff` on `#f0868a` = **2.48:1**. (Saved toast `s2-m-dark-settings-toast.png` uses `--night`/`--on-night` and passes at `13.83:1`.)
- **Suggested Fix:** Use `var(--danger-background)` with `var(--error-text)` + `1px solid var(--destructive)` (or set `color: var(--primary-foreground)` `#141311` on `--destructive` `#f0868a`, which yields `7.75:1`).

---

### P2 — Medium Severity

#### 8. Express World Violates "No Blue or Purple on Any UI Surface" & Dark Home NightPanel Lacks Separation (`1.22:1`)
- **Severity:** P2
- **Routes / States:** Express World player (`/express/hsk-1/r01/l1`, `/express/hsk-1/r01/boss`, `/express/words`), Dark Home (`/`).
- **Evidence:** [world-player.css:36-40](file:///home/kevin/coding/chinese-learning/components/express/world/player/world-player.css#L36-L40) sets `--pinyin-ink: #c1b1dc`, `--tone-2: #97bdf0`, `--tone-4: #d0a7e6` — lavender and light-blue text on `#1f2a44` world surfaces (`s2-m-light-world-level.png` / `s2-m-dark-world-level.png`), violating [DESIGN.md:447](file:///home/kevin/coding/chinese-learning/DESIGN.md#L447) ("No blue or purple on any UI surface"). Meanwhile, on Dark Home [`s2-d-dark-seeded-home.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-dark-seeded-home.png), `.night-panel` (`#1e2538`) against `--background` (`#141311`) is only **1.22:1**, flattening the hero silhouette.
- **Suggested Fix:** On Express world player surfaces, map `--pinyin-ink` to `--on-night-muted` (`#b8b4ab`) and replace tone-2 blue / tone-4 purple with palette-compliant tones (`--gold` / `--accent` / `--cinnabar` / `--on-night`). On Dark Home, give `.night-panel` a subtle `1px solid var(--night-hairline)` (`#26304a`) or slightly lift `--night` separation from `#141311`.

#### 9. Dark `ResultBand` (`incorrect`) `Try again` CTA Blends Into Band (`1.13:1`) & Mobile Sticky Band Covers Footer Controls
- **Severity:** P2
- **Routes / States:** `/writing` or inline exercise `ResultBand` (`incorrect` & `correct`) in Dark and `390x844` Mobile.
- **Evidence:** [`s2-m-dark-result-band-incorrect.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-result-band-incorrect.png), [`s2-d-dark-result-band-incorrect.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-dark-result-band-incorrect.png), [`analyze-out.txt:242,365`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/analyze-out.txt#L242). Dark `Try again` (`#1d1c19` on `--danger-background` `#3b1e21`) has **1.13:1** surface contrast with an invisible `#0a0908` bottom edge. On `390x844`, the sticky `ResultBand` (`top=640..775`, height `135px`) obscures the exercise's underlying `Previous`/`Next` row.
- **Suggested Fix:** Style the incorrect-band `Try again` button with a high-contrast surface (`--surface` lifted + visible `--control-border`/`--control-edge` or `--foreground` fill) and add bottom scroll padding equal to `ResultBand` height when open on mobile so `Previous`/`Next` remain reachable.

#### 10. Writing Page Uses Solid `--primary` Fill for Active `Outline` Toggle & Cinnabar Flame for Practice Goal
- **Severity:** P2
- **Routes / States:** `/writing` default, outline-hidden, and practice-active states (`390x844` & `1280x800`, light & dark).
- **Evidence:** [`s2-m-light-writing-default.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-light-writing-default.png), [`s2-m-dark-writing-default.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-writing-default.png), [`s2-m-light-writing-practice-active.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-light-writing-practice-active.png). The `Outline` toggle (`aria-pressed="true"`) renders with solid `--primary` fill directly beside the primary `"Practice writing"` / `"Restart practice"` button, competing as a second primary CTA (violating [DESIGN.md:331](file:///home/kevin/coding/chinese-learning/DESIGN.md#L331) selection vs primary action rule), and the daily stroke goal flame uses cinnabar outside seals/review/bosses ([DESIGN.md:1252](file:///home/kevin/coding/chinese-learning/DESIGN.md#L1252)).
- **Suggested Fix:** Style pressed `Outline` with `--accent` fill + `--selected-border` outline per the Selection Rule, and shift the non-seal streak/goal flame from cinnabar to `--gold-deep` / `--gold`.

#### 11. Home Hero Calligraphy Overlaps `HanziCells` & Express Landing Constellation Dot Collides With Bottom CTA
- **Severity:** P2
- **Routes / States:** `/` (Home) seeded hero, `/express` Landing & `/express/chart` Star Chart.
- **Evidence:** [`s2-m-light-seeded-home.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-light-seeded-home.png), [`s2-m-light-world-landing.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-light-world-landing.png), [`s2-m-dark-world-chart.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-world-chart.png), [ui.css:497-498](file:///home/kevin/coding/chinese-learning/app/styles/ui.css#L497-L498). On Home (`390x844`), the decorative `學習 / xuéxí` calligraphy cuts right behind `"你是哪国人"` `HanziCells` and sits beside `"Continue lesson"` text. On `/express` (`390x844`), a lower-left constellation star dot sits directly behind/touching the Ge-chan bubble/bottom CTA zone. On `/express/chart` (`390x844`), `"Moon Archive"` touches the left viewport edge.
- **Suggested Fix:** Right-align/scale `.study-hero > .hub-mark` inside a non-overlapping right gutter or lower opacity on `<640px`; shift the constellation SVG safe inset upward above the bottom Ge-chan/CTA dock; give `/express/chart` orbit nodes at least `16px` horizontal viewport padding.

#### 12. Key-Hint Badges, `SelectContent`, and Reveal Boss Health Bar Deviate From Radius Scale / Comp Spec
- **Severity:** P2
- **Routes / States:** Exercise `ChoiceTile`, `/quiz` `.quiz-choice`, `/express/words` `SelectContent` open, `/express/hsk-1/r01/boss` Reveal (code-verified).
- **Evidence:**
  - `.choice-tile-key` ([ui.css:866](file:///home/kevin/coding/chinese-learning/app/styles/ui.css#L866)) uses `border-radius: var(--radius)` (`16px` circle), and `quizChoiceKeyClass` ([quiz-classes.ts:22](file:///home/kevin/coding/chinese-learning/components/quiz/quiz-classes.ts#L22)) uses `rounded-(--radius-control)` (`12px`), instead of `var(--radius-inner)` (`8px` nested inside `12px` controls, [DESIGN.md:1252](file:///home/kevin/coding/chinese-learning/DESIGN.md#L1252)).
  - `SelectContent` on `390x844` (`/express/words` `#word-go-to`, [`s2-m-light-world-words-select-open.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-light-world-words-select-open.png), [`s2-m-dark-world-words-select-open.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-world-words-select-open.png)) overlaps the bottom navigation bar (`y > 760px`) and uses faint dark `--border` (`1.33:1`).
  - [RevealView.tsx:117-124](file:///home/kevin/coding/chinese-learning/components/express/world/boss/RevealView.tsx#L117-L124) renders `<Progress data-health="" />` with `rounded-full` / `6px` pill styling instead of the square `#2a1416` track + `#8f2a27` border required by [DESIGN.md:519](file:///home/kevin/coding/chinese-learning/DESIGN.md#L519).
- **Suggested Fix:** Set `.choice-tile-key` and `quizChoiceKeyClass` to `var(--radius-inner)` (`8px`); constrain `SelectContent` `collisionPadding={{ bottom: 84 }}` on mobile so it avoids overlapping the fixed tab bar + strengthen dark popover border to `--control-border`; style `[data-health]` bar `border-radius: 0`, `#2a1416` track, `1px solid #8f2a27`.

#### 13. Express Level Practice Audio Label Collision & Truncated Search Placeholders at `390x844`
- **Severity:** P2
- **Routes / States:** `/express/hsk-1/r01/l1` (practice step, [`s2-d-light-world-level-practice.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-d-light-world-level-practice.png), [`s2-m-light-world-level-practice.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-light-world-level-practice.png)), `/writing` character picker ([`s2-m-dark-writing-character-picker.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-dark-writing-character-picker.png)), `/express/grammar` (`m-dark-express_grammar.png`).
- **Evidence:** On the Express level practice screen, `"Unavailable"` and `"Voice setup"` render flush without spacing/separator (`"Unavailable Voice setup"` on desktop, awkward wrap on `390px`), and `"Character: ... · Listen"` + audio card occupy excessive height above the choice tiles. Search placeholders (`"Search characters..."` / `"Search Hanzi, pinyin, or Engl"` / `"Search pattern or English me"`) clip mid-word at `390px`.
- **Suggested Fix:** Separate `"Unavailable"` badge/caption and `"Voice setup"` link with explicit `gap-2`, shorten search placeholders (e.g. `"Hanzi, pinyin, or English"`), and show a concise single-line audio status note.

---

### P3 — Low Severity

#### 14. Search Tab Strip Clipping Without Scroll Cue & Mobile Writing Bottom-Sheet Corner Alignment
- **Severity:** P3
- **Routes / States:** `/vocabulary?q=你` and `/express/words` filter tabs at `390x844`; mobile `VocabularyList` top corners.
- **Evidence:** On `390x844` `/express/words` ([`s2-m-light-world-words-select.png`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/shots/s2-m-light-world-words-select.png)), `"Cleared regions (1)"` extends off the horizontal container without a fade/scroll indicator, and on mobile `/vocabulary?q=你`, `[data-slot="sheet-content"]` uses `r=0px` ([VocabularyList.tsx:48](file:///home/kevin/coding/chinese-learning/components/source/VocabularyList.tsx#L48)) whereas `Popover`s and desktop `Sheet` use `16px` (`--radius`).
- **Suggested Fix:** Allow `[data-segmented]` on narrow screens to wrap or add an edge scroll cue, and set `rounded-t-(--radius)` on bottom sheets at `<760px`.

---

## 4. COVERAGE LEDGER

### Captured & Measured (`178` screenshots, `0` console errors, `0` failed requests)
- **Full route sweep (`60/60`, [`sweep.json`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/sweep.json)):** `/`, `/lessons`, `/lessons/1`, `/express`, `/express/chart`, `/express/hsk-1/r01`, `/express/hsk-1/r01/l1`, `/express/hsk-1/r01/boss`, `/express/words`, `/express/grammar`, `/vocabulary?q=你`, `/writing`, `/review`, `/quiz`, `/settings` × `{390x844, 1280x800}` × `{light, dark}`.
- **Seeded & interactive states ([`states.log`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/states.log) + [`states-extra.log`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/states-extra.log)):**
  - **Express Arrival scene** (`m/d`, `light`)
  - **Seeded Home** (Today strip, Lesson/Writing/Quiz progress marks, seals, Ge-chan note overlap, plus Express newer `"Other activity"` state; `m/d`, `light/dark`)
  - **Seeded Lessons & Lesson 1 Reader** (`m/d`, `light/dark`)
  - **Vocabulary Detail & Sheet** (mobile `390x844` sheet, short phone `390x667` clipped scroll check, desktop docked detail; `light/dark`) + **`/express/words` Vocabulary Sheet** (`m/d`, `light/dark`)
  - **Settings** (Overview, Reading, Study, Saved Toast; `m/d`, `light/dark`)
  - **Radix `SelectContent` open** via `/express/words` (`#word-go-to`; `m/d`, `light/dark`)
  - **ChoiceTile & ResultBand** (`selected`, `incorrect`, `correct`; `m/d`, `light/dark`)
  - **Writing Canvas** (`default`, `character-picker` popover, `outline-hidden`, `practice-active`; `m/d`, `light/dark`)
  - **Express World** (`landing`, `chart`, `region`, `level` story & practice step, `boss-intro`, `boss-fight`, `words` Filter popover; `m/d`, `light/dark`)
  - **Quiz** (seeded setup with high-score tickets, play question card, play answered state with `QuizFeedback` + `.quiz-choice[data-result]`; `m/d`, `light/dark`)
- **Automated DOM & Token Checks:** WCAG contrast math ([`contrast.py`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/contrast.py)), bounding-box touch targets, horizontal overflow, border widths/radii, sheet `scrollHeight`/`clientHeight` ([`analyze-out.txt`](file:///home/kevin/coding/chinese-learning/docs/ui-audit-18-11-2026/pass2/g1/analyze-out.txt)).

### Failed Capture Attempts & Why
1. **`vocab-sheet-from-lesson` (`states.mjs` & `states-extra.mjs`):** Lesson 1 page `/` rendered paged slide 1 with two `.lesson-map-link` anchors matching `#dc2-ec1-l01-s02` (strict mode violation in `states.mjs`), while on desktop the section map is inline (no `"Open section map"` button), so `#dc2-ec1-l01-s02` was not active without clicking the visible slide map. *Substituted cleanly via `/vocabulary?q=你` (`s2-m-*-vocab-search-detail`, `s2-m-*-vocab-sheet-short-phone-667`) and `/express/words` (`s2-*-world-words-sheet`).*
2. **`settings-select-open` (`states.mjs`) & `select-menu-open` (`states-extra.mjs`):** `/settings?section=reading` contains no `<Select>`; `/settings?section=sound`'s `#voice-choice` `<Select>` is `disabled` in headless Chromium (`speechSynthesis.getVoices() === []`); in Writing extra script `.character-picker-lesson` timed out. *Substituted cleanly via enabled Radix `<Select>` (`#word-go-to`) on `/express/words` (`s2-*-world-words-select-open`).*

### Remaining / Uncaptured Live States
- **Settings failed-save toast (`.settings-toast[data-failed]`):** Verified at `2.48:1` via token/CSS analysis ([settings.css:98](file:///home/kevin/coding/chinese-learning/components/settings/settings.css#L98)); not runtime-triggered (requires IndexedDB write failure).
- **Express Boss `RevealView` (post-12-question victory/defeat playback):** Stepping all 12 boss items including handwriting strokes was not automated; verified via [RevealView.tsx:117-124](file:///home/kevin/coding/chinese-learning/components/express/world/boss/RevealView.tsx#L117-L124) (`<Progress data-health="" />` pill styling mismatch against [DESIGN.md:519](file:///home/kevin/coding/chinese-learning/DESIGN.md#L519)).
- **Enabled `#voice-choice` Select** on `/settings?section=sound` (requires OS/browser TTS voices).
- **200% text zoom & keyboard-only focus sweep** (not part of Pass-2 `g1` viewport/theme state matrix).
