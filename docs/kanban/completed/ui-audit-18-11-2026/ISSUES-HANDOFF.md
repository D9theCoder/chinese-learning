# UI audit: single-file issue handoff (2026-11-18)

Branch: `docs/ui-audit-handoff-2026-11-18` (changes are uncommitted).
Nothing in the app was changed. Every item is a finding to verify and then fix.
Each issue has: **Current** (what is wrong), **Proof** (measurement, file:line, screenshot), **Expected** (target behaviour or change).

Sources (all under `docs/ui-audit-18-11-2026/`): `handoff.md` (pass 1), `findings-measured.md`, `static-ui.md`, `static-study.md`, `static-play.md`, `assessA.md`, `assessB.md`, `pass2/h1-express-quiz.md` (H1), `pass2/h2-reader-writing.md` (H2), `pass2/g1/g1-render-states.md` (G1, rendered), `pass2/g2/g2-audit-critique.md` (G2, detector and a11y).
Screenshots: `pass2/g1/shots/` (pass-1 shots were in a scratchpad that may be gone).
Scores: audit 12/20 (G2) and 12/20 (H1 lens); critique 27/40 (G2).
Method notes: Chromium, production build, 390 and 1280 px, light and dark. "Rendered" = measured in a browser. "Static" = read from code only and needs a render before fixing.

Priority key: P0 blocks use, P1 major, P2 minor/polish, P3 nit.

---

## A. Dark mode and the copybook edge

### A1 [P1, rendered, confirmed by pass 1, G1, G2] The 3px bottom edge disappears in dark
- **Current:** Pressable controls and clickable cards are meant to read as raised by a 3px darker bottom edge. In dark the edge token is almost the same colour as the face, so buttons look flat.
- **Proof:** `--control-edge` `#0a0908` on `--surface` `#1d1c19` = 1.17:1 (light theme is 5.96:1). `--accent-edge` 1.36, `--danger-edge` 1.23, `--success-edge` 1.29, `--area-lessons-edge` 1.04, Express world edges 1.11–1.32. 299 buttons and 38 ListCards measured at 1.17:1. Secondary buttons use the faint `--border` (1.33:1) at `app/styles/base.css:553`. Shot: `pass2/g1/shots/s2-m-dark-seeded-lessons.png`. Token script: `tokens.py`.
- **Expected:** In dark, each `--*-edge` is clearly distinguishable from its face (target at least about 1.5:1, owner to choose), so the pressed-collapse (3px to 1px) is visible. Secondary buttons get a real edge token, not `--border`. DESIGN.md's dark spec gets an explicit dark-edge rule (none exists today).

### A2 [P1, rendered] Selected state inverts in dark
- **Current:** Selected controls become darker than the unselected ones, so selection loses emphasis. DESIGN.md has two conflicting selection rules (lines ~331 vs the dark spec); code matches neither (H1-03).
- **Proof:** Segmented thumb `#1d1c19` on track `#26241f` = 1.09–1.10:1. Selected quiz chip `#1d1c19` on night `#1e2538` = 1.12:1 (`components/quiz/quiz.css:138`). Shots: `s2-m-dark-settings-study.png`, `s2-d-dark-quiz-setup-seeded.png`.
- **Expected:** Selected is the highest-emphasis state in both themes (lighter face or accent, with edge). Owner picks the rule first, then DESIGN.md is made consistent.

### A3 [P1, rendered] Quiz stage: paper vanishes and tiles lose their edge
- **Current:** In dark the quiz paper and tiles melt into the night stage. Answer tiles have no 3px edge in either theme. Rate buttons and chips also lack it. Key badges fail contrast.
- **Proof:** `--quiz-paper` `#142a2e` on `--night` `#1e2538` = 1.02:1 (`quiz.css:7-15`). `quiz.css:734` resets the border and overrides the base secondary edge; also `:720`, `:127`. Key badge contrast 2.64:1 dark, 4.14:1 light. Shot: `s2-d-dark-quiz-play-question.png`.
- **Expected:** Paper has a visible boundary (at least a clear edge or tone step) against the stage. Answer tiles, rate buttons and chips use the shared pressable edge. Badges reach 4.5:1.

### A4 [P1, rendered] Failed-save toast text fails contrast in dark
- **Current:** White text on the dark destructive red.
- **Proof:** `components/settings/settings.css:98` sets `#fff` on `--destructive` `#f0868a` = 2.48:1.
- **Expected:** Use a token pair that passes 4.5:1 in both themes (for example the on-destructive token), and drop the non-spec shadow at `settings.css:94`.

### A5 [P1, rendered by G2] Boss "Start the fight" CTA fails contrast
- **Current:** Light text on a mid red.
- **Proof:** `#f4f4f0` on `#e2665e` = 3.0:1 at `/express/hsk-1/r01/boss`; detector exit 2.
- **Expected:** At least 4.5:1 (darker fill or darker label), keeping the edge rule.

### A6 [P1, rendered by G2] Quiz glyph art low contrast in dark
- **Current:** `.art-glyph-pick` glyph is hard to read in dark.
- **Proof:** 1.5:1 (`quiz.css:249`); detector exit 2 on `/quiz`.
- **Expected:** Art meets at least 3:1 for large glyphs; the art keeps its paper in dark (related P3 "quiz art loses its paper").

### A7 [P2, rendered] Dark Home night panel and ResultBand blend in
- **Current:** Night panel barely separates from the page. In ResultBand, "Try again" is dark on a dark danger band.
- **Proof:** `.night-panel` `#1e2538` on `#141311` = 1.22:1 (`s2-d-dark-seeded-home.png`). Try again `#1d1c19` on `#3b1e21` = 1.13:1 (`s2-m-dark-result-band-incorrect.png`).
- **Expected:** Panel gets a visible boundary or step; the retry button face is clearly distinct from its band.

### A8 [P2, rendered/static] Faint `--border` still used where an edge is expected in dark
- **Current:** Lesson minimap and BackupStatus rely on `--border`, nearly invisible in dark.
- **Proof:** `--border` 1.33:1 (pass 1, `static-ui.md`).
- **Expected:** Dark border or edge token with a visible contrast.

### A9 [P2, rendered] Level-player items sit on night, not paper
- **Current:** Express level items use the night ground, unlike the boss paper. Tile and input boundaries are weak.
- **Proof:** 1.9–2.3:1 (H1-13).
- **Expected:** Same paper treatment as the boss, or tokens giving at least 3:1 boundaries.

---

## B. Layout, overlap, overflow (desktop and mobile)

### B1 [P1, rendered] Home Ge-chan note covers primary content
- **Current:** The floating "Fun fact" bubble covers content on Home.
- **Proof:** 390×844: covers "Explore lessons", the pronunciation row and the first lesson card. 1280×800: covers the hero night-panel lesson title. Shots: `s2-m-light-seeded-home.png`, `s2-d-light-seeded-home.png`. No overflow on 13 routes.
- **Expected:** The note never covers actionable or hero content. It docks in free space, collapses, or becomes dismissible and stays out of the way. Remove its box-shadow (`express.css:79`, non-spec).

### B2 [P1, rendered] Vocabulary sheet scrolls on short phones; top corners 0px
- **Current:** The mobile sheet scrolls inside itself and has square top corners.
- **Proof:** At 390×667, `components/source/VocabularyList.tsx:48` (`max-h-[85dvh] overflow-auto`, `rounded-none`) has scrollH 828 > clientH 567 (261px clipped). DESIGN.md:1246 forbids scrolling sheets; the spec top radius is 16px.
- **Expected:** Content fits or is paged without an internal scroll; top corners 16px. Sheet z-index is 51, above its overlay (currently 50 equals overlay's 50; Select and Popover also 50).

### B3 [P1, rendered] Desktop `/express/words` sheet spans the sidebar
- **Proof:** `components/express/world/ExpressWorldWords.tsx:516` opens 1270×664 across the sidebar (`s2-d-light-world-words-sheet.png`).
- **Expected:** A desktop dialog or panel sized to its content, not a full-width banner.

### B4 [P1, rendered by G2] 200% text zoom breaks header and bottom nav
- **Proof:** At 390×844 with 32px root, the "EZ Chinese" title collides under the Search and sky toggle; the 5-tab bar wraps onto two rows overlapping cards.
- **Expected:** Header and tab bar tolerate 200% text (wrap or truncate without overlap; tab labels stay single-row).

### B5 [P1, rendered by G2] Bottom tab bar occludes content
- **Proof:** At 390×844 the Writing "Animate | Outline | Review" tabs clip behind the fixed tab bar; long "Not quite" explanations push "Next question" below the fold (`QuizFeedback`). The sticky mobile ResultBand (135px) covers exercise Previous/Next (`s2-m-dark-result-band-incorrect.png`).
- **Expected:** Content padding accounts for the fixed bar; primary action stays reachable without scrolling past the explanation.

### B6 [P2, rendered] Quiz desktop stage about 44px taller than the viewport
- **Proof:** `quiz.css:864` desktop padding override; breaks the "Quiz fit" rule at DESIGN.md:1075 (H1-17).
- **Expected:** One viewport on desktop.

### B7 [P2] Other overlap and clipping (G2, G1)
- Mobile StarChart clips "Moon Archive" at x=0; Express node 15 tucks behind "Lantern Haven" label.
- Select menu overlaps the mobile bottom bar (`s2-m-light-world-words-select-open.png`). Home calligraphy collides with `HanziCells`. Express "Unavailable: Voice setup" row lacks spacing.
- Ge-chan line is clipped to two lines on short phones with no expand (H1-12, needs render). ResultBand spans full desktop width under the 205px rail (H1-37, needs render).
- **Expected:** No collisions at 390 or 1280; no clipped text without an affordance to expand.

### B8 [P2, static] Writing canvas small on phones; section-map focus ring clipped
- **Proof:** `writing.css:8,18,27` fixed chrome constants with 210/240px floors (H2). `LessonMinimap.tsx:17-18,125` unlayered base focus offset beats the utility, clipped by the scroll container.
- **Expected:** Canvas uses the available space; focus ring fully visible.

### B9 [P2, static] Reader pager is not sticky and the last slide is a dead end
- **Proof:** `LessonReader.tsx:51-52,406` normal flow; `:432-436` last slide only offers "Back to lessons".
- **Expected:** Previous and Next reachable on long slides; last slide offers the next lesson.

---

## C. Touch targets, a11y, semantics

### C1 [P1, rendered] Controls under 44px
- **Proof (G1, G2, `pass2/g1/analyze-out.txt`):** Express Filters 36×36; Settings Switch 42×24 (no `<label htmlFor>`); default `[data-segmented]` tabs 40px; quiz chapter chips 40px (44×40); Vocabulary tabs 40px; character picker search input 42px. Pass 1 said the Show-the-pinyin button is 44px (fine).
- **Expected:** All pressables have at least a 44px hit area (padding or pseudo hit area); Switch has a programmatic label.

### C2 [P1, rendered by G2] Locked HSK cards are focusable non-controls
- **Proof:** `components/lessons/LessonCatalog.tsx:199-203` `<li tabIndex={0}>` for HSK 2–6; no role or action.
- **Expected:** Not in the tab order, or exposed as disabled buttons with a clear "locked" name.

### C3 [P1, rendered by G2] Flat heading hierarchy on `/lessons/1`
- **Proof:** Chapter `<h1>` 18px, Part `<h2>` 22px; detector `flat-type-hierarchy` exit 2.
- **Expected:** h1 visually dominates h2. Also add the missing `<h1>` on `PaperPlayer` (`/express/hsk-1/r01/l1` has none).

### C4 [P2] Bubble close button loses Button styling
- **Proof:** `components/ui/bubble.tsx:84-90` spreads `data-slot="bubble-close"` over Button's own (`button.tsx:53-60`), so `[data-slot="button"]` rules never apply.
- **Expected:** Keep `data-slot="button"` (compose a second attribute), get the edge and focus ring.

### C5 [P2, static] Accessible-name issues
- Toggles change their name and set `aria-pressed` ("Studied · undo"): `LessonSection.tsx:125-139`, `SectionRenderer.tsx:117-126`. **Expected:** stable name plus pressed state.
- Study bar "Continue" link hides its text with `aria-hidden` and relies on `title`. **Expected:** a real accessible name.
- Strings bypassing `t()`: `PracticeGoal.tsx:34`, `StrokePractice.tsx:306,323,393`. **Expected:** localised (Indonesian exists).

### C6 [P2] Settings icon looks like the theme toggle
- **Proof:** `components/icons/SettingsIcon.tsx:6-10` six-ray sun beside the Day/Night toggle.
- **Expected:** A distinct gear-like glyph.

### C7 [P2] Focus-ring deviations
- **Proof:** Study-bar focus ring is gold, not focus blue (`layout.css:154,179`); settings back link ring 2px/2px not 3px/4px (`settings.css:30`).
- **Expected:** One shared focus ring.

---

## D. DESIGN.md violations (non-colour)

### D1 [P2, rendered] Express world colours (pinyin/tone colours now INTENDED, see F4; gold names and bordered panels remain)
- **Proof:** `components/express/world/player/world-player.css:36-40` uses `--pinyin-ink` `#c1b1dc`, `--tone-2` `#97bdf0`, `--tone-4` `#d0a7e6`. Also gold speaker names (`ArrivalScene.tsx:63`, `WorldStepContent.tsx:93`), bordered panels (`ScrambleItem.tsx:63`, `HandwritingItem.tsx:230`).
- **Expected:** Tone and pinyin colours from the world-approved warm palette (owner approved hues on 2026-11-18, so check that memo before changing); panels flat per spec.

### D2 [P2, rendered] Radius scale violations
- **Proof:** ChoiceTile and quiz key badges use 16/12px where 8px is specified; boss health bar is pill-shaped (`RevealView.tsx:117-124`); `MemoryOverview.tsx:32` `rounded-full` bar.
- **Expected:** Radius from the 0/16/12/8 scale.

### D3 [P2] Non-spec shadows
- **Proof:** Settings toast (`settings.css:94`), study-bar search halo (`layout.css:151`), Ge-chan note (`express.css:79`).
- **Expected:** Remove (flat static panels per DESIGN.md).

### D4 [P2, rendered] Colour roles
- **Proof:** (REFUTED for the Home/Lessons/Review CTAs: they render paper-white per DESIGN.md:616, see F5.) Cinnabar for stroke streak and writing goal (`StrokePractice.tsx:26`, `PracticeGoal.tsx:52`); writing "Outline" pressed toggle uses solid `--primary` (indigo) next to the primary CTA (`writing.css:24`; `s2-m-light-writing-default.png`).
- **Expected:** Each colour keeps one role per DESIGN.md.

### D5 [P2] Misc off-spec
- 4px listening edge; non-spec 1.3rem literal; off-spec breakpoints; icon-size drift (P3).
- Section gaps conflict (8/16/24px).

---

## E. Product and component design not covered by DESIGN.md

### E1 [P2] Review empty state repeats "review fills itself" three times (DESIGN.md:277)
- **Expected:** One message, one action.

### E2 [P2] Permanent "Device pronunciation · Unavailable" row on Home, Lessons, Review
- **Expected:** Show only when actionable or dismissible; move to Settings.

### E3 [P2] Three different back affordances, no shared page title, Card recipe duplicated in features, hub rows differ from settings rows
- **Expected:** One back component, one page-title style, features use `Card`.

### E4 [P2] Silent save failures in Express
- **Proof:** `PaperPlayer.tsx:108,115,126,155` swallow errors (H1-09).
- **Expected:** Surface a retryable error.

### E5 [P2] Navigation dead ends
- **Proof:** Classic runner "By lesson" back lands on the world planet (H1-11). `ExpressWorldWords.tsx:236` and `ExpressWorldGrammar.tsx:299` Back hard-coded to `/express/hsk-1` (only the error branch; P3). Express Words and Grammar leave the night world for paper chrome with an invisible ghost "Reveal check" label; mobile horizontal strips have no scroll cue.
- **Expected:** Back returns to the origin; consistent chrome.

### E6 [P2] Two quiz tabs overwrite one saved run (`lib/.../use-quiz-session.ts:65`)
- **Expected:** Detect a second tab or key the run.

### E7 [P2] Quiz celebratory motion not gated by "Celebrations off"
- **Expected:** Respect the setting and reduced motion.

### E8 [P2, static] Offline page action goes to `/`, which is not precached
- **Proof:** `app/offline/page.tsx:12`, `next.config.ts:29-38`.
- **Expected:** Verify offline; precache the target or link to a cached route.

### E9 [P2] Appendix page ignores reading preferences (hide-pinyin, large text): `app/appendices/[appendixId]/page.tsx:28`
### E10 [P3] Copy: error page says "textbook files" (`error.tsx:9`); writing "Review" label collides with the Review area; appendix title Chinese-only with English in a paragraph and a permanent "complete" notice; "Region {order}" fallback label.

---

## F. DESIGN.md contradictions to resolve first (owner decision)
- DESIGN.md:751 vs 262/582/610/1234; 588 vs 329/610; 309 vs 751; 1036–1038 vs 1041–1047.
- Two selection rules conflict (see A2); no dark-edge rule (A1).
- Fixing code before the doc is settled will bake in one reading.

### Owner decisions (2026-11-18)
1. **Dark edge (A1): decided, option A.** Dark edges become visible (target about 1.5:1 or more). A darker edge on `#1d1c19` tops out near 1.2:1, so in dark the edge must be lighter than the face, or the faces lifted. Rule written into DESIGN.md (Dark theme bullet, 'Dark pressable edges'). Code tokens still to change.
2. **Selected state (A2): decided.** Selected is the strongest-emphasis state in both themes. Merged in DESIGN.md at The Selection Rule (about line 331): filled `primary` for nav/quiz modes/chapters is the one exception, segmented uses a raised thumb, selected is at least 1.5:1 against idle and never darker in dark. Code still to change.
3. **Quiz dark paper (A3): decided, owner approved 'lift it'; rule written into DESIGN.md (Dark quiz paper). Code token still to change.** Advisor detail: Lift the paper's lightness (same teal hue) to about 1.5:1 against `--night`; no border or 3px edge, because the edge means pressable and the paper is a static panel. Compute the value with `tokens.py` or `contrast.py` (a teal near `#2a474c` is a starting guess). Re-check text on paper at 4.5:1, tile face and edge against the new paper, key badges, glyph art, other `--quiz-paper` users, and that light is untouched.
4. **Blue/purple rule (D1): decided and applied to DESIGN.md.** Banned: blue or purple backgrounds and button fills, meaning the saturated blue-to-purple AI-gradient look. Allowed: blue and purple text such as pinyin and tone colours. Edited lines (approx.) 418, 447 and 1243. So the lilac/blue pinyin and tone colours in D1 are intended; the gold speaker names and bordered panels remain findings.
5. **Gold and cinnabar roles (D4): decided, option (a), applied to DESIGN.md:329 (streak flames added to cinnabar's roles). No code change needed; the D4 cinnabar-flame finding is closed.** Original analysis: (a) keep the streak flames cinnabar and add "streak flames" to cinnabar's roles at DESIGN.md:329; (b) move them to gold. Not applied. Evidence for (a): the streak label (`StrokePractice.tsx:26`, label-size text on paper `#f4f4f0`) is cinnabar 4.43:1, but gold 1.73:1 and gold-deep 2.96:1, both failing 4.5:1; the quiz already uses cinnabar lanterns that relight on a streak (DESIGN.md:989-990, 1010); the Writing rewards paragraph (~1070-1074) does not name the flame's colour. Moving only `PracticeGoal.tsx:52` would show one flame icon in two colours.
   - **Home, Lessons, Review "gold" CTAs: refuted.** Render `pass2/g1/shots/s2-m-light-seeded-home.png` shows a paper-white "Continue learning" button on the night panel, as DESIGN.md:616 specifies (`data-tone="gold"` is only a name). Gold stays correct inside the quiz.

## G. Retracted or refuted (do not fix)
- "Dead primitives"; dialog/sheet `bg-black/50` and button `text-white` are latent only (overridden at `base.css:957-961` and `572-576`).
- World-screen token flip is intended. Show-the-pinyin button is 44px.
- Quiz restore race and timer overlap are not bugs.
- Gold focus ring on quiz answer tiles: refuted (H1), they sit on the stage.
- Tokens with no dark override (gold, gold-deep, glow, header-grid) are intentional.

## H. Suggested fix order
1. Settle F (doc contradictions and the dark-edge and selection rules).
2. A1 and A2 (token-level, fixes most dark flatness at once), then A3, A4, A5, A6.
3. B1, B2, B4, B5 (layout and zoom), then C1 to C3.
4. D and E items grouped per component.
5. Re-run `sweep.mjs`, `states.mjs` and the G1 and G2 scripts to confirm, and run `npm run ui:check`.

## I. Not verified
- Everything tagged static or "needs render" (B8, B9, E8, H1-12, H1-37).
- Express classic runner and word list rendering, lesson reader slides beyond slide 1, keyboard-only pass, touch gestures, provenance page (dev only), tutor (flag off).
- Heuristic sub-scores beyond the G2 totals live in `pass2/g2/g2-audit-critique.md`.
- G2 only reached the Top 10 in chat; confirm exact figures in its report before quoting them.

## J. Repo state
- Working tree: unrelated ` M .gitignore` (adds `skills-lock.json`, not from this audit) and the untracked `docs/ui-audit-18-11-2026/` folder.
- Nothing committed. A commit needs your go-ahead and the commit conventions in `docs/kanban/reference/commit-conventions.md`.
- Scripts in this folder hard-code scratchpad paths and ports 3112, 3121 and 3122; edit before reuse.
