# Impeccable UI Enhancement Plan

> **Evidence note:** the screenshots and JSON files this document cites were removed from the repository on 2026-11-10 to reduce its size. They remain in git history at commit `d291546` under `docs/evidence/`; the descriptions below are kept as written.

## Objective

Improve the existing Next.js Chinese learning web application's visual quality, animations, and interactive experience using Impeccable.

Preserve the current design identity, application architecture, learning features, and corpus data. Prioritize mobile browser usability.

## Phase 1: Selective Simplification (`distill`)

**Scope:** Important content-heavy pages only.

- Apply `distill` to the lesson reader, vocabulary details, and character learning pages where necessary.
- Reduce unnecessary visual clutter, redundant controls, and excessive nesting.
- Improve information hierarchy and reading flow.
- Preserve all essential Chinese characters, Pinyin, translations, grammar explanations, and learning controls.
- Do not apply `distill` globally or remove existing functionality.

**Command:** `/impeccable distill`

## Phase 2: Strategic Colors (`colorize`)

**Scope:** Entire application.

- Refine the existing color palette using consistent design tokens.
- Introduce purposeful colors for interactive elements, selected states, learning progress, and feedback.
- Support Chinese tone differentiation through consistent visual indicators.
- Maintain accessible contrast and consistency across light and dark themes where supported.
- You can modify DESIGN.md if you deem the colors used is too monotonous (currently it is very GREEN).

**Command:** `/impeccable colorize`

## Phase 3: Motion Design (`animate`)

**Scope:** Navigation, interactive components, and learning activities.

- Add subtle page and component transitions.
- Animate flashcard flipping, content expansion, tabs, and interactive controls.
- Add appropriate motion to stroke-order demonstrations and practice feedback without interfering with writing input.
- Use short, natural transitions and avoid excessive animations.
- Respect `prefers-reduced-motion` and minimize unnecessary rendering overhead.

**Command:** `/impeccable animate`

## Phase 4: Interactive Polish (`delight`)

**Scope:** Learning interactions and meaningful user feedback.

- Improve visual feedback for correct and incorrect answers.
- Add subtle completion effects for lessons and exercises.
- Refine hover, focus, pressed, and selection states.
- Make vocabulary review, flashcards, and stroke practice feel responsive.
- Avoid excessive gamification, distracting effects, or decorative animations without a clear purpose.

**Command:** `/impeccable delight`

## Phase 5: Verification

After implementation:

1. Verify that all existing learning features remain functional.
2. Check responsiveness on mobile, tablet, and desktop.
3. Verify that Chinese text, Pinyin, translations, and corpus data remain unchanged.
4. Confirm that animations are smooth, accessible, and performant.
5. Check visual consistency with `DESIGN.md`.
6. Run the existing project's lint, type checks, and relevant tests.
7. Review the final changes for unnecessary code, dependencies, and visual clutter.

## Implementation Rules

- Inspect `PRODUCT.md`, `DESIGN.md`, and relevant source components before making changes.
- Apply each Impeccable command sequentially, targeting specific pages or components as appropriate.
- Reuse existing components, libraries, styling conventions, and design tokens.
- Avoid introducing new dependencies unless necessary.
- Do not modify application logic, API contracts, routing, or corpus schemas.
- Do not create dashboards or unrelated features.
- Keep animations and visual enhancements consistent throughout the application.
- Preserve accessibility and mobile-first functionality.
- Verify each phase before proceeding to the next.

**Expected outcome:** A clean, visually consistent Chinese learning interface with purposeful colors, smooth animations, and polished interactions, while preserving existing educational functionality.

## Implementation and acceptance — 2026-10-16

Implemented sequentially with `token-harbor/glm-5.3-flash:max` workers on
non-overlapping files. The supervising model integrated the phases, exercised
the application, reviewed regressions, and applied the final fixes.

### Delivered

- **`distill`:** removed the reader's redundant inner Card; combined view and
  available reading preferences into a compact toolbar; grouped section actions;
  aligned vocabulary Hanzi, pinyin, and pronunciation in the detail heading;
  consolidated writing's source context and selected-character summary.
  Content, provenance disclosures, flags, practice, and review enrollment remain.
- **`colorize`:** retained teal identity and mint selection while replacing the
  green-heavy canvas and dividers with neutral paper tones. Information, success,
  warning, and errors have separate roles. Printed pinyin uses a shared inline
  renderer that colors existing tone marks without changing text or inferring
  pronunciations. `DESIGN.md` records the tokens. The app remains light-only.
- **`animate`:** added short shared interaction transitions, sheet/overlay
  entry and exit, disclosure/tab feedback, and an explicit 180ms review-answer
  unfold with stationary Hanzi. Reduced motion removes movement and transitions.
  Drawing input and the stroke engine are unchanged.
- **`delight`:** added restrained saved/retry/completion icons and semantic ink.
  Clean handwriting completion is green; completion with mistakes is gold.
  Saved completion still requires the existing successful device write.
  Review ratings retain equal secondary emphasis. Exercises remain ungraded.

### Verification

- `npm run lint` and `npm run typecheck`: passed.
- `npm test`: **180 tests across 26 files passed**, including Unicode pinyin
  fidelity and combining-mark boundaries.
- `npm run build`: passed, including corpus validation with zero errors or
  warnings and matching regenerated indexes.
- `PLAYWRIGHT_PORT=3001 npm run test:e2e`: **30 production-browser tests passed**,
  including 200% text reflow, source order, sheet focus restoration, ungraded
  response persistence, review scheduling, handwriting, and picker navigation.
- `python3 tests/test_lookup.py`: **6 tests passed**.
- Production route sweep: Home, reader, Original source, vocabulary search,
  Express words, Writing, Review, and Settings at **320, 390, 820, and 1440px**:
  no document overflow or JavaScript errors in the 32 combinations.
- All **27 canonical manifest/corpus/schema/generated files** matched their
  before/after SHA-256 values. All **68 rendered lesson-6 pinyin strings** were
  identical before and after.
- Live text contrast: information **7.48:1**, success **7.33:1**, warning
  **6.29:1**, error **7.84:1**; pinyin/tone/supporting inks at least **4.5:1**
  on their checked white, neutral, and mint backgrounds. Control boundaries
  are at least **3.25:1** on the reading ground.

The first browser pass caught enlarged-text vocabulary tabs exceeding the
tablet column. Fieldsets now shrink and tabs wrap; desktop navigation keeps
22px icons and wraps labels instead of shrinking icons away. An incidental
test requiring identical recall-rating colors was removed; equal action
priority and persistence assertions remain. Final review also corrected the
pinyin-test cleanup hook, the catalog's supporting-text color override, and
an obsolete reader heading selector.

### Animation bug and smoothness checks

- Measured production Chromium on desktop and a 390px phone viewport with
  **4× CPU throttling**. Review reveal sampled approximately **16.7ms** frame
  intervals with no long tasks; its Hanzi front never transformed.
- Verified desktop sheet centering without horizontal drift, repeated rapid
  open/Escape cycles without stranded overlays, restored focus, and
  `animation: none`, `transition: 0s`, and identity transforms under reduced
  motion.
- The full **442-option** character picker exposed an expensive initial layout
  hidden behind a near-transparent entrance frame. Offscreen option rendering
  now uses CSS containment, and this dense picker deliberately opens/closes
  without an animation. All options and keyboard/search/filter behavior remain.
  Peak measured main-thread work fell from **839ms** before to **266ms** in the
  final 4× probe; dense setup still incurs measurable work on a throttled CPU.
- A separate compositor capture distinguished CSS motion from main-thread
  sampling gaps: sheet-entry frames progressed mostly at **16–19ms**, with one
  approximately **50ms pre-entry gap**. This is not a claim of perfect frame
  pacing on every device.

Physical Android hardware, real device-speech availability, and forced browser
darkening were not validated. Existing API/routing/persistence logic was not
changed; the source search's pre-existing scoped-selection warning behavior
remains outside this presentation-only change.

### Evidence

Local production captures and measurements are in
`docs/../../evidence/ui-overhaul-2026-10-16/`:
`responsive.json`, `source-integrity.json`, `motion.json`, `compositor.json`,
desktop/tablet/phone screenshots, a 200%-text tablet capture, and the
compositor contact sheet. These are application captures, not generated artwork.
Historical acceptance screenshots overwritten by the existing browser suite
were restored to their pre-run contents.

No dependencies, corpus edits, API contract changes, route changes, learning
record migrations, deployments, or commits were introduced.

### Sentence-category labels — audit follow-up

Source search and Learning now display readable sentence categories:
Classroom expression, Comprehension question, Grammar example, Dialogue text,
and Reading passage. Formatting is restricted to the `sentence_type` metadata
field; source prose, printed pinyin, canonical values, and Original source
presentation remain unchanged.

Verified all five categories against real production search results and
inspected desktop/mobile rendering. Typecheck, the production build/corpus
check, and 20 focused presentation/learning/pronunciation tests passed.
Regression coverage checks the Learning/Original source boundary and ensures
unrelated literal strings containing underscores are not reformatted.

### Audit fixes — sheet lifecycle, reader focus and anchors, picker windowing

Follow-up to the design audit's four P2 findings, fixed on 2026-10-16:

- **Vocabulary sheet exit:** the sheet previously cleared its entry at close,
  so its title, pinyin, and practice links changed while the panel was still
  visible, and the exit used the 110ms fast-control token with no fade. The
  entry is now retained until Radix's presence phase ends (including when
  motion is disabled), and sheets use dedicated `--motion-sheet-enter`
  (240ms) and `--motion-sheet-exit` (180ms) tokens whose keyframes fade the
  panel; the backdrop runs the same schedule so both leave together.
- **Sheet Escape race:** Radix's DismissableLayer attaches its document
  Escape listener in a mount effect after the open commit, so an Escape
  pressed between the row click and that commit was lost and the sheet stayed
  open. `VocabularyList` arms a one-shot capture-phase guard at click time
  that closes through the same state path; `components/ui/sheet.tsx` also
  forwards `onEscapeKeyDown` from the Root for the retained interval.
- **Reader mode focus:** the Learning/Original source controls no longer
  remount between toolbar/non-toolbar positions, so keyboard focus and
  `aria-pressed` state survive a mode switch.
- **Enlarged-text anchors:** the reader measures its sticky toolbar with a
  `ResizeObserver` into `--reader-toolbar-height`, added to each section's
  `scroll-margin-top`, so 200% text at 320px no longer hides jumped-to
  headings under the toolbar.
- **Character picker:** the grid renders whole four-character rows in a
  window around the scroll position (plus the focused row) instead of 442
  buttons. Row height is measured from CSS custom properties through a
  ResizeObserver, the list stays positionable via `aria-posinset`/`aria-setsize`,
  and keyboard navigation reaches the entire filtered result.

Verification: typecheck, lint, 182 unit/component tests, the production
build/corpus check, and all 34 production-browser e2e tests passed,
including new regression coverage for exit-content continuity, the
Escape-during-entrance race under reduced and normal motion, mode-control
focus, enlarged-text anchor clearance at 320/390/1440px, and picker keyboard
reach across the full inventory. Live probes (fresh Chromium production
build): the sheet keeps identical text and height through every sampled exit
frame and unmounts on Escape during entrance at both 390px and 1440px; the
picker's open-path long tasks dropped from 266/199ms to none, with total
open-path JS work around 35ms at 4× CPU throttling. `DESIGN.md` records the
sheet tokens and the windowed picker.
