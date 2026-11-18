# UI audit pass 2, H1: Express world, classic runner, Word list and Grammar, quiz play

Date: 2026-11-18. Read-only. No source edits, no build, no server, no browser, no git, no storage writes. Findings come from reading code, the DESIGN.md sections named below, and WCAG contrast computed from token values. Nothing was rendered. Items that need a render are tagged `static, needs render`.

Tags: **NEW** (not in pass 1), **CONFIRMED** (pass-1 item re-checked in code), **DOWNGRADED**, **REFUTED**, **DOC** (a contradiction in DESIGN.md or PRODUCT.md, for the owner). Priorities P0 to P3.

## Path corrections

- Quiz styles: `components/quiz/quiz.css` (there is no `app/styles/quiz.css`). Quiz tokens and classes: `components/quiz/quiz-classes.ts`.
- Classic Express styles: `components/express/express.css`.
- World player styles: `components/express/world/player/world-player.css`. World chrome: `components/express/world/world-chrome.css`.
- ChoiceTile and ResultBand base styles: `app/styles/ui.css` (ChoiceTile 788-858, ResultBand 690-766). Button base: `app/styles/base.css` (secondary edge 533-535 and 553-560).
- `lib/express/world` is data and logic. I read only the parts the UI calls (`session-storage.ts`, `routes.ts`).

## What changed after the advisor review

- DESIGN.md 1026-1128 is now read. It changes H1-02 and H1-03, and its "Quiz fit" rule (line 1075) makes H1-17 a spec violation.
- Quiz answer tiles sit on the stage, not on the paper card. `ChoiceGrid` is a sibling of `QuestionCard` (`components/quiz/QuizGame.tsx:213-257`). H1-04 is refuted for answer tiles.
- `writeProgress(sectionId, true)` toggles studied (`components/express/use-express-lesson-progress.ts:20-30`). H1-08 is lowered to P3.
- `loadNodeAndSession` and `loadOrStartPaperSession` catch their own failures (`lib/express/world/session-storage.ts:117-122`, `:150`). H1-10 is downgraded.
- ResultBand is now read and gets its own finding (H1-37). The level player is now read and gets H1-13 in full.
- The Impeccable audit reference was loaded and applied (see the last section). The detector was not run.

## Top 10

1. **P1** Quiz answer tiles have no 3px bottom edge in either theme. `quiz.css:734` (`border: 1.5px solid transparent`) overrides the base secondary edge (H1-01).
2. **P1** Dark quiz boundary: paper tiles and the question card sit on the night stage at 1.02:1. The paper is a documented override, but the boundary rule is not met (H1-02).
3. **P1** Dark quiz selected chip is near-black on the night panel, 1.12:1. Two DESIGN rules on selection conflict, and the code matches neither (H1-03, DOC).
4. **P2** The quiz play stage is about 44px taller than one viewport on desktop. DESIGN.md:1075 says the stage must fit (H1-17).
5. **P2** Quiz rate buttons and chips have no 3px edge (`quiz.css:720`, `:127`) (H1-05).
6. **P2** Level-player items sit on the night ground, not on the quiz paper the boss uses. Tile and input boundaries are 1.9 to 2.3:1, and the frame differs from the boss (H1-13).
7. **P2** Boss and assessment saves swallow errors (`PaperPlayer.tsx:108,115,126,155`) (H1-09).
8. **P2** Classic runner's back link says "By lesson" but lands on the world planet (H1-11).
9. **P2** ResultBand spans the full viewport on desktop, under the 205px rail (`ui.css:690-694`) (H1-37, static, needs render).
10. **P2** Ge-chan's line is clipped to two lines on short phones with no way to read the rest (`RegionScreen.tsx:109`) (H1-12, needs render).

## Verification of pass-1 P2 items (requested list)

| Pass-1 item | Result | Evidence |
|---|---|---|
| `world-player.css:36-40` blue and lilac pinyin and tone colours | **CONFIRMED** (P2, DOC tension) | Lines 36-40: `--pinyin-ink #c1b1dc`, `--tone-1 #f39aa8`, `--tone-2 #97bdf0`, `--tone-3 #dcc45f`, `--tone-4 #d0a7e6`. The palette is on `.world-player`, which paints `--night-deep` `#141c2e` (`world-player.css:60`). Contrast on night-deep is 8.1 to 9.8:1, so this is a palette-rule issue, not legibility. `.world-paper` repeats blue and violet at lines 164-168 (`--tone-2 #315e91`, `--tone-4 #754b8b`, 6.4:1 on `#fbfaf5`). DESIGN.md:313-314 makes tone colours a text role, and DESIGN.md:447 bans blue and purple on any world UI surface. The owner needs to settle the conflict. |
| `quiz.css:138` dark selected chip | **CONFIRMED, re-tagged** (H1-03) | The selected chip is `background: var(--surface)`. In dark that is `#1d1c19` on the `--night` panel `#1e2538` (`base.css:192`), 1.12:1. Neither `.quiz-setup` nor `.quiz-loadout` pins `--surface` (`quiz.css:1-20`, `:108-121`). The edge is a 2px inset shadow. |
| `quiz.css:864` desktop stage padding | **CONFIRMED** (H1-17) | `quiz-classes.ts:98` sets the stage height to `100dvh - var(--chrome-top, 76px) - var(--chrome-nav, 5rem)`. On desktop `--chrome-top` is the 64px header published by `AppShell.tsx:39`, and `--chrome-nav` is 0. The override at `quiz.css:864` (`padding: 20px 36px 24px`, inside `@media (min-width: 760px)` at line 863) replaces the 0 top and bottom from `quiz.css:562-566`. Page height = `64 + 20 + (100dvh - 64) + 24 = 100dvh + 44px`. |
| `ScrambleItem.tsx:63` bordered panel | **CONFIRMED** | `rounded-(--radius) border border-border bg-surface/70 p-2.5` frames the sentence drop slots. The slots are a drop area, not one press target. DESIGN.md:1243 and :457 ban a card around content that is not one press target. |
| `express.css:79` Ge-chan note shadow | **CONFIRMED** | `box-shadow: 0 10px 28px -14px color-mix(...)` on `.fun-fact-note`. The same rule sets `border: 1px solid var(--border)` at line 77. DESIGN.md:582 says there are no box shadows. The note floats without a scrim, so the spec allows a 1px hairline and no shadow. Used on Home, the classic hub, the quiz clue and the study aid, not on world screens. |

Other pass-1 items re-checked in code:

- Boss health bar is a pill. **CONFIRMED** (`ui.css:259` track `border-radius: var(--radius-control)`; DESIGN.md:518-520 wants square).
- Quiz chapter chips are 40px high (`quiz.css:125`). **CONFIRMED**, folded into H1-05.
- Quiz celebratory keyframes are not gated by Celebrations off. **CONFIRMED** (H1-16).
- Word list and Grammar error-state Back hard-coded to HSK 1 (pass-1 C1). **DOWNGRADED to P3.** The hard-code is only in the error branch (`ExpressWorldWords.tsx:236`, `ExpressWorldGrammar.tsx:299`). The main header uses the planet (`ExpressWorldWords.tsx:281`, `ExpressWorldGrammar.tsx:343`). Only HSK 1 is published.
- Region "Region {order}" fallback (pass-1 A6). **DOWNGRADED to P3, latent.** `lib/express/world/types.ts:48` allows `title: string | null`, but `content/express/hsk-1` has no null titles. The copy is also in `messages.id.json:1130`.
- Pass-1 C2 (two quiz tabs share one saved run), C5 and C6: carried, not re-verified.

## Findings

Each finding gives priority, tag, file:line, evidence, and a suggested fix. Fixes are suggestions only.

### P1

**H1-01 Quiz answer tiles have no 3px bottom edge in either theme. NEW. static.**
- Answers are `<Button variant="secondary" className="quiz-choice">` (`components/quiz/QuizQuestion.tsx:300-309`), not `ChoiceTile`. Base secondary sets `border-bottom-width: 3px` and `border-bottom-color: var(--control-edge)` (`app/styles/base.css:533-535`, `:553-560`).
- `.quiz-stage .quiz-choice[data-slot="button"]` (`components/quiz/quiz.css:728-737`) sets `border: 1.5px solid transparent` at line 734. That shorthand resets the bottom edge to 1.5px transparent. Specificity (0,3,0) beats the base rule (0,2,0) in the same unlayered cascade.
- DESIGN.md:605-612 and :731-735 require the 3px edge on pressable controls and ChoiceTile. DESIGN.md:1050 ("Single owner per shared pattern") says ChoiceTile is the owned pressable choice and feature CSS may not restyle it. The quiz restyles a plain Button instead.
- Fix: adopt `ChoiceTile` for quiz answers (variant `choice`, states `correct` and `incorrect`, `keyHint` 1 to 4). That brings the 3px edge, the states and the press collapse from `ui.css:788-858`. If the quiz keeps its own class, use `border: 1px solid var(--control-border)` plus `border-bottom: 3px solid var(--control-edge)`, and carry the bottom colour into the correct and wrong states (`quiz.css:755-758`).

**H1-02 Dark quiz paper and night stage differ by 1.02:1, so tile and card boundaries disappear. DOC-backed. static, needs render.**
- The dark quiz paper override is documented: DESIGN.md:1109-1112 (dark theme) says "the quiz overrides its paper and answer tokens". So the colour is sanctioned.
- The unmet rule is the boundary. Paper `#142a2e` (`quiz.css:8`) on the stage `--quiz-night` = `--night` `#1e2538` (`base.css:192`, `quiz-classes.ts:94`) is 1.02:1. Answer tiles also have a transparent border (H1-01). Only hue separates them. Text inside is fine (`#e8e5df` on the paper is 11.9:1). The spec puts control boundaries on `control-border` (DESIGN.md:325).
- Fix: keep the paper tone. Give dark tiles a 1px `--control-border` (dark `#888378` is 4.04:1 on `#1e2538`, computed) plus the 3px edge from H1-01. The question card can keep its paper with no border, because it is not a control.

**H1-03 Dark quiz selected chip is near-black on the night panel. CONFIRMED. DOC (D4) plus code. static.**
- `components/quiz/quiz.css:138`: `.quiz-chip[aria-pressed="true"] { background: var(--surface); color: var(--primary); box-shadow: inset 0 -2px 0 var(--control-edge); }`. Dark `--surface` `#1d1c19` on `#1e2538` is 1.12:1. The selected chip reads as a recessed hole, darker than the unselected 8% white chips.
- The spec gives two rules. DESIGN.md:1036-1038 (Bold unification, 2026-11-03) says quiz modes and chapters use a filled indigo-ink `primary` indicator, with charcoal ink on off-white in dark. DESIGN.md:331 (The Selection Rule) says grid-green `accent` with `selected-border`. The handoff flagged this as D4. The code matches neither.
- Owner decision needed. Under the more specific rule at line 1036, which names quiz chapters: selected chip = `background: var(--primary)`, `color: var(--primary-foreground)`, `border-bottom: 3px solid var(--primary-edge)`. Under the Selection Rule instead: `accent` fill, `selected-border` 1px (dark `#5fb58c` is 6.15:1 on night, computed), `accent-edge` 3px bottom.

### P2

**H1-04 Focus ring on the quiz. REFUTED for answer tiles; one residual at P3.**
- Answer tiles, rate buttons and chips sit on the stage (`QuizGame.tsx:213-257`), not inside `.quiz-paper`. Gold `--quiz-glow` on the night stage is about 11.9:1, so the ring is visible.
- The gold outline is documented: DESIGN.md:991 says `quiz-glow` is "also the stage's focus outline".
- Residual at P3: links inside the feedback paper (`.quiz-paper .quiz-word-text a`, `quiz.css:783`) get the gold ring on `#fbfaf5`, about 1.36:1 (computed). Fix: `outline-color: var(--focus)` inside `.quiz-paper`.

**H1-05 Flat pressables: quiz rate buttons and chips have no 3px edge. NEW. static.**
- Rate buttons, "Still learning" and "I knew it" (`QuizQuestion.tsx:349-355`), are `variant="secondary"` on the stage. `components/quiz/quiz.css:720` `border: 0` removes the base edge.
- Chips: `quiz.css:127` `border: 0`. The selected state uses a 2px inset shadow (`quiz.css:138`), where DESIGN.md:739-741 wants the 3px collapsing edge. Chips are 40px high (`quiz.css:125`), under 44px (pass-1 A9).
- Fix: drop `border: 0`, use the shared secondary edge, make chips 44px.

**H1-06 Dark quiz answer key labels: white on the correct and wrong keys fails. CONFIRMED (pass-1 A15, raised). static.**
- `quiz.css:756` (`color: #ffffff` on `--quiz-correct-border` `#5fae92`, dark, `quiz.css:10`) and `:758` (on `#e2665e`). White on `#5fae92` is 2.64:1 and on `#e2665e` is 3.34:1 (computed). The digits are small text.
- Fix: `color: var(--primary-foreground)` (dark `#141311`: 7.0:1 and 5.6:1, computed).

**H1-07 Light quiz ticket "Best" label is 3.26:1 at micro size. NEW. static.**
- `quiz.css:238` `.quiz-ticket-best { font-size: var(--type-micro) (0.75rem); color: var(--gold-deep) }`. Light `--gold-deep` `#b4872a` (`base.css:81`) is 3.26:1 on white and on `--surface`. Dark uses `--gold` (`quiz.css:237`, 8.9:1), so only light fails.
- Fix: a text-safe light gold for text (`#8a6a1f` is 5.05:1 on white, computed). Keep `--gold-deep` for fills and edges.

**H1-09 Boss and assessment saves swallow errors. NEW. static.**
- `components/express/world/player/PaperPlayer.tsx:108,115,126,155`: `void persistPaperProgress(nextSession).catch(() => {});`. `persistPaperProgress` does not catch internally (`session-storage.ts:163-171`), so a failed write is discarded with no message. The "Could not save progress" copy exists, but only in `ExpressWorldGrammar.tsx:290`.
- Harm: a boss attempt that fails to persist (private mode, quota) looks saved, and a reload then loses it silently.
- Fix: on catch, show a `StudyAlert` above the paper with the existing copy, and keep the attempt in memory.

**H1-11 Classic runner's back link lands on the world planet. NEW. static.**
- `components/express/ExpressLessonRunner.tsx:455`, `:466`, `:619`: `back={{ href: "/express/lessons", label: t("By lesson") }}`.
- In world mode `/express/lessons` (path length 1) redirects to `/express` (`lib/express/routes.ts:171`). The runner is reached from the reader's "Practise this" links (`/express/lessons/N?item=…`), so the natural parent is the reader lesson.
- Fix: back to `/lessons/N` labelled "Lesson N", or to the region when the exercise maps to one.

**H1-12 Ge-chan's line is clipped on short phones. NEW. static, needs render.**
- `components/express/world/region/RegionScreen.tsx:109`: `[@media(max-height:700px)]:line-clamp-2` on the hook. Below 700px tall the line is cut to two lines, with no expand. Text is lost silently.
- Fix: remove the clamp and let the trail absorb the height, or let the page area scroll.

**H1-13 Level player is not the boss frame, and its boundaries are low contrast. NEW. static.**
- DESIGN.md:529 says the level player is the "same frame as the boss fight without the shield". DESIGN.md:514 puts the boss question on quiz paper (`#fbfaf5`, 16px) with Ge-chan beside it.
- Code: the boss and assessment wrap the item in `.world-paper` (`PaperPlayer.tsx:226`). The level player does not. Its items render through `WorldStepContent.tsx:165` onto the night ground.
- Boundaries on that ground: `ChoiceTile` background `--surface` `#1f2a44` with `border: 1px solid var(--control-border)` (`ui.css:791-795`), and world `--control-border` `#4a5470` (`world-player.css:16`). That border is 2.26:1 against `night-deep` (computed). The typed-pinyin `Input` uses the same token (`world-player.css:82-85`), 1.90:1 against its `#1f2a44` field. WCAG 1.4.11 needs 3:1.
- Fix: put level items on a paper wrapper like the boss, which fixes both frame and contrast. Or give the night ground a boundary token of about `#7d8499` (3.8:1 on `#1f2a44`, computed).

**H1-14 Non-spec panels and shadows on world screens. CONFIRMED (pass-1 A4, A7, A22). static.**
- `ScrambleItem.tsx:63` (bordered translucent well around drop slots). `HandwritingItem.tsx:230` (bordered `rounded-(--radius)` around "Character recorded"). `RevealView.tsx:137` (`rounded-2xl bg-night` around the replayed answers, not a press target). `express.css:79` (shadow on the note).
- Fix: flat rows separated by spacing or hairlines (DESIGN.md:1243, :457).

**H1-15 Boss health bar is a pill. CONFIRMED (pass-1 A5). static.**
- `ui.css:259`: shared `Progress` track `border-radius: var(--radius-control)`, which is 12px on a 6px bar. Used by `RevealView.tsx:117-124`. DESIGN.md:518-520 wants a square bar with a `#8f2a27` border.
- Fix: boss variant `border-radius: var(--radius-cell)` and the 1px border.

**H1-16 Quiz celebratory motion ignores Celebrations off. CONFIRMED (pass-1 A10). static.**
- No `data-celebrations` guard in the `quiz.css` keyframes (343-776, 835-849) or in `QuizArt.tsx`. PRODUCT.md:355 defines the Celebrations setting as Full, Subtle or Off, and DESIGN.md:761 says Off draws nothing.
- Fix: gate the quiz's celebratory keyframes on `:root:not([data-celebrations="off"])`, as the world art does. Reduced motion is already handled by the global reset (`base.css:1445-1462`, pass 1).

**H1-17 Quiz play stage is taller than one viewport on desktop. CONFIRMED (pass-1 A19). static, needs render.**
- See the verification table. DESIGN.md:1075 ("Quiz fit") says the play stage is exactly one viewport tall below the chrome, so the page never scrolls, and only a very short viewport scrolls inside the stage. The current code breaks that rule by about 44px.
- Fix: at `quiz.css:864` use `padding: 0 36px` on the stage, or subtract the padding in `quiz-classes.ts:98`.

**H1-18 World breakpoints do not match the app shell. NEW. static, needs render at 760 to 1023px.**
- The world uses Tailwind `md` (768px) and `lg` (1024px): 19 `md:` and 38 `lg:` uses in `components/express/world`. The shell and quiz use 760px and 1040px (`layout.css:69`, `:187`; `quiz.css:35`, `:172`, `:863`; `AppShell.tsx:67` header `md:min-h-[64px]` at 768).
- At 760 to 1023 the rail is already on (`world-chrome.css:52-53`), but the Constellation's and the trail's desktop layouts switch at 1024 (`Constellation.tsx:55-58`, `Trail.tsx:45-46`).
- Fix: use the app's 760 and 1040 breakpoints for world layouts, and test at 800 and 1000px.

**H1-19 Word list and Grammar detail pages are the classic material surface. NEW, unverified scope. static.**
- The world Word list's "Chapter N" link goes to `/express/words/<book>/<lesson>` (`ExpressWorldWords.tsx:416`). Grammar's "Filter & browse" goes to `/express/grammar/<group>` (`ExpressWorldGrammar.tsx:418`). Both route to `ExpressCatalogPage` and render `MaterialSurface` (`ExpressPage.tsx:22-60`, `MaterialSurface.tsx:36-145`), with `MaterialToolbar`, `PronunciationNotice`, and `GrammarDetail`, whose content sits in a `Card` (`GrammarDetail.tsx:86`).
- DESIGN.md:532-537 says the world Word list and Grammar have no tags, panels, chips or pills. The classic detail pages are not checked against that.
- Fix (next pass): read `MaterialSurface.tsx` and `MaterialToolbar.tsx` in full, and render `/express/grammar/<group>` at 390px and 1280px.

**H1-37 ResultBand spans the full viewport on desktop, under the rail. NEW. static, needs render.**
- `ui.css:690-694`: `position: fixed; left: 0; right: 0; bottom: var(--chrome-nav, 0px); z-index: 30`. From 760px, `--chrome-nav` is 0 and the desktop rail is 205px on the left (`layout.css:74-77`). The band is not offset from the rail, so it covers the rail's bottom. Its `max-width: 900px` inner (`ui.css:712-717`) centres on the viewport, not the content column.
- Used by every world exercise: `ChoiceQuestion.tsx:94`, `ScrambleItem.tsx:127`, `TypedPinyinItem.tsx:67`, `MatchPairsItem.tsx:209`, `HandwritingItem.tsx:285`.
- Fix: from 760px, set `left` to the rail width on world screens, or use the content column's inline start.

### P3

**H1-20 Selected world tile border is 1px, not the spec's 2px `leaf`. NEW. static.**
- DESIGN.md:514: "`ChoiceTile`s (selected = `accent` fill, 2px `leaf` border)". `ui.css:828-833` gives a 1px `--selected-border`, and the world token is `#5fb58c` (`world-player.css:24`), not `leaf` `#3f8f6b`. Deferred mode correctly shows only "selected" before the end (`ChoiceQuestion.tsx:60-71`).
- Fix: owner decides whether the spec or the shared 1px tile wins.

**H1-21 Gold as text outside scoring. CONFIRMED (pass-1 A3). static.**
- `ArrivalScene.tsx:63`, `WorldStepContent.tsx:93` (speaker names in `text-gold`), `PaperPlayer.tsx:209` (notice). `PaperPlayer.tsx:200` (best score) is scoring and fine.
- Fix: speaker names in grid-green `accent` (DESIGN.md:445); the notice in `on-night`.

**H1-08 Toggle-style labels with `aria-pressed`. NEW, lowered to P3. static.**
- Play or stop the word: `QuizQuestion.tsx:244-248`. Flag: `ExpressWorldWords.tsx:478-479` ("Flag" and "Unflag" plus `aria-pressed`). Include optional: `ExpressLessonRunner.tsx:671-676`. Mark section studied: `:686-694` and `:729-736`. Dialogue speaker: `WorldStepContent.tsx:99-101` uses `aria-pressed={playing}` with a label that flips between "Stop the word" and "Play line N".
- The studied control is a real toggle: `writeProgress(section, true)` toggles studied (`use-express-lesson-progress.ts:20-30`), so it can be undone. The issue is that the name changes while `aria-pressed` also changes, so the state is announced twice and the meaning shifts.
- Fix: one constant name with `aria-pressed`, or a plain button plus a status line. For the dialogue speaker use "Play line N" / "Stop line N", not "Stop the word".

**H1-10 Loading state has no exit, and the outer chains have no `.catch`. DOWNGRADED from dead end. static.**
- The loaders catch their own failures: `loadNodeAndSession` catches each read (`session-storage.ts:117-122`), and `loadOrStartPaperSession` catches the save (`:150`).
- Still true: the outer `.then` at `WorldPlayerRoute.tsx:87-101` and `:127-142` has no `.catch`, so a throw inside `createPaperSession` would leave the skeleton forever. The loading branch (`:225-233`) has no close or back control. The bottom navigation is the only exit on phones, and `world-chrome.css` restyles it in its dark form rather than hiding it.
- Fix: add an error state with Back and Retry to the loading branch, and a `.catch` on the outer chains.

**H1-23 Word list and Grammar error-state Back is HSK 1.** DOWNGRADED (see the verification table).

**H1-24 Duplicate "Mark section studied" in the classic runner. NEW.** `ExpressLessonRunner.tsx:686-694` and `:729-736`. Fix: keep the step-header control.

**H1-25 "Name in source" Badge in the classic runner. NEW, borderline.** `ExpressLessonRunner.tsx:763`. DESIGN.md:596 allows tags for speaker names; DESIGN.md:741-745 says Badge is for counts. Fix: plain small muted text.

**H1-26 World loading and error headers use the app ghost button, not the world back control. NEW.** `WorldPlayerRoute.tsx:162-166`, `:203-207`, `:239-243`. A ghost `Button` with ✕ and "Back to Express Learn", not the raised night control with a chevron (DESIGN.md:435). Fix: `WorldBackButton`.

**H1-27 DOC: boss loss copy.** `RevealView.tsx:84` "Boss not defeated" and the loss line at `:94`. DESIGN.md:517 says "The boss survived". PRODUCT.md uses "Boss not defeated". The owner picks one.

**H1-28 Copy: "practise" against "Practice".** `RevealView.tsx:94` ("what to practise"), `PaperPlayer.tsx:215` ("This is only practice"), `ExpressLessonRunner.tsx:1001` ("Practice characters"). DESIGN.md itself uses "Practise this" (line 378). Pick one.

**H1-29 Copy: toggle label names the action, not the state.** `ExpressWorldGrammar.tsx:245`: "Hide prompt" hides the check. Fix: "Hide check" / "Show check".

**H1-30 Copy: lantern option labels.** `QuizSetup.tsx:458`: "3, strict" and "5, relaxed". Fix: "3 lanterns, strict".

**H1-31 Copy: "Skip" with no object.** `RevealView.tsx:186`. Fix: "Skip to the ending" (DESIGN.md:524 wording).

**H1-32 Hidden scrollbars on scroll stages.** `Trail.tsx:43` and `Constellation.tsx:53` use `[scrollbar-width:none]` on `overflow-y-auto`. No scroll cue on phones. static, needs render.

**H1-33 Constellation names.** Unstarted region names show only on hover or focus (`Constellation.tsx:90`). Touch users never see them. DESIGN.md:451-457 names only the current and last-lit regions, so this matches the comp. Desktop labels are forced left by `lg:` classes (`Constellation.tsx:87`) regardless of the star's x, so a left-hand star's label may overlap its neighbour. static, needs a 1280px render.

**H1-34 Quiz start bar uses a hard-coded 68px offset. CONFIRMED (pass-1 A20).** `quiz.css:147`. Fix: `calc(var(--chrome-nav) + env(safe-area-inset-bottom))`.

**H1-35 Dialogue speaker play button is 24px wide.** `WorldStepContent.tsx:99` uses `size="icon-xs"`, which is `size-6` (`components/ui/button.tsx:28`). The base rule gives 44px min-height (`base.css:516`), not width, so the hit area is 24 by 44. Fix: a 44px hit area with padding, or a 44px cell around the speaker.

**H1-36 Carried from pass 1, not re-verified this pass:** the quiz keyboard model (C5), the 650ms wrong-match lock (C6), two quiz tabs sharing one run (C2).

## Doc contradictions for the owner

- **D4 selection.** DESIGN.md:1036 (quiz modes and chapters use filled `primary`) vs DESIGN.md:331 (Selection Rule: `accent`). The code matches neither (H1-03).
- **Tone colours vs "no blue or purple".** DESIGN.md:313-314 vs :447 (verification table).
- **Boss loss wording.** DESIGN.md:517 vs `RevealView.tsx:84` and PRODUCT.md (H1-27).
- **Selected world tile.** DESIGN.md:514 says 2px `leaf`; the shared tile is 1px (H1-20).
- **Quiz paper in dark.** DESIGN.md:1109-1112 documents the override; its contrast consequence has no rule (H1-02).
- **Word list and Grammar scope.** DESIGN.md:532-537 vs the classic detail pages (H1-19).

## Refuted or not a finding (do not re-raise)

- Answer and rate focus rings on the stage (H1-04). Gold focus on the stage is documented at DESIGN.md:991.
- Quiz stage radial glow and card copybook grids: documented at DESIGN.md:987 and in the card-paper-rule section (H1-22; moved here from P1).
- Storage failures on session reads (pass-1 style concern, H1-10): the loaders catch them internally.
- World continue text at `night-deep/70` (`Landing.tsx:171`): about 6:1 on paper. Fine.
- Star and planet control names: `aria-label` on every control (`Constellation.tsx:74`, `Landing.tsx:110, 122, 126`).
- Icon-only result marks in quiz choices: `IconBase.tsx:21-34` sets `role="img"` when labelled, so they are announced.
- World boss deferred choices reveal no correctness until the end (`ChoiceQuestion.tsx:60-71`, matches DESIGN.md:514).
- World back controls are raised night, 44px, with edge collapsing to 1px (`world/ui/controls.tsx:20-29`).
- Pass-1 C10 (gesture conflicts): no new evidence.

## Impeccable audit lens (`/impeccable audit` reference, read-only)

Scores are 0 to 4 per the audit reference. Based on reading only; the detector was not run.

| # | Dimension | Score | Key finding |
|---|---|---|---|
| 1 | Accessibility | 2 | Quiz answers and rate buttons lose their edge (H1-01, H1-05); level boundaries 1.9 to 2.3:1 (H1-13); toggle-style names (H1-08). |
| 2 | Performance | 3 | No layout thrash found in scope. Quiz motion is long-running in places (H1-16). Not measured. |
| 3 | Theming | 2 | Dark quiz tokens are documented but their boundaries fail (H1-02, H1-03); literal `#ffffff` keys (H1-06); the world palette is intentional but conflicts with DESIGN on tones. |
| 4 | Responsive | 2 | 44px desktop overflow (H1-17); world breakpoints 768/1024 vs 760/1040 (H1-18); ResultBand under the rail (H1-37); 24px speaker hit area (H1-35). |
| 5 | Implementation integrity | 3 | Mostly coherent; several non-spec shadows, panels and pills (H1-14, H1-25). |
| | **Total** | **12/20** | Acceptable; significant work needed on the quiz surface. |

Implementation integrity verdict: the world and quiz each express a coherent system, but the quiz restyles plain Buttons where DESIGN requires the owned ChoiceTile (H1-01). That is the main drift.

Suggested commands for the owner: `/impeccable adapt` for H1-17, H1-18, H1-37; `/impeccable polish` for H1-01, H1-05, H1-06; `/impeccable audit` again after the fixes, with a render.

## Method and limits

- Code and DESIGN/PRODUCT reading. WCAG contrast computed with a short inline Python script (relative luminance; 4.5:1 text, 3:1 non-text). Nothing was saved.
- The Impeccable detector was not run: it needs a built target, and this audit is read-only.
- No build, server, screenshot, test run, IndexedDB, git or working-tree change.
- Not verified: 1280px and 390px renders, the 760 to 1023 band, the 700px phone clip, scroll cues, keyboard-only, 200% zoom.

## COVERAGE LEDGER

### Read this pass (ranges as viewed)

Docs:
- `docs/ui-audit-18-11-2026/handoff.md` (all).
- `docs/ui-audit-18-11-2026/static-play.md` (sections A to E, all).
- `DESIGN.md`: 256-400, 400-580, 580-647, 731-770, 930-1026, 1026-1080, 1078-1128, 1224-1258.
- `PRODUCT.md`: 298-358 (quiz), 359-428 (express world). Line 355 (Celebrations) by grep.
- Impeccable skill: `SKILL.md`, `reference/audit.md` (all). The context loader was run and its output read. `craft-floor.md` was not read, since no UI edit was made.

Styles:
- `components/express/express.css`: 70-90.
- `components/express/world/player/world-player.css`: 1-54, 56-100, 150-200; greps for input and focus.
- `components/express/world/world-chrome.css`: 45-70.
- `components/quiz/quiz.css`: 1-30, 108-175, 556-572, 720-760, 785-792, 855-889; 655-826 and 330-555 by filtered grep for borders, radii, literals and breakpoints.
- `app/styles/base.css`: 16-40 and 143-211 (token grep), 274-280 (focus-visible), 509-541 and 553-575 (button base and secondary edge). 1445-1462 is from pass 1 and was not re-read.
- `app/styles/ui.css`: 75, 259, 690-730 and 754-766 (ResultBand), 788-858 (ChoiceTile).
- `components/layout/layout.css`: 44-84.

World components:
- `landing/Landing.tsx` (all); `landing/Constellation.tsx` (20-126).
- `region/RegionScreen.tsx` (14-116); `region/Trail.tsx` (all).
- `boss/BossStage.tsx` (all). `boss/RevealView.tsx`: grep and ranges 84-94, 109-137, 170-187 (not a full read).
- `player/WorldPlayerRoute.tsx` (all).
- `player/LevelPlayer.tsx` (150-258). `player/PaperPlayer.tsx` (150-293, plus greps).
- `player/WorldStepContent.tsx` (all, 180 lines).
- `player/items/ChoiceQuestion.tsx` (56-108). `TypedPinyinItem.tsx`: import and usage lines only.
- `ui/controls.tsx`: range and grep (not a full read).
- `chart/StarChart.tsx`: grep only.
- `ExpressWorldWords.tsx` (220-250, 279-282, 380-520). `ExpressWorldGrammar.tsx`: grep 200-466; 290-300, 341-344, 418.
- `lib/express/world/types.ts` (44-50). `lib/express/world/session-storage.ts` (40-54, 113-175).

Classic and shared:
- `components/express/ExpressPage.tsx` (22-60).
- `app/express/[[...path]]/page.tsx` (96-110).
- `lib/express/routes.ts` (160-180).
- `components/express/MaterialSurface.tsx` (36-60, 100-145).
- `components/express/GrammarDetail.tsx`: grep only.
- `components/express/ExpressLessonRunner.tsx`: grep, plus 455-466, 527-576, 615-636, 655-700, 720-770, 810-822, 935-960, 1001.
- `components/express/use-express-lesson-progress.ts` (14-44).
- `components/express/ExpressLessons.tsx`: grep only.
- `components/layout/AppShell.tsx` (33-40, 53-67 and 111-123 by grep).

Quiz:
- `components/quiz/QuizQuestion.tsx`: 30-52, 73-104, 240-260, 270-324, 329-358 by range and grep.
- `components/quiz/QuizGame.tsx`: 213-257 range; grep for `ChoiceGrid`.
- `components/quiz/QuizSetup.tsx`: grep; 455-489.
- `components/quiz/quiz-classes.ts`: 18-30, 88-100 by grep.
- `components/quiz/QuizResults.tsx`: grep only.
- `components/icons/IconBase.tsx` (15-40 grep); `components/ui/choice-tile.tsx` (1-20); `components/ui/button.tsx` (9-60 by grep).

Scratchpad: `/tmp/claude-1000/-home-kevin-coding-chinese-learning/b1eb2c44-a5c8-4936-8650-2b1bfde4e810/scratchpad/copy-strings.txt` (236 unique `t("…")` strings).

### Partial (touched, not read through)

- `ExpressLessonRunner.tsx` (1038 lines): only the ranges above.
- `MaterialSurface.tsx`, `MaterialToolbar.tsx`, `MaterialResults.tsx`, `GrammarDetail.tsx`, `GrammarIndex.tsx`, `ExpressLessons.tsx`, `CollectionPractice.tsx`: grep only.
- `QuizSetup.tsx`, `QuizQuestion.tsx`: ranges above, not full.
- `quiz.css` 31-107 and 175-215 only from pass 1; 330-555 and 596-655 by filtered grep only.
- `world-player.css`: 100-150 and 200 to end not read.
- `ExpressWorldWords.tsx` 250-279 and 282-380 (pass 1 read 285-380). `ExpressWorldGrammar.tsx` 92-200 and 466 to end: grep only.
- `ScrambleItem.tsx`, `HandwritingItem.tsx`: pass-1 ranges only.
- `controls.tsx`, `RevealView.tsx`: ranges and grep, not full reads.

### Not examined

- Art folders (`components/express/world/art/**`): pass 1 grep only, not repeated.
- `chart/StarChart.tsx` (81-205), `ui/Starfield.tsx`, `ui/Stars.tsx`, `boss/useReveal.ts`, `landing/ArrivalScene.tsx` (pass 1, 55-64 only), `player/AnswerKeyList.tsx`, `MatchPairsItem.tsx`, `FillBlankItem.tsx`, `MeaningChoiceItem.tsx`, `ReverseChoiceItem.tsx`, `ListenChooseItem.tsx`, `ToneListenItem.tsx`, `WordSpeakButton.tsx`, `WorldItemRenderer.tsx`, `HandwritingItem.tsx` beyond pass 1.
- `express-shared.tsx`, `FlaggedMaterial.tsx`, `StudyAidBubbles.tsx`, `StudyAidGeChan.tsx`, `GeChan.tsx`, `FloatingFunFact.tsx` (only `express.css` was read), `StepEngine.tsx`, `WordGroups.tsx`, `PaperFind.tsx`, `use-express-material.ts`, `use-resource.ts`.
- `QuizStage.tsx`, `QuizParts.tsx`, `QuizClue.tsx`, `QuizBoards.tsx`, `QuizGame.tsx` beyond 213-257, `QuizArt.tsx`, `AddMissedToReview.tsx`, `quiz-classes.ts` beyond the ranges above.
- `lib/express/world/*` except `types.ts` and `session-storage.ts` parts: `landing.ts`, `trail.ts`, `session.ts`, `papers.ts`, `progress.ts`, `scoring.ts`, `items.ts`, `rules.ts`, `sound.ts`, `motion.ts`, `stars.ts`, `planets.json`.
- `PRODUCT.md` 472-500 (owner removals): not read this pass.
- `app/express/**` pages other than `[[...path]]`; `app/quiz/**`; `tutor.css`, `reader.css`, `theme.css`.
- Light-theme quiz tokens beyond those cited.

### Not done (needs render or a live run)

- 390px and 1280px renders of world landing, star chart, region, level, boss, reveal; quiz setup and play in both themes; the classic runner; Word list and Grammar detail pages.
- Computed-style checks for H1-01 and H1-05 (border-bottom width on `.quiz-choice`, `.quiz-rate`, `.quiz-chip`).
- The 760 to 1023px band (H1-18), the 700px phone clip (H1-12), ResultBand under the rail (H1-37).
- Keyboard-only pass, 200% zoom, the Impeccable detector on a built target.
- Pass-1 open items: the 1280px quiz stage render (H1-17), the 390px start bar (H1-34), the C3 star-chart double navigation.
