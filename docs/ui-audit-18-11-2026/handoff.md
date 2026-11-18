# UI audit handoff (2026-11-18, stopped early by the owner)

Status: INCOMPLETE. No edits, no commits (repo on master; an unexplained `.gitignore` edit adding `skills-lock.json` exists and is not from this audit). Server on :3112 stopped; build output in `.next` is fresh from this session.
Everything below is in the scratchpad dir `/tmp/claude-1000/-home-kevin-coding-chinese-learning/fafa14cc-b78f-4ae1-8b23-4264c38cfe26/scratchpad/`. The scratchpad can be cleared, so copy what you want to keep.

## Files
| File | What | State |
|---|---|---|
| findings-measured.md | Orchestrator's rendered measurements + doc contradictions + non-spec UX notes | done |
| static-ui.md (45KB) | components/ui + app/styles + icons.css static audit, section 9 corrections, section 10 coverage ledger | partial |
| static-study.md (26KB) | study features static audit; agent was stopped mid-rewrite, so the file may lack its ledger and the advisor corrections | partial |
| static-play.md (29KB) | quiz + Express static audit, section C non-spec issues, section E ledger | partial |
| assessA.md | Design review (Haiku), coverage ledger included | partial, heuristics not totalled |
| assessB.md | Detector source scan only (37 findings, 6 of 7 warnings false positives) | partial; live-URL detector, contrast, targets, a11y, 200% zoom NOT done |
| sweep.json, states.log, shots/, pairs/, tokens.py, sweep.mjs, states.mjs | Raw evidence and reusable scripts | reusable |

## Already covered (skip next pass)
- Rendered sweep: 13 routes (/, /lessons, /lessons/1, /express, /vocabulary?q=你, /writing, /review, /quiz, /settings, /offline, /practice, /learn, 404) x 390 and 1280 x light and dark. Computed roles (button, card, ListCard, input, night panel, tab) dumped. No overflow anywhere.
- States captured: vocabulary sheet (mobile), Review Deck dialog (both sizes), reader View popover, quiz chip, Settings segmented. NOT captured: desktop vocabulary sheet (selector timed out), mobile Settings (timeout), Select menu, ResultBand, ChoiceTile correct/incorrect, character picker, writing canvas states, seeded learner state (Today strip, seals, status marks, started cards, score tickets).
- Token parity: dark overrides exist for all tokens except gold, gold-deep, glow, header-grid (intentional). Edge/face contrast computed per theme (tokens.py).
- Detector on source: done (see assessB.md). Detector on URLs and overlay: not done.
- `npm run ui:check`: passes.

## Not covered
Express classic runner and Word list/Grammar rendered, Express world level/boss screens, quiz play stage, lesson reader paged slides beyond slide 1, appendices, tutor (flag off), provenance (dev only), 200% text zoom, keyboard-only pass, touch gestures, desktop-only popovers, offline/error pages beyond a glance, heuristics 5/7/9 scoring, DESIGN.md lines 1129-1223 and PRODUCT.md read only partially by agents.

## Findings by priority (consolidated; verify before fixing)
### P1
1. Dark: 3px bottom edge invisible (control/accent/danger/success/area edges 1.04-1.36:1; 299 buttons + 38 ListCards measured 1.17:1). Secondary buttons also use faint `--border` (1.33:1) at base.css:553. Pressables read flat in dark. (measured, static-ui)
2. Dark: selected state inverts/loses emphasis: segmented thumb #1d1c19 on #26241f (1.09:1); quiz chips near-black on night panel (quiz.css:138). Selection rule (DESIGN.md:331) not met in dark. (measured, assessA)
3. Home 390px: Ge-chan fun-fact note opens over "Explore lessons", the pronunciation row and first lesson card. (measured, assessA)
4. Settings failed-save toast: `color:#fff` on dark destructive #f0868a fails contrast (settings.css:98). (static-study, unverified by render)
5. Vocabulary sheet `max-h-[85dvh] overflow-auto` (VocabularyList.tsx:48) scrolls on short phones; DESIGN.md:1246 forbids scrolling sheets. Needs render check. (static-study)
### P2
- Review empty state repeats "review fills itself" three times (DESIGN.md:277). Permanent un-dismissable "Device pronunciation · Unavailable" row on Home, Lessons, Review.
- Mobile bottom sheet top corners 0px vs 16px spec (VocabularyList.tsx:48 `rounded-none`); verify intent.
- Bubble close button loses all `[data-slot="button"]` rules because `data-slot="bubble-close"` is spread over the Button's own (bubble.tsx:84-90, button.tsx:53-60).
- z-index: sheet z-50 equals its overlay; Select/Popover also z-50 (spec says sheet 51).
- Quiz stage desktop padding override makes the page ~44px taller than a viewport (quiz.css:864).
- World screens: lilac/blue pinyin and tone colours (world-player.css:36-40); gold speaker names (ArrivalScene.tsx:63, WorldStepContent.tsx:93); bordered panels (ScrambleItem.tsx:63, HandwritingItem.tsx:230); boss health bar pill-shaped; "Region {order}" fallback; box-shadow on Ge-chan note (express.css:79).
- Settings toast and study-bar search halo are non-spec box-shadows (settings.css:94, layout.css:151); study-bar focus ring is gold not focus blue (layout.css:154,179); settings back link focus ring is 2px/2px not 3px/4px (settings.css:30).
- Gold used for primary CTAs on Home/Lessons/Review (StudyHome.tsx:107,133, LessonsHero); cinnabar used for stroke streak and writing goal (StrokePractice.tsx:26, PracticeGoal.tsx:52).
- Card recipe copied into features instead of `Card`; three different back affordances; no shared page-title style; hub rows vs settings rows differ.
- Deck sheet scrolls (review.css:26-31). Section gap conflicts 8/16/24px. `MemoryOverview.tsx:32` `rounded-full` bar. Writing pressed toggle in indigo (writing.css:24). Faint `border` on lesson minimap and BackupStatus in dark.
- Study bar "Continue" link has aria-hidden text and relies on title; locked HSK level is a focusable div with no role.
- Quiz chapter chips 40px; quiz celebratory motion not gated by "Celebrations off"; Word list/Grammar Back hard-coded to /express/hsk-1 (ExpressWorldWords.tsx:236, ExpressWorldGrammar.tsx:299); two quiz tabs overwrite one saved run (use-quiz-session.ts:65).
- Segmented default 40px, tutor 22px (flag off), Settings switch track 42x24.
- Header Settings icon reads as a sun beside the theme switch (assessA, glyph not traced).
- Listening-edge is 4px (exercises.css:25) vs 3px spec (assessB, real deviation).
### P3
Quiz tile art loses its white paper in dark; warm-vs-cool dark temperature split; search tab strip clips with no scroll cue; quiz carousel clips third tile; reader View/FAB invert between themes; icon size variety; off-spec 479/520/1100px breakpoints; 1.3rem literal (lessons.css:132); `.source-label` uppercase doc/code mismatch; DESIGN.md:751 vs 610 contradiction; star-chart double navigation (unverified); desktop `/review` 41px taller than viewport; `Today` strip "L1 · 你好" unlabelled.

## Doc findings (DESIGN.md contradicts itself)
D1 line 751 (cards never take the pressable edge, link cards get a vocabulary-hover tint) vs 262/582/610/1234. D2 line 588 "top rule" vs 329/610. D3 309 vs 751 on hover tint. D4 1036-1038 vs 1041-1047 on selection. D5 dark spec has no rule for keeping the 3px edge visible. Also bubble z-index 51 vs code.

## Retracted by agents (do not re-raise)
"Dead primitives" (Alert/Checkbox/Field/Label are used). Dialog/sheet `bg-black/50` and Button `text-white` are latent only (overridden at base.css:957-961, 572-576); Badge destructive is unused. World-screen token flip is intended (world-chrome.css:2-6). "Show the pinyin" button is 44px. Quiz-restore race and timer overlap are not bugs. Listen-button ring and night-panel printed frame are documented.

## Next steps
1. Re-run Assessment B properly (agent's execFile dropped stdout on exit code 2; use spawnSync).
2. Render and verify the P1/P2 items above, then fix dark edge tokens first (one token change per surface).
3. Capture the missing states with a seeded IndexedDB (patterns in tests/e2e/mobile-connected-study.spec.ts).
4. Write the final dual-agent critique and audit, save via `critique-storage write` and `audit-storage write`.
