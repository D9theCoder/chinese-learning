# UI audit pass 2, H2: lesson reader, writing, appendices, offline/error

Date: 2026-11-18. Mode: read-only static audit. No source edits, no commits, no git writes, no build, no dev or production server, no browser. Nothing here is verified by render unless marked "rendered". Items marked **static, needs render** are arithmetic or cascade conclusions that a 390px and 1280px render must confirm.

Method notes:
- Read `docs/ui-audit-18-11-2026/handoff.md` first. Items listed there as already covered are excluded: quiz chips, segmented control, tutor, switch, study-bar and settings focus rings, minimap faint border, cinnabar role use, back-link inconsistency, z-index 50, dark edge contrast, the 4px listening edge, and the `text-white` latent button issue.
- Grepped pass-1 detail files (`static-study.md`, `static-ui.md`, `assessA.md`) for the scope files. Overlaps are cross-referenced and not re-raised as new findings.
- Cascade rule used for every size or focus claim: `app/styles/base.css` rules are unlayered and beat Tailwind utilities, which are layered. Winning rules are cited per finding.
- The skill's audit format was followed for structure. Its save step (`audit-storage write`) was not run because this task limits writes to this one report file. The `detect` step was not run because it needs a rendered URL or a browser, and the brief forbids a server.
- Scope note: the brief's `components/reader*` directory does not exist. The reader lives in `components/lessons/` (`LessonReader.tsx`, `LessonReaderHeader.tsx`, `LessonSection.tsx`, `LessonMinimap.tsx`, `SectionRenderer.tsx`). The brief's `app/(routes)` directory does not exist either. Routes are `app/lessons`, `app/appendices`, `app/writing`, `app/offline`, `app/error.tsx`, `app/not-found.tsx`, `app/loading.tsx`.

## Health score (static, this scope only)

| # | Dimension | Score | Key finding |
|---|---|---|---|
| 1 | Accessibility | 3/4 | Toggle buttons change their name and also set `aria-pressed` (H2-01). Several untranslated accessible names (H2-02). Focus rings clipped in two scroll containers (H2-05, H2-06). |
| 2 | Performance | not scored | No render or profiling run. |
| 3 | Theming | 3/4 | Dark tokens are used throughout. Gold icons are correctly on the night panel. Writing guides are decorative at about 1.3:1 in both themes (H2-14). |
| 4 | Responsive | 2/4 | Writing canvas size is driven by fixed pixel chrome constants with floors of 210 and 240px (H2-04). Pager is not sticky (H2-07). Appendix ignores reading preferences. |
| 5 | Implementation integrity | 3/4 | Hard-coded English strings in `t()`-based components (H2-02). Some feature code copies the card recipe (already in pass 1). |

Scores are for the static scope only and are not a whole-app grade.

## Verdict: implementation integrity

The reader and writing surfaces use the shared primitives: `Button`, `Progress`, `StatusMark`, `Seal`, `HanziCells`, `StudyEmpty`, `NightPanel`. Pressable controls take 44px minimum height from `base.css:508-518`. Icon buttons are 44px from `base.css:577-581`. The global `:focus-visible` is a 3px focus-blue outline with 4px offset (`base.css:274-277`). Nothing in scope removes outlines. The implementation is coherent. The defects are mostly naming, copy and layout arithmetic, not visual drift.

Detector: not run (see method notes).

## Positive findings to keep

- `components/lessons/LessonViewControls.tsx` (all): Paged and Full page are a labelled `role="group"` with `aria-pressed`. This is a correct toggle-group pattern.
- `components/lessons/LessonReader.tsx:406-441`: slide navigation is a `<nav aria-label="Slide navigation">`. Progress has a label, and the counter is `aria-live="polite"`.
- `components/lessons/LessonMinimap.tsx:125-131`: each section link has a full accessible name (`"3. Title · Studied"`) and the current section gets `aria-current="location"`.
- `components/writing/CharacterPicker.tsx:166-172`: the picker is a `listbox` with arrow-key navigation, roving `tabIndex`, `aria-setsize` and `aria-posinset`. Icon-only controls carry labels (`CharacterPicker.tsx:314`, `:327`, `:356`, `:368`).
- `components/writing/StrokePractice.tsx:358` and `:365`: feedback switches between `role="alert"` on failure and `role="status"` otherwise. The canvas has `touch-action: none` (`StrokePractice.tsx:29`), which keeps page scroll outside the surface, as the product rule requires.
- Touch targets in scope: every interactive element I checked is at least 44px. Evidence: `base.css:508-518` (min-height 44), `base.css:577-581` (icon buttons 44px), `LessonMinimap.tsx:125` (`w-11 h-11`), `LessonMinimap.tsx:30` (FAB 52px), `CharacterPicker.tsx:354` and `:366` (`size-11`), `writing.css:42` (trigger 44px), `PhoneticContrasts.tsx:75` (`size-[44px]`), `lessons.css:80` and `:218` (44px tiles). The `size="sm"` buttons (32px in the base `h-8`) are overridden to 44px by `base.css:508`, because the unlayered rule sets `height: auto` and `min-height: 44px`.
- `app/offline/page.tsx` is precached by a fallback (`app/sw.ts:37-44`, `next.config.ts:29-38`). A cached offline page exists.
- Retracted during this pass (checked, not a finding): the gold check and star icons in `PracticeGoal.tsx:33` and `:62` are about 1.9:1 on white, but they sit on `NightPanel`, which is a dark cover. On the dark ground they reach 8.9:1 (computed), so they pass.
- Retracted: `NightPanel` defaults to `as="section"` (`components/ui/night-panel.tsx:9`), so `aria-label="Today's writing"` on `PracticeGoal.tsx:29` creates a named region landmark. The label is honoured.
- Retracted: `id="writing-feedback"` (`StrokePractice.tsx:354` and `:364`) appears once per render, because the two branches are exclusive. A duplicate could occur only if two `StrokePractice` instances mount on one page. Not verified; see the ledger.
- Retracted: `aria-label` overriding visible text on the "Review" button (`StrokePractice.tsx:418`) is allowed. The visible text "Review" is contained in the name "Add to writing review", so label-in-name passes. The copy problem is kept as H2-12.

## Findings

Severity: P0 blocks a task. P1 is a WCAG AA violation or a major learner-facing break. P2 is a real defect with a workaround. P3 is polish. Nothing in this scope reached P0 or P1 in static review. Several P2 items should be confirmed by render before a fix.

### H2-01 [P2] Toggle buttons rename themselves and also expose `aria-pressed`

- **Location:** `components/lessons/LessonSection.tsx:125-128` ("Mark studied" / "Studied · undo", `aria-pressed={studied}`). `LessonSection.tsx:136-139` ("Flag for later" / "Remove flag", `aria-pressed={flagged}`). `components/lessons/SectionRenderer.tsx:117-126` (device voice "Play this section (device voice)" / "Stop device voice", `aria-pressed={active}`). `components/lessons/PhoneticContrasts.tsx:63-65` (same pattern with "Play {syllable}" / "Stop {syllable}"). `components/writing/StrokePractice.tsx:393` (`aria-label` "Outline: shown/hidden" plus `aria-pressed`; see H2-02).
- **Category:** Accessibility (ARIA states).
- **Evidence:** A toggle that changes its visible label and also sets `aria-pressed` makes a screen reader announce both the new name and the pressed state. For "Studied · undo", the announcement is "Studied · undo, toggle button, pressed". The phrase "undo" describes the next action, while "pressed" describes the current state. The two signals contradict each other.
- **WCAG:** 4.1.2 Name, Role, Value (AA). Not a hard failure, but the value is ambiguous.
- **Fix:** Choose one pattern per control. Keep a constant name such as "Studied" with `aria-pressed`, or keep the action name and drop `aria-pressed`. For the section voice button, keep the constant name "Play this section (device voice)" and drop `aria-pressed`, or change only the icon. Confirm with a screen-reader pass.

### H2-02 [P2] Accessible names and visible copy bypass `t()`, including on a locale that exists

- **Location:**
  - `components/writing/PracticeGoal.tsx:34`: `` `${summary.goal - summary.today} more to reach today's goal` `` is a raw template, not `t()`. The sibling string on the same line, "Daily goal met", is translated, so the id locale exists.
  - `components/writing/StrokePractice.tsx:393`: `` aria-label={`Outline: ${outline ? "shown" : "hidden"}`} `` is English and not translated.
  - `components/writing/StrokePractice.tsx:323`: `` `Writing surface for ${character}` `` is English in the else branch. The recall branch at `:323` is translated.
  - `components/writing/StrokePractice.tsx:306`: "Stroke interrupted. Continue with stroke N of M; no mistake added." is English and is shown as live feedback.
  - `components/writing/StrokePractice.tsx:129`: the `showOutline` flag is internal and is not user copy; no action.
- **Category:** Implementation integrity, Accessibility, i18n.
- **Evidence:** `lib/i18n/messages.id.json` exists and contains "Daily goal met". An Indonesian-language learner sees a translated first half and an English second half. The writing feedback line is a live region, so the English is announced too.
- **WCAG:** 3.1.2 Language of Parts (AA) when the page language differs, plus 4.1.2 for the outline name.
- **Fix:** Route all five strings through `t()` with parameters, add the keys to `messages.id.json`, and run the existing i18n test. Keep the `Outline` name constant per H2-01.

### H2-03 [P2] Appendix page ignores the learner's reading preferences

- **Location:** `app/appendices/[appendixId]/page.tsx:28` renders `<article className="max-w-225 reader">` with no `readingClasses(...)`. The lesson reader applies those classes at `components/lessons/LessonReader.tsx:368`.
- **Category:** Responsive / reading consistency.
- **Evidence:** `lib/storage/preferences.ts:130-138` returns `hide-pinyin`, `hide-meanings` and `font-large`. A learner who turns off Pinyin or enables the large reading size in the lesson View menu sees the setting disappear on an appendix. The Pinyin switch is documented as a lesson-reader control, so the inconsistency is between two reading surfaces.
- **Fix:** Read `useReadingPreferences()` in the appendix (client boundary) and apply `readingClasses(preferences)`. If appendices are meant to be exempt, say so in DESIGN.md's reader section before the fix.

### H2-04 [P2] Writing canvas size comes from fixed pixel chrome constants and floors, so it stays small on common phones

- **Location:** `components/writing/writing.css:8` (`.sheet-writing > .writing-canvas`, `max-width: min(360px, max(110px, calc(85dvh - 420px)))`). `components/writing/writing.css:18` (`.writing-page .writing-canvas`, `min(360px, max(210px, calc(100dvh - 700px - var(--writing-return-space, 0px))))`). `writing.css:27` (760px+, `max(240px, calc(100dvh - 612px - ...))`). `components/writing/StrokePractice.tsx:29` (`max-w-[min(360px,_calc(100dvh_-_180px))]`).
- **Category:** Responsive / layout.
- **Evidence (static arithmetic):**
  - A 390 by 844 phone: `100dvh - 700 = 144`. The `max(210px, 144)` floor gives **210px**. The 360px cap is never reached, so the canvas is 58% of the 360px design width.
  - A 1280 by 800 desktop: `800 - 612 = 188`. The floor gives **240px**.
  - At 200% browser zoom, CSS viewport height halves (for example 844 becomes 422). `422 - 700` is negative, so the canvas hits the 210px floor while the page chrome (fixed in CSS px) does not shrink. The chrome constants no longer describe the layout.
  - The writing surface is the primary practice target. DESIGN.md:359 specifies a "square canvas capped at (360px)", which implies the canvas fills the available width up to that cap. The 210px and 240px floors cap it well below that on common phones.
- **Cascade:** `writing.css` is imported unlayered after `base.css` (`writing.css:1-2` header), so its `max-width` wins over the layered utility in `StrokePractice.tsx:29`. **Static, needs render** at 390 by 844, 390 by 667 and 1280 by 800.
- **Fix:** Replace the px chrome constants with a measured or flex-based sizing (for example `width: min(360px, 100%)` inside a flex column, `aspect-ratio: 1`), and drop the 210 and 240 floors. If a floor is kept for hit area, make it 44px minimum for the stroke target, not 210px.

### H2-05 [P2] Lesson map (phone) focus ring is clipped by its scroll container

- **Location:** `components/lessons/LessonMinimap.tsx:17-18` (`lessonMapItemsClass`: `p-1 -m-1 ... overflow-y-auto`). `LessonMinimap.tsx:125` (link has `focus-visible:[outline:3px_solid_var(--focus)] focus-visible:[outline-offset:1px]`).
- **Category:** Accessibility (focus visibility) and Responsive.
- **Cascade:** `base.css:274-277` `:focus-visible { outline: 3px solid var(--focus); outline-offset: 4px; }` is **unlayered**. The utility `focus-visible:[outline-offset:1px]` is layered, so the base rule wins on the offset. The ring therefore sits 4px outside the link edge and is 7px total with the 3px outline.
- **Evidence:** The `<ul>` has `p-1` (4px padding) and `overflow-y-auto`, which clips at the padding box. A 7px ring from a link at the grid edge extends 7px and the container shows only 4px, so about 3px of the ring is cut on the outer edges. Only the top-left and bottom-right are at the outer grid edge, but overflow-y auto clips on all four sides.
- **WCAG:** 2.4.7 Focus Visible (AA) is technically met where a ring is visible, but the ring is cut on the outside, which is the kind of clipping that makes it hard to see. **Static, needs render** with keyboard focus on the first and last link.
- **Fix:** Remove the unlayered-conflicting offset utility and set the ring deliberately: `outline-offset: -2px` inside the link, or increase the `ul` padding to `p-2` (8px) so 7px fits. Keep the focus colour `--focus`.

### H2-06 [P3] Character picker option ring can be clipped by 1px at the grid edge

- **Location:** `components/writing/CharacterPicker.tsx:33` (grid `pt-0 pb-1.5 px-1.5 ... overflow-y-auto`), so 6px horizontal padding. Options are `Button`s in `CharacterPicker.tsx:188-228`, which inherit the base 4px offset plus the 3px outline (see H2-05 cascade).
- **Category:** Accessibility (focus visibility).
- **Evidence:** The ring is 7px. With 6px padding, the outermost 1px of the ring at the left and right edges is clipped. Top is covered by `pt-0` and the search row above. **Static, needs render.**
- **Fix:** Change `px-1.5` to `px-2` (8px) on the grid, or set the option focus offset to 2px inside its own selector.

### H2-07 [P2] Reader pager is in normal flow, not sticky, so Previous and Next are not in thumb reach on long slides

- **Location:** `components/lessons/LessonReader.tsx:51-52` (`readerPagerClass`, `mt-6 ... rounded-(--radius) bg-card p-4 max-[1099px]:pr-18`). The pager is a `<nav>` rendered after `LessonBody` at `LessonReader.tsx:406`. No `sticky` or `fixed` positioning.
- **Category:** Responsive / Operate (thumb reach).
- **Evidence:** DESIGN.md:373 says "Previous and Next stay in thumb reach". Paged slides are sized so they "rarely need scrolling", but a long vocabulary or dialogue slide can still need scrolling. In that case Next is at the bottom of the slide, out of thumb reach at the top.
- **Fix:** Either make the pager `sticky` at the bottom above the fixed nav (`bottom: calc(var(--chrome-nav) + env(safe-area-inset-bottom))`), or record that the pager is intentionally in flow and that splitting guarantees fit. Verify the `max-[1099px]:pr-18` reservation is still correct once it is sticky.
- **Verification:** **Static, needs render** on a long vocabulary slide at 390 by 844.

### H2-08 [P2] Last slide has no path to the next lesson

- **Location:** `components/lessons/LessonReader.tsx:432-436`: on the last slide the Next button is replaced by `<Link href="/lessons">` labelled "Back to lessons".
- **Category:** Dead end / Operate.
- **Evidence:** The learner finishes lesson N and is sent to the catalogue. There is no "Lesson N+1" action anywhere in the pager. Reaching lesson N+1 needs the catalogue or the minimap, which is not shown on phones at the last slide. The completion moment (Seal and "Studied" state) also has no next step.
- **Fix:** Offer "Next lesson" when `lesson.lesson_number + 1` exists, with "Back to lessons" as the secondary action. Use the existing corpus lookup; do not invent a lesson that is not in the corpus.

### H2-09 [P2] Offline page's only action may target an uncached route

- **Location:** `app/offline/page.tsx:12` (`<a href="/">` "Try the home page"). `next.config.ts:29-38` (`additionalPrecacheEntries` lists `/learn`, `/practice`, `/writing`, `/offline`, `/express`, `/review`, `/settings`, `/vocabulary`). `/` is not in the list.
- **Category:** Dead end / Error handling.
- **Evidence:** The offline fallback itself is precached (`/offline` is in the list), so the page renders. The one action goes to `/`. Whether `/` is cached depends on whether Next's build manifest includes it. That is not provable from static config. The explicit list suggests the authors chose hub routes deliberately and left out `/`.
- **Fix:** Point the action at a precached hub, for example `/learn`, and add the same copy. Also add a "Try again" action that reloads the current route. **Static, needs check:** in DevTools offline, open `/` and confirm it loads from cache.

### H2-10 [P2] Copy on the offline page hedges and mixes concepts

- **Location:** `app/offline/page.tsx:9` ("This page needs a connection. Previously loaded Search and Express responses may still be available in an open app. Your progress, attempts, and review records stay on this device.")
- **Category:** Copy / Clarify.
- **Evidence:** "may still be available in an open app" leaves the learner unsure what to do. The useful fact (progress is local and safe) is at the end of a long sentence. The page also has no mascot, while DESIGN.md:287 lists "error pages" among the mascot placements for `StudyEmpty mascot`. This is a spec deviation, not a bug.
- **Fix:** Lead with the reassurance: "Your progress stays on this device." Then say what works offline in one plain sentence, and add the mascot per DESIGN.md:287. Keep the copy short.

### H2-11 [P3] Appendix page: the English title is a body paragraph, the Chinese title is the only heading, and the complete notice is permanent

- **Location:** `app/appendices/[appendixId]/page.tsx:34-36` (`<h1 lang="zh-Hans">` with Chinese only; `<p>{appendix.title.en}</p>`). `:38-42` (`Alert` variant info for complete appendices, "Complete appendix as recorded in the source.").
- **Category:** Hierarchy / a11y / copy.
- **Evidence:** DESIGN.md:341-348 defines the Headline and Title roles, and DESIGN.md:607 says `HanziCells` is used for the reader title. The lesson reader title does this (`LessonReaderHeader.tsx`), the appendix does not. A screen-reader user gets a Chinese-only heading. The info notice appears on every complete appendix and tells the learner nothing they need.
- **Fix:** Use `HanziCells` for the Chinese heading with the English title as the primary heading text or a sibling line; show the Alert only for `partial`.

### H2-12 [P3] Writing actions: visible "Review" label is ambiguous; stroke pips use radius and state by colour

- **Location:** `components/writing/StrokePractice.tsx:418-422` ("Review" visible, "Add to writing review" name). `components/writing/writing.css:50-58` (`.stroke-pips li` 12px square with `border-radius: var(--radius-control)`, rotated 45°; `data-state="clean"` gold, `retry` warning tint).
- **Category:** Copy / Hierarchy / DESIGN.md.
- **Evidence:** "Review" is also the name of a top-level area (`/review`). A learner who taps "Review" in the writing controls may expect to open the review deck. The action enrols the character. DESIGN.md:1252 says copybook artefacts are `0px` cells and seals; the pips are not cells, so the 12px radius is a spec gap, low risk. The pips' clean and retry states are colour and motion; the pip state is `aria-hidden` and the text feedback carries the state, so the colour is not the only cue (this is also in pass 1 as a P2 for `StrokePractice.tsx:338`).
- **Fix:** Rename the visible label to "Add to review" or "Review this character" so it does not collide with the Review area. For pips, use `border-radius: 0` to match copybook cells, or document the exception in DESIGN.md.

### H2-13 [P3] Error and not-found copy talks about "textbook files" in operator terms

- **Location:** `app/error.tsx:9` ("Check that your textbook files are available, then try again."). `app/not-found.tsx` ("This lesson or item is not in your textbook files.").
- **Category:** Copy / Clarify.
- **Evidence:** The learner does not manage textbook files. The error boundary renders inside `app/layout.tsx`, so the app header and navigation still appear (`app/error.tsx` is inside the layout), so this is not a true dead end. The copy still suggests the learner must fix something on their machine. The error boundary also has no way to report which route failed.
- **Fix:** Use learner copy such as "This page could not be opened. Try again, or go back to lessons." Add a "Back to lessons" link beside "Try again" so the action does not depend on the nav.

### H2-14 [P3] Writing guides are decorative at about 1.3:1 in both themes

- **Location:** `app/styles/base.css:53` and `:184` (`--writing-guide: #dcdcd6` light, `#322f2a` dark). Contrast on `surface` computed: light 1.38:1, dark 1.28:1.
- **Category:** Theming / contrast.
- **Evidence:** DESIGN.md:327 says `rule` and `rule-guide` are decorative print and that anything that must reach 3:1 uses `control-border`. The writing canvas border is `writing-border` (`#807b72` light, 4.2:1 on white; `#888378` dark, about 4.5:1 on surface) and passes. The guide lines are decorative under the spec, so this is an informational finding. At 200% the faint centre guides may be hard to see in dark.
- **Fix:** No change required by spec. If the guide is a stroke reference, the canvas should use a control-strength guide. Otherwise leave as is and confirm in a dark render.

### H2-15 [P3] Mobile minimap previews run on pointer-enter, which touch emulates

- **Location:** `components/lessons/LessonMinimap.tsx:127-133` (`onMouseEnter` and `onFocus` set `previewId`, then `onClick` navigates).
- **Category:** Responsive / touch.
- **Evidence:** On touch devices a tap fires the emulated `mouseenter` before `click`. The preview shows, then the link navigates and closes it (`setPreviewId(null)` on click). The preview therefore flashes and does nothing on phones. The `preview` is only meaningful on hover-capable devices. **Static, needs touch render** (synthesized touch, emulated viewport).
- **Fix:** Show the preview only when `matchMedia("(hover: hover)")` matches, or drop `onMouseEnter` on touch.

### H2-16 [P3] Appendix title and chapter link use `variant="link"` without heading context

- **Location:** `app/appendices/[appendixId]/page.tsx:30-33` (`Button asChild variant="link"` containing `Icon name="back"` plus text).
- **Category:** Consistency (back affordances).
- **Evidence:** The lesson reader back is an icon-only ghost button with `aria-label` (`LessonReaderHeader.tsx:96-99`), the appendix back is a text link. Pass 1 already lists three back affordances, so this is an instance of that finding, not new. Excluded from the count; noted for the fix batch.
- **Fix:** Covered by pass 1's back-affordance item. No separate fix.

### H2-17 [P3] Reader back button uses a negative margin

- **Location:** `components/lessons/LessonReaderHeader.tsx:96` (`className="flex-none -ml-2.5"`).
- **Category:** DESIGN.md Tailwind rules.
- **Evidence:** DESIGN.md:1258 forbids `m--N` negative margins in feature code. `-ml-2.5` is the Tailwind v4 spelling of the same thing. The rule text names the v3-style form, so this may be a spec gap, not a violation. Its purpose is to align the icon's glyph with the title's left edge. A 44px hit area with `-ml` shifts the target 10px left of the grid.
- **Fix:** Either keep it and document the alignment exception, or replace with a grid gap on the parent.

### H2-18 [P3] Lesson title and section heading live regions may double-announce on a slide turn

- **Location:** `components/lessons/LessonReader.tsx:198-204` (`focusTarget` moves focus to the slide wrapper after `requestAnimationFrame`), `:206-222` (`turnToSlide`), `:422` (counter with `aria-live="polite"`).
- **Category:** Accessibility (announcements).
- **Evidence:** On Next, focus moves to the new slide's heading (wrapper has `tabIndex=-1`, `LessonSection.tsx:70`), and the counter updates with "Slide 3 of 9" in a polite region. A screen reader may read the slide name and then the counter. This is probably acceptable (the counter is the only confirmation of position), but it is two announcements for one action.
- **Fix:** Keep the counter as the only announcement and set `aria-live` off on the counter, or keep the live region and drop the programmatic focus move on turns. Needs a screen-reader pass; not a code defect on its own.
- **Verification:** **Static, needs screen-reader check.**

## Focus and keyboard, by component (static)

| Component | Focus order | Focus visibility | Notes |
|---|---|---|---|
| Reader header (`LessonReaderHeader.tsx`) | Back, sound button, View, then SourceDetails (dev only) | Global 3px ring (`base.css:274`) | Good. |
| Paged slide (`LessonReader.tsx:366-405`) | Heading (focus target), section controls, then pager | Global | Good. |
| Pager (`LessonReader.tsx:406-441`) | Progress (not focusable), Previous, Next or Back | Global | Good. |
| Desktop section map (`LessonMinimap.tsx:193-216`) | Map comes after the article in DOM order | Global, not clipped on desktop (padding 16px, `lessons.css:17-25`) | A keyboard user reaches the map after all slide content. Acceptable for paged; note for full-page. |
| Phone section map popover | Trigger, then links in `ul` | Clipped per H2-05 | |
| Writing picker (`CharacterPicker.tsx`) | Search, flagged, lesson filter, then listbox with roving tabIndex | Ring may clip 1px per H2-06 | Arrow keys work. |
| Stroke practice (`StrokePractice.tsx`) | Practice, Animate, Outline, Review, retry | Global | Canvas itself is not focusable; keyboard users cannot draw. This is expected for a pointer surface; confirm the spec allows it (DESIGN.md:1236 "touch handling confined to the canvas"). |

## Touch targets below 44px in scope

None found. Every interactive element in scope resolves to at least 44px. The only sub-44 items are non-interactive:
- `writing.css:54-55` stroke pips, 12px, `aria-hidden`, not interactive.
- `writing.css:77` stroke streak icon, 16px, not interactive.
- `PracticeGoal.tsx:52` cell icons, 18px, not interactive.

## 200% zoom and text scaling (static)

| Location | Risk | Status |
|---|---|---|
| `writing.css:8`, `:18`, `:27`; `StrokePractice.tsx:29` | Fixed px chrome in `calc` | H2-04 |
| `writing.css:42` (`.character-picker-trigger` `height: 44px`, unlayered) | Fixed height beats `base.css:508` `height: auto`. A scaled label that wraps grows past 44px and overflows the control visually; `overflow` is not hidden, so it is overlap, not clipping | **Static, needs render** at 200% |
| `lessons.css:19-20` (desktop map `max-height: calc(100dvh - 48px)`, `overflow-y: auto`) | Scrolls inside its box at 200% | OK |
| `LessonMinimap.tsx:18` (`max-h-[min(244px,_35dvh)] overflow-y-auto`) | Scrolls at 200% | OK, but H2-05 applies |
| `CharacterPicker.tsx:33` (`max-h-80`, row height `max(52px, 2.4rem + 18px)`) | Rem-based row, scales | OK |
| `LessonReader.tsx:51-52` pager | Wraps (`flex-wrap`) | OK, static |
| `reader.css` and `lessons.css` px literals (`lessons.css:132` `1.3rem` already in pass 1) | Covered | Not repeated |

No `overflow: hidden` on a fixed-height container was found in the scope CSS. No `px` `font-size` was found in scope CSS (grep for `font-size: ?[0-9]+px` returned nothing).

## Desktop-only popovers

- `LessonReaderHeader.tsx:42-72` (View popover, `align="end"`): tap-triggered. On a phone, the popover content is `LessonViewControls` (a two-button group) plus two switches. Width is not constrained in the scope CSS; the content is short, so it fits. **Static, needs render** at 390 to check it does not run off the left edge with `align="end"`.
- `LessonMinimap.tsx:20-25` (mobile popover content has `data-[slot=popover-content]:max-w-[calc(100vw_-_32px)]` and `max-h`). Fine.
- `LessonMinimap.tsx:30` (phone FAB, `fixed`, 52px, `bottom: calc(5.5rem + env(...))`). The pager reserves 72px on the right under 1100px (`LessonReader.tsx:52` `max-[1099px]:pr-18`). The reservation covers the pager card only. Section action buttons (`LessonSection.tsx:121-147`) do not reserve space, so the FAB may cover the right end of "Flag for later" on some widths. **Static, needs render** at 390 by 844 when a section is scrolled to its action row.

## Responsive consistency: desktop vs mobile

- Reader two-column layout starts at 1100px (`LessonReader.tsx:49`, `min-[1100px]:grid ... 248px`). DESIGN.md:359 and pass 1 use 1040 and 1100 interchangeably; pass 1 already lists this. Not repeated.
- The "studied" counter shows once on desktop (in the map) and once on phones (in the pager, `LessonReader.tsx:428-431`). This matches DESIGN.md:376. Consistent.
- Appendix has no desktop/mobile split at all, which is H2-03 and H2-11.
- Writing canvas differs between phone (210px floor) and desktop (240px floor) by 30px, which is H2-04.

## Coverage ledger

### Examined (read or grepped; line ranges are what was read)

| File | Read | Notes |
|---|---|---|
| `docs/ui-audit-18-11-2026/handoff.md` | full | |
| `DESIGN.md` | 256-400 (partial: 256-400), 580-650, 731-800, 800-858 (vocabulary and writing), 1078-1100, 1224-1258 | Not read: 400-580, 650-730, 858-1077, 1100-1223 (Tailwind v4 rules at 1163-1223 unread) |
| `PRODUCT.md` | 284-297, 500-505 | Not read: rest |
| `docs/ui-audit-18-11-2026/static-study.md`, `static-ui.md`, `assessA.md` | grep only | Used for dedupe |
| `components/lessons/LessonReader.tsx` | 185-230, 360-460, 474-480 (grep for 60+ lines) | Not read: 1-184, 230-359, 460-473 |
| `components/lessons/LessonReaderHeader.tsx` | 40-140 | Not read: 1-39 |
| `components/lessons/LessonSection.tsx` | 55-151 | Not read: 1-54 |
| `components/lessons/LessonMinimap.tsx` | 1-30, 86-160, grep for 160-236 | Not read: 31-85, 161-236 |
| `components/lessons/SectionRenderer.tsx` | 108-135, 318-334, grep | Not read: 1-107, 136-317, 335-444 (444 lines) |
| `components/lessons/LessonViewControls.tsx` | full | |
| `components/lessons/LessonRow.tsx` | full | |
| `components/lessons/lessons.css` | 1-30, 205-223, grep | Not read: 31-204 |
| `components/lessons/lesson-slides.ts` | 1-44 | Not read: 45-end (slide split logic) |
| `components/lessons/PhoneticContrasts.tsx` | grep only | |
| `components/lessons/LessonCatalog.tsx`, `LessonsHero.tsx`, `ExerciseHeading.tsx`, `LessonBody.tsx`, `LessonSection` (rest), `use-fragment-navigation.ts`, `use-active-section.ts`, `use-lesson-progress.ts`, `use-lesson-resume.ts`, `practise-link.ts` | grep only or not read | Not examined |
| `components/writing/WritingPage.tsx` | 286-322, grep | Not read: rest (lines 1-285, 323-358) |
| `components/writing/CharacterPicker.tsx` | 60-110, 166-200, grep | Not read: 1-59, 111-165, 201-439 |
| `components/writing/StrokePractice.tsx` | 300-428, grep | Not read: 1-299 (canvas setup, quiz state machine) |
| `components/writing/PracticeGoal.tsx` | 20-50 | Not read: rest |
| `components/writing/writing.css` | full | |
| `components/writing/Confetti.tsx`, `StrokePracticeLazy.tsx` | not read | Reduced-motion gating unverified |
| `app/offline/page.tsx` | full | |
| `app/error.tsx`, `app/not-found.tsx` | full | |
| `app/loading.tsx` | full | |
| `app/appendices/[appendixId]/page.tsx` | full | |
| `app/lessons/[lessonNumber]/page.tsx`, `app/lessons/page.tsx`, `app/writing/page.tsx` | not read | Route wrappers unexamined |
| `app/sw.ts` | 14-50 | |
| `next.config.ts` | 27-40 | |
| `app/styles/base.css` | 14-83 (token list via grep), 145-198 (dark token grep), 274-282, 508-591, 1228-1234, 1340 (grep) | Not read: most of the 1502 lines. Not examined: rules for lesson and writing classes beyond the grep hits |
| `app/styles/reader.css` | 1-44 (read 36-44 and grep) | Full read not done |
| `app/styles/tokens.css`, `theme.css`, `ui.css`, `tutor.css` | grep only | Not read |
| `components/ui/button.tsx` | 1-30 | |
| `components/ui/night-panel.tsx` | grep (default `as`) | |
| `lib/storage/preferences.ts` | 130-138 | |
| `lib/i18n/messages.id.json` | existence and one key (grep) | Locale coverage not audited |

### Not examined (remains for pass 3 or a render pass)

- Rendered behaviour of anything in this report, at any viewport. No browser or server was used.
- Lesson reader paged slides beyond the first: slide split logic (`lesson-slides.ts` 45-end), slide content rendering for each section type, and the `LessonBody` component.
- Full-page layout toggle and `use-fragment-navigation.ts` fragment resolution.
- Writing canvas state machine (`StrokePractice.tsx` 1-299), recall (blind) mode, and the `Confetti` reduced-motion gate.
- Character picker popover placement on desktop and the `Select` lesson filter.
- `writing-feedback` duplicate-id question: only one `StrokePractice` per page was assumed; not verified against the vocabulary sheet, which has a `sheet-writing` class.
- Offline precache of `/`: depends on the generated build manifest; not inspected.
- Dark-mode rendering of reader and writing surfaces. Contrast computed from tokens only.
- Appendix content types (`SourceContent`), which the appendix page renders.
- Keyboard path through the whole full-page reader.
- Reduced-motion behaviour of the stroke pip pop and the writing streak keyframes (`writing.css:79`).
- `loading.tsx` is examined, but the route-level loading skeletons for lesson routes are not.
- Express, quiz, review and vocabulary screens: out of scope for this pass.

### Tools and checks not run

- `impeccable detect` (needs a URL or CDP; not run).
- `npm run ui:check`, `npm test`, `npm run lint`, `npm run typecheck`: not run; the brief prohibits build and test-side changes beyond reading.
- Screen-reader and touch emulation: not run.
