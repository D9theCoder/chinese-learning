# Static audit: quiz, Express world, classic Express (read-only)

Repo: /home/kevin/coding/chinese-learning. Spec: DESIGN.md. Method: grep sweeps plus reads of the CSS and TSX named below. Nothing built, run or rendered. Layout findings are static inference and need a 390px and 1280px render. Severity: P0 blocks learning or breaks the rule the owner rejected, P1 clear spec break on a visible surface, P2 spec deviation or real learner cost, P3 polish or maintainability.

## A. Spec violations

### A1 P2 both viewports, both themes - pinyin and tone text on world screens in blue and lilac
- components/express/world/player/world-player.css:36 `--pinyin-ink: #c1b1dc;`, :38 `--tone-2: #97bdf0;`, :40 `--tone-4: #d0a7e6;` (copied from app/styles/base.css:157-161).
- Rule, DESIGN.md:447 "No blue or purple on any UI surface, no new colour tokens beyond these" and :438 "Our palette only, the same in both app themes" (world text is `on-night` and `on-night-muted`, :438-440).
- Rated P2: tone colours are a documented text role (DESIGN.md:313-314), so this is a tension with the world rules (DESIGN.md:438, :447), not a new colour.

### A2 P2 both viewports, both themes - the boss question paper uses lilac and blue pinyin and tone ink
- components/express/world/player/world-player.css:164 `--pinyin-ink: #62517d;`, :166 `--tone-2: #315e91;`, :168 `--tone-4: #754b8b;` inside `.world-paper` (block starts :150). The `--info-*` blues at :169-170 are declared but no element uses them (checked with grep), so they are dead values, not visible blue.
- Used by PaperPlayer.tsx:226 (`<div className="world-paper grid gap-3 rounded-2xl p-4">`), the boss and level question card.
- Spec wants the question on quiz paper `#fbfaf5` (DESIGN.md:512-513). The block sets `background: var(--background)` (#f4f4f0), not #fbfaf5. P3 for that colour mismatch.

### A3 P2 both viewports, both themes - gold used as text outside scoring and linework
- components/express/world/landing/ArrivalScene.tsx:63 `text-gold` on the speaker name `line.name`.
- components/express/world/player/WorldStepContent.tsx:93 `text-gold` on the speaker `speaker?.name ?? line.castId`.
- components/express/world/player/PaperPlayer.tsx:209 `text-gold` on the notice "This region changed since your last try, so a new paper is ready."
- Rules: DESIGN.md:1252 "or add gold outside scoring, saved-area accent, hub marks and the Express world's linework"; DESIGN.md:444 grid green (`accent`, `leaf`) for "Ge-chan's name". Gold is correct on the score at PaperPlayer.tsx:200.

### A4 P2 both viewports, both themes - a bordered, rounded panel frames world content
- components/express/world/player/items/ScrambleItem.tsx:63 `rounded-(--radius) border border-border bg-surface/70 p-2.5` around the sentence drop slots (the slots are a drop area, not one press target).
- components/express/world/player/items/HandwritingItem.tsx:230 `rounded-(--radius) border border-border bg-surface` around the "Character recorded" status and its rewrite button.
- Rules: DESIGN.md:1243 "no card around content that is not one press target" and "a rounded panel framing the world"; DESIGN.md:481 "no other cards". The status should be a shape or light plus one sentence (DESIGN.md:452).

### A5 P2 both viewports, both themes - boss health bar is a pill, not the square bar specified
- components/express/world/boss/RevealView.tsx:117-124 uses the shared `Progress` with `tone="night"` and `data-health`.
- The track: app/styles/ui.css:259 `border-radius: var(--radius-control);` (12px on a 6px bar, so it renders as a pill); ui.css:274 track `rgb(255 255 255 / 0.16)`.
- Spec: "the boss health bar ... (square, `#2a1416` with a `#8f2a27` border, draining in `cinnabar`)", DESIGN.md:518-520. Checked: no other rule squares the track (`data-health` appears only at world-player.css:206 and RevealView.tsx:123). Only the cinnabar fill (world-player.css:206-207) matches. Rule: DESIGN.md:1251 "use pill shapes on pressable buttons or tiles" and :438 "Our palette only".

### A6 P2 both viewports - "Region 1" label fallback in the Word list (jargon)
- components/express/world/ExpressWorldWords.tsx:334 and :387 `region.title ?? t("Region {order}", { order: region.order })`.
- Rule: DESIGN.md:454 "Never 'Region 1', 'L1' ...". Only applies when `region.title` is missing; confirm the data always supplies titles, or change the fallback.

### A7 P2 both themes - the Ge-chan note (`.fun-fact-note`) has a box-shadow
- components/express/express.css:79 `box-shadow: 0 10px 28px -14px color-mix(in oklab, var(--night) 55%, transparent);`
- Rule: DESIGN.md:582 "There are no box shadows." The note spec (DESIGN.md:759-764) names no shadow. Used by FloatingFunFact (classic Express hub and Home), StudyAidGeChan, and QuizClue (quiz stage). Not on world screens.

### A8 P2 dark theme - night panel gets a 1px outline
- app/styles/ui.css:75 `:root[data-theme="dark"] .night-panel { border: 1px solid var(--night-edge); }`.
- Rule: DESIGN.md:582 "Static cards (`Card`, `NightPanel`, `.quiz-resume`), sheets and dialogs have no outline at all". The spec documents a dark inset highlight for flat sheets (DESIGN.md:582), not a border on NightPanel. NightPanel is used by QuizSetup.tsx (the loadout panel).
- Not flagged: the inset printed frame at ui.css:64-71. DESIGN.md:616 documents "one printed frame inset 6px".

### A9 P2 both viewports - quiz chapter chips under the 44px target
- components/quiz/quiz.css:125 `.quiz-chip[data-slot="button"] { min-height: 40px; }` (with `min-width: 44px` at :124). Rule: DESIGN.md:1233 "Do preserve visible focus, 44px touch targets". Measured, not inferred.
- Not a finding: the "Show the pinyin" button in QuizClue.tsx:78 is `size="sm"` (h-8), but unlayered base.css:508-516 sets `min-height: 44px` on `[data-slot="button"]`, which beats the utility, so it is 44px tall.

### A10 P2 quiz, both themes - celebratory motion ignores "Celebrations off"
- Quiz keyframes are not gated by `data-celebrations`: components/quiz/quiz.css:343-776 (art-*, points-pop, lantern-*, shield-*, reward-burst at :776, seal-stamp, choice-correct at :761, feedback-rise) and :835-849 (finish-burst, finish-rise, finish-smoke). Inline animations in components/quiz/QuizArt.tsx and components/quiz/quiz-classes.ts:54 (listen ripple), :60 (points pop), :78 (reward-burst class).
- The only `data-celebrations` guards in scope are in world art and components/express/express.css. The world art uses `:root:not([data-celebrations="off"])`.
- Spec only says quiz motion stops under reduced motion (DESIGN.md:1016), so this is a gap against the owner's Celebrations setting (SettingsPage hint: "Confetti and icon motion"), not a documented breach. Confetti itself is correct: components/writing/Confetti.tsx:138-139 checks reduced motion and `data-celebrations`.

### A11 P3 quiz setup - box-shadow used as the chip's bottom edge
- components/quiz/quiz.css:138 `.quiz-chip[data-slot="button"][aria-pressed="true"] { ... box-shadow: inset 0 -2px 0 var(--control-edge); }`. Elevation rule (DESIGN.md:582); the spec edge is 3px on pressable cards (DESIGN.md:610).

### A12 P3 quiz - the listen button ring is a box-shadow
- components/quiz/quiz.css:666 `box-shadow: 0 0 0 6px var(--quiz-paper), 0 0 0 7px var(--border);`. The round listen button is documented (DESIGN.md:601), but the ring is not one of the two shadow-like effects the quiz permits (DESIGN.md:1005-1007).

### A13 P3 quiz - picked tile ring is a box-shadow
- components/quiz/quiz-classes.ts:106 `data-[picked=true]:[box-shadow:0_0_0_2px_var(--quiz-gold)]` (quizTileClass). Same reasoning as A13.

### A14 P3 world - stand shadow uses box-shadow and an arbitrary radius
- components/express/world/player/PaperPlayer.tsx:184 `rounded-[50%] ... shadow-[0_0_0_1px_var(--night)]` on the boss ground span.

### A15 P3 world - literal colours and named radii
- components/express/world/player/PaperPlayer.tsx:226 `rounded-2xl` (maps to 16px, DESIGN.md:599 accepts named tokens, but `rounded-(--radius)` is the documented form).
- components/quiz/quiz.css:756 and :758 `color: #ffffff;` on the choice key (not a token; in dark, white on `#5fae92`/`#e2665e` is low contrast, about 2.5 to 3.2:1). Fix: use `var(--primary-foreground)` or a quiz token.
- components/quiz/quiz.css:833 `.finish-burst[data-color="cinnabar"] line { stroke: #e36a5c; }` should use a token.
- Illustration literals in components/quiz/quiz.css:586-589, :623, :636, :844-847 and components/quiz/QuizArt.tsx:25, :141, :145, :149 are art colours; not flagged.

### A16 P3 classic and quiz - tag-like meta text and an uppercase eyebrow
- components/express/world/ExpressWorldGrammar.tsx:98 and :138 append "· English learning aid" to a meta line. Not a pill, so P3.
- components/express/express.css:95-102 `.fun-fact-eyebrow { ... text-transform: uppercase; }`. The eyebrow ban (DESIGN.md:451) applies to world screens only; the note is on the classic hub, Home and quiz clue. P3.

### A17 P3 dark theme - hover tint nearly equals the surface
- app/styles/base.css:177 `--vocabulary-hover: #25231f;` on `--surface: #1d1c19`. Used as the quiz-mode and ticket hover (components/quiz/quiz.css:73-75, :223-225). About 1.1:1 contrast; hover is almost invisible in dark. Quiz setup tiles are reviewed in dark per item 5.

### A18 P3 quiz - first render can animate under reduced motion
- components/quiz/use-prefers-reduced-motion.ts:6 `useState(false)`, set from `matchMedia` only in the effect. QuizStage.tsx:139 `animate={!reduced && clockStarted}` therefore starts for at least one frame when reduced motion is on.

### A19 P2 desktop 1280px - the quiz play stage is taller than one viewport
- components/quiz/quiz.css:562-566 sets `.main-content:has(> .quiz-stage) { padding-top: 0; padding-bottom: var(--chrome-nav, 5rem); }`, and quiz.css:864 (inside `@media (min-width: 760px)`) overrides it with `padding: 20px 36px 24px;`. Same specificity, later rule wins.
- Stage height (components/quiz/quiz-classes.ts:98) is `100dvh - chrome-top - chrome-nav`; on desktop `chrome-nav` is 0 (the bottom nav is `display: none`, layout.css:~86). Static total: 64 (header) + 20 + (100dvh - 64) + 24 = 100dvh + 44px, so the page scrolls by about 44px. The file's own comment at quiz.css:566-567 says "the page itself never scrolls".
- Needs a 1280px render to confirm. Fix: make the desktop padding-top and padding-bottom 0 in the stage rule (or drop the line-864 override for the stage).

### A20 P3 phones - the quiz start bar sits over the bottom navigation
- components/quiz/quiz.css:147 `bottom: calc(68px + env(safe-area-inset-bottom));` is a hard-coded offset. The real nav is `--chrome-nav` (measured, AppShell.tsx:33-40). Its height is at least about 69px: border 1px, padding 8px top, a link `min-height: 48px` (base.css:437-452), and padding 12px bottom (layout.css:47-58). Without a safe-area inset the bar overlaps the nav top by a few pixels. Static inference; confirm at 390px. Fix: `bottom: calc(var(--chrome-nav, 68px))`.

### A21 P3 naming - quiz token used on world screens
- components/express/world/ui/controls.tsx:26 and :29 use `border-quiz-cinnabar-deep` (the world's boss and cinnabar edge). The value (`#8f2a27`, tokens.css:115) matches DESIGN.md:503. Naming only: move to a world token name.

### A22 P3 world - rounded night panel frames the answer replay rows
- components/express/world/boss/RevealView.tsx:137 `<ol ... className="m-0 min-h-36 list-none rounded-2xl bg-night px-4 py-1">` wraps the three played-back answers (rows at :143 are hairline-divided). The panel is not a press target. Rule: DESIGN.md:1243 "no card around content that is not one press target". Fix: drop the panel fill and radius; keep the hairline rows.

## B. Confirmed clean (checked, not findings)

- Floating note on world screens: ExpressPage.tsx:113 mounts FloatingFunFact only on the classic hub; StudyHome.tsx:203 on Home. World paths (`isWorldScreenPath`, lib/express/routes.ts:63-70) never render it. Tutor is disabled on world screens (AppShell.tsx:60, :123). Header is not rendered on world screens (AppShell.tsx:67).
- Word list and Grammar do not get `data-world-screen`: `parseWorldPath` only matches `hsk-N` planets and regions, and `planetSegment` (routes.ts:36) requires `hsk-N`. Word list and Grammar are handled in ExpressPage.tsx:30-31.
- Dark-token guard for world: base.css:143 `:root[data-theme="dark"]:not(:has([data-world-screen]))`. No `prefers-color-scheme` bypass exists (grep). World tokens are the same in both app themes.
- Gradient utilities (`bg-linear-`, `from-`, `via-`, `to-`), named colour utilities (`bg-white`, `blue-`, `purple-`, `violet-`, `indigo-` ...) and `dark:` variants: none in scope, except `dark:border-gold` (quiz-classes.ts:55, documented gold).
- Jargon and tags in world copy: Star chart heading (StarChart.tsx:88) is allowed; no "Command Deck", "Route nodes", "L1", "Telemetry", "NEW WORD" in source or i18n for world screens (`Route nodes` and `Star chart · Planets` exist in lib/i18n/messages.id.json:1138, :1166 but are not referenced in source; dead keys, P3).
- Raised world controls (ui/controls.tsx): 12px (`rounded-(--radius-control)`), 3px edge (`border-b-[3px]`), 1px on press, `#0b1120` night edge (`border-night-control-edge`), 44px minimum (`min-h-11`, `size-11`), focus ring `glow`. Conforms.
- Quiz stage height: quiz.css:562-566 `.main-content:has(> .quiz-stage) { padding-top: 0; padding-bottom: var(--chrome-nav, 5rem) }` (but see A19 for desktop) plus the `h-[calc(100dvh - chrome-top - chrome-nav)]` at quiz-classes.ts:98. Static inference: fits one viewport. `--chrome-top` and `--chrome-nav` are measured in AppShell.tsx:33-40.
- Quiz setup on phones: `grid-auto-columns: 40%` (quiz.css:~27) shows 2.5 tiles. Desktop 1040px loadout grid at quiz.css:176-182.
- Art gating (grep, not per rule): every world art CSS file with animation contains a `data-celebrations` guard, except ge-chan-pose.css, which has no animation (its only mention is a comment). Each guard was not checked line by line.
- Reduced motion: base.css:1445-1462 is a global `*, *:before, *:after { animation: none !important; transition: none !important; }`. Every CSS keyframe and transition in scope is covered. JS motion: QuizStage.tsx:139 (reduced), StarChart.tsx:70-73 (`motionAllowed()`), useReveal.ts, RevealView.tsx:27 comment, HandwritingItem.tsx:116 (matchMedia). Art CSS gated by celebrations (art/*.css).
- Timers cleaned up: QuizClue.tsx:56-60, QuizParts.tsx:80-88, MatchPairsItem.tsx:53-56, useReveal.ts:60-80, StarChart.tsx:40-42. QuizBoards.tsx:33 clears on unmount.
- Boss fight resume exists and is stored: `session.resumed` is set from the saved attempt at lib/express/world/session.ts:209, and read at lib/express/world/session-storage.ts:155. PaperPlayer.tsx:204 and :255 show "Resume". Not a finding.
- Quiz score copy: QuizResults.tsx:55 "Quiz cleared", "Out of lanterns". Clear.

## C. Component design issues outside the spec (added on coordinator request)

Only issues seen in source. None violates DESIGN.md.

### C1 P2 - "Back" on Word list and Grammar is hard-coded to the first planet
- components/express/world/ExpressWorldWords.tsx:236 `back={{ href: "/express/hsk-1", label: t("Back") }}`; components/express/world/ExpressWorldGrammar.tsx:299 same.
- Harm: from any other planet the learner is sent to HSK 1, which is the wrong place (a dead-end feel). Fix: derive the planet from the route or the last visited planet, or use `/express` (the landing) which already resolves the current planet.

### C2 P2 - two tabs of the quiz share one saved run and can overwrite each other
- components/quiz/use-quiz-session.ts:65 writes `db.quizSessions.put({ id: "current", state, ... })` (:65) on every state change; the restore at :27 reads the same `current` row. Nothing identifies the tab. Two open `/quiz/play` tabs (or a refresh after a second tab) make the last writer win, so a learner can lose the run they were on.
- Fix: store a run id in the URL or a per-tab id, and restore only a matching run; or show "this run is open in another tab" when the stored id differs.

### C3 P3 - a second tap while the star-chart zoom runs starts a second navigation
- components/express/world/chart/StarChart.tsx:68-74 `travel()` checks `motionAllowed()` but never checks `traveling`, and overwrites `timer.current` on each call, so an earlier timer is no longer cleared. The current planet stays in the DOM and scales to `scale-[6]` (:155), so it can be tapped again during the 520ms zoom, which can call `router.push("/express")` twice. Static reading only; not reproduced. Fix: return early when `traveling` is true, or set `pointer-events-none` on the stage while `traveling`.

### C4 P3 - quiz key handler has no dependency array and re-binds on every render
- components/quiz/QuizGame.tsx:131-155 `useEffect(() => { ... window.addEventListener("keydown", onKey); return () => remove })` with no deps. Harm: small cost per render and a window-level Enter handler that advances the feedback step whenever focus is on `body` (:149). Fix: add the deps `[answer, next, playWord, dispatch, question, state.phase, state.hidden]` or store the handler in a ref.

### C5 P3 - world choice keyboard path is digits only, no arrow keys
- components/express/world/player/items/ChoiceQuestion.tsx:44-54 `handleKeyDown` answers on keys 1 to N only. Tab reaches every tile (good), but there is no arrow-key move between tiles and no visible hint of the digit keys. Fix: arrow-key roving focus, or show the 1-4 hints on desktop as the quiz does (quiz hides them on touch only).

### C6 P3 - tap during the 650ms wrong-match flash is silently ignored
- components/quiz/QuizBoards.tsx:37 `if (locked || wrong.length || done.includes(id)) return;` and :56 `setTimeout(() => setWrong([]), 650)`. A tap in that window does nothing and gives no feedback. Fix: give a short "wait" state, or let the learner start the next pick as soon as the flash ends (no timer needed; the highlight can fade on its own).

### C7 P3 - clear-all in scramble has no undo
- components/express/world/player/items/ScrambleItem.tsx:48 `function clearAll()` wired to the clear control at :119. One tap removes every placed word. Low harm (words can be re-tapped), but a learner who built most of a sentence loses it. Fix: keep one-step undo, or remove the last word per tap only.

### C8 P3 - huge components mix state, layout and art
- components/express/ExpressLessonRunner.tsx 1038 lines; components/express/world/ExpressWorldWords.tsx 642; components/quiz/QuizArt.tsx 619 (art class strings and keyframe-bound classes in TSX, lines 14-37, plus the illustration JSX); components/quiz/QuizSetup.tsx 489; components/express/world/player/PaperPlayer.tsx 293; components/express/world/player/WorldPlayerRoute.tsx 292. Fix: move art to `components/quiz/art/` (the world pattern), and split the state hook from layout.

### C9 P3 - hover-only quiz art story
- components/quiz/quiz.css:310-333 (`.quiz-mode:is(:hover, :focus-visible, [aria-pressed="true"]) .art-*`). The story plays only on hover, focus or selection. Touch users see the resting picture. The tile name and description carry the meaning, so impact is low; no fix needed unless the owner wants the art to explain the game.

### C10 Not a finding, checked: tap and gesture conflicts
- The quiz setup strip (quiz.css:~27-40) uses `overflow-x: auto` with scroll-snap; the page scrolls vertically. The handwriting canvas sets `touch-action: none` (HandwritingItem.tsx:259, and `.world-writing-surface` in world-player.css:~182). Canvas scroll is isolated as DESIGN.md:1236 requires.

## D. Coverage and limits

- Item 5 (dark theme) is thin: one measured finding (A17, the hover tint), plus the night-panel border (A8). Nothing was rendered, so contrast and flatness are inferred from token values.
- Unread line by line: components/express/ExpressLessonRunner.tsx (1038 lines), components/quiz/QuizQuestion.tsx, components/express/world/region/Trail.tsx (only the class sweep), components/express/world/landing/Landing.tsx (class sweep only), components/express/world/boss/BossStage.tsx (class sweep only), most of components/express/world/boss/RevealView.tsx, and the 55 art files (grep only).
- Fixed-size art (static note, P3): components/express/world/landing/Landing.tsx:102 `left-[-235px] w-[860px]` for the planet horizon. The ground is `overflow-hidden` (Landing.tsx:24), so it should not scroll sideways, but confirm at 390px.
- No render at 390px or 1280px; all layout findings are static inference. A19 is the one with the clearest static arithmetic.

## E. Coverage ledger (for the next pass; skip DONE, start at PARTIAL and NOT DONE)

Status is for this pass only. Nothing was built, run or rendered.

### E1. Audit categories

| # | Category | Status | What is covered | What is left |
|---|----------|--------|-----------------|--------------|
| 1 | Blue or purple, gradients, eyebrows, tags, jargon, app chrome leak | PARTIAL | Grep sweeps for named colour utilities, gradient utilities and `dark:` variants (none in scope). Jargon grep across lib, content, components and app. Chrome leak traced (AppShell, ExpressPage, StudyHome, world routes). Visible world strings listed and judged by eye. Findings A1, A2, A3, A6, A16, C-none. | Word list and Grammar strings only partly read (ExpressWorldWords 236-380, ExpressWorldGrammar 92-100). Landing, Trail, RegionScreen, BossStage, RevealView strings not read. `content/express/` not grepped for jargon. |
| 2 | Hard-coded colours, quiz tokens outside quiz, gold, cinnabar | DONE (grep) / PARTIAL (read) | Per-directory colour-literal sweep of world TSX, express CSS, app/express, app/quiz, quiz TSX and CSS. Quiz-token leakage grep. Gold and cinnabar usage grep in express and world. Findings A1, A2, A3, A15, A21. | Full read of quiz.css 330-555 and 596-655 (art keyframes only grepped). Quiz-stage tokens in quiz-classes.ts 1-109 only grepped. |
| 3 | box-shadow, radii, pills | DONE (grep across scope) | box-shadow and radius grep over all scope files. Findings A7, A11, A12, A13, A14. Confirmed: quiz.css:604 and :776 and quiz-classes.ts:78 are documented shield or reward glows (not flagged). Listen-button round radius documented (DESIGN.md:601). | Not checked: arbitrary `rounded-[...]` in files not in scope. |
| 4 | Responsive fit, 390px and 1280px, safe area, 44px | PARTIAL (static only) | Quiz stage height arithmetic (quiz.css:562-566, :864, quiz-classes.ts:98, AppShell.tsx:33-40). Start-bar overlap (quiz.css:147, layout.css:47-58, base.css:437-452). Phone nav height. Quiz chip 40px (quiz.css:125). Controls.tsx 44px. Landing planet fixed widths (Landing.tsx:102). | No render at any width. Trail, Landing, RegionScreen, BossStage layout not read. Desktop StudyBar not read. |
| 5 | Dark theme, classic hub, Word list, Grammar | PARTIAL (token-level) | base.css dark block (143-211) and the dark-theme overrides. `--vocabulary-hover` contrast. Night-panel border. Quiz paper dark values (quiz.css:7-14). Findings A8, A17. | No render. Classic hub (ExpressCatalogPage, HubTile marks), GrammarIndex, GrammarDetail, Word list and Grammar contrast not read. Item 5 is thin. |
| 6 | Reduced motion and Celebrations off | DONE (CSS and grep) / PARTIAL (per-rule) | base.css:1445-1462 global reset. Every `@keyframes` name in quiz.css listed (343-776, 835-849). express.css fun-fact guards. world art grep for `data-celebrations` (ge-chan-pose.css is the only animation-free file without the attribute). JS motion: QuizStage.tsx:139, StarChart.tsx:70-73, useReveal, HandwritingItem.tsx:116, Confetti.tsx:136-139, use-prefers-reduced-motion.ts. Findings A10, A18. | Per-rule guard check in art CSS (only grep-level). QuizArt.tsx inline animations read only by grep. QuizResults and QuizClue timers read. |

### E2. Files

DONE (read at least the relevant ranges; findings recorded above):
- app/styles/base.css (143-211 dark block; 508-516 button base; 1445-1462 reset)
- app/styles/ui.css (56-80 night panel; 250-280 progress)
- components/express/express.css (full read, 1-157)
- components/express/world/world-chrome.css (full)
- components/express/world/player/world-player.css (full read)
- components/express/world/ui/controls.tsx (full)
- components/quiz/use-quiz-session.ts (full)
- components/quiz/use-prefers-reduced-motion.ts (full)
- lib/express/world/motion.ts (full)
- components/quiz/QuizBoards.tsx (28-60)
- components/quiz/QuizParts.tsx (76-92)
- components/quiz/QuizClue.tsx (50-80)
- components/quiz/QuizGame.tsx (128-156)
- components/express/world/player/items/ChoiceQuestion.tsx (28-54)
- components/express/world/player/items/MatchPairsItem.tsx (48-60, cleanup only)
- components/express/world/player/items/ScrambleItem.tsx (48, 54-66, 119)
- components/express/world/player/items/HandwritingItem.tsx (228-234, 259)
- components/express/world/player/PaperPlayer.tsx (178-188, 204-255 grep, 224-230)
- components/express/world/player/WorldStepContent.tsx (90-95)
- components/express/world/landing/ArrivalScene.tsx (55-64)
- components/express/world/chart/StarChart.tsx (20-80, 81-93 grep)
- components/express/world/boss/useReveal.ts (34-81)
- components/express/world/boss/RevealView.tsx (115-128, 137, 143, 164 grep)
- components/express/ExpressPage.tsx (22-60, 100-120)
- app/express/[[...path]]/page.tsx (23-24, 44-46, 100-144 partial)
- components/layout/AppShell.tsx (30-46, 49-70, 111-123 grep)
- components/layout/layout.css (45-100)
- components/writing/Confetti.tsx (136-139, 151, 174 grep)
- components/quiz/quiz.css (1-100, 100-215, 215-330, 556-572, 655-692, 716-730, 826-889)
- components/quiz/quiz-classes.ts (grep, plus line 98 tail)
- components/quiz/QuizArt.tsx (grep only)
- components/quiz/QuizResults.tsx (grep and copy 55)
- lib/express/routes.ts (36-38, 41-75 partial)
- components/ui/progress.tsx and components/ui/button.tsx (height and class grep)
- DESIGN.md (258-291, 291-333 partial, 394-583 full, 584-603, 731-758 partial, 759-764, 971-1025, 1078-1128 partial, 1224-1258, 616 line)

PARTIAL (started; range-limited):
- components/quiz/quiz.css: 215-330 read; 330-555 NOT read line by line (art keyframe block only grepped); 596-655 NOT read; 692-716 and 730-826 NOT read except the search hits.
- components/quiz/QuizSetup.tsx (grep only: NightPanel import, `bg-card rounded-(--radius)` line 41).
- components/quiz/QuizStage.tsx (line 139 and grep only).
- components/quiz/QuizParts.tsx (76-92 read; rest grep only).
- components/express/world/ExpressWorldWords.tsx (236, 285-380, 387 read; 380-642 NOT read).
- components/express/world/ExpressWorldGrammar.tsx (92-100, 102-200 grep; 200-466 NOT read).
- components/express/world/player/items/*.tsx other than the ones DONE above (NOT read).
- components/express/world/player/WorldPlayerRoute.tsx and LevelPlayer.tsx (grep only).
- components/express/world/landing/Landing.tsx, region/Trail.tsx, region/RegionScreen.tsx, boss/BossStage.tsx (class sweep only).
- components/express/world/landing/Constellation.tsx, ui/Starfield.tsx, ui/Stars.tsx, ui/controls (DONE), world/chart/StarChart.tsx (DONE for 20-80; 81-205 grep only).
- components/express/world/art/** (grep for colour, `data-celebrations`, animation; no per-rule read).
- lib/express/routes.ts (parse logic read; rest not).

NOT DONE (not opened in this pass):
- components/express/ExpressLessonRunner.tsx (1038 lines; only listed in C8 for size)
- components/express/ExpressLessons.tsx, express-shared.tsx, GrammarIndex.tsx, GrammarDetail.tsx, FlaggedMaterial.tsx, MaterialResults.tsx, MaterialSurface.tsx, MaterialToolbar.tsx, CollectionPractice.tsx, StepEngine.tsx, WordGroups.tsx, PaperFind.tsx (only in the Badge and Tab greps), FloatingFunFact.tsx and StudyAidGeChan.tsx (only the mount sites), GeChan.tsx (eyebrow grep only), StudyAidBubbles.tsx, use-express-material.ts, use-resource.ts
- components/quiz/QuizQuestion.tsx (358 lines), QuizSetup.tsx (489 lines, read only by grep), QuizClue.tsx (only 50-80), AddMissedToReview.tsx, quiz-classes.ts (only grep)
- app/quiz/page.tsx, app/quiz/play/page.tsx, app/express/loading.tsx, app/express/[[...path]]/page.tsx (remaining lines)
- components/express/world/ExpressWorldGrammar.tsx (200-466), ExpressWorldWords.tsx (380-642)
- components/express/world/ge-chan/* components, world/ui/Starfield.tsx, Stars.tsx, Constellation.tsx, ArmillaryFrame, the planet and boss art CSS

### E3. Open items to check next pass

- Render the 1280px play page to confirm A19 (desktop stage about 44px taller than one viewport).
- Render the 390px quiz play page for A20 (start bar over the nav).
- Confirm C3 (star-chart double navigation) in a browser before fixing.
- Confirm the Region fallback (A6) is unreachable with current data.
- Read quiz.css 330-555 and 596-655 for any non-art rule that lacks a guard or uses a literal colour.
- Dark theme (category 5) needs a rendered comparison of the classic hub, Word list and Grammar.
