# Assessment A: EZ Chinese design review (PARTIAL, submitted early)

Status: partial. The coordinator asked for submission before the interaction pass finished. No P0 found. Findings below are only what was rendered or read in source. Nothing in the repo was edited, committed, built or restarted. `impeccable detect` was not run.

## Design specificity verdict

The copybook language is specific to this product, not generic. Practice-cell titles ("你好" in ruled squares with a centre guide), the cinnabar seal, the 3px pressable edge, the night cover with a printed inset frame, and the Ge-chan mark are not things an unrelated app would reuse unchanged. Weak spot: outside the Express world, most screens fall back to standard cards and chips, so the "copybook" idea shows on Home and the reader header and then fades on Review, Quiz and Search.

## Provisional heuristic scores (mobile renders only, not final)

| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of status | 3 | Clear active nav and states; Review repeats its status three times |
| 2 | Match real world | 3 | Plain English labels; "Study tip", "Practise this" read naturally |
| 3 | User control and freedom | 3 | Ge-chan note has a close button; the floating note covers content |
| 4 | Consistency | 2 | Quiz chapter selected state and the "Gramm" tab clip break patterns |
| 5 | Error prevention | n/a | Not exercised |
| 6 | Recognition over recall | 3 | Search and Review are self-explanatory |
| 7 | Flexibility and efficiency | n/a | Not exercised on desktop |
| 8 | Aesthetic and minimalist | 3 | Strong palette; redundant copy on Review |
| 9 | Recognise and recover from errors | n/a | Offline and 404 renders not viewed |
| 10 | Help and documentation | 2 | Settings icon is ambiguous with no label on phone |

Not totalled. Heuristics 5, 7 and 9 are unscored because those states were not exercised, so the total cannot be normalised honestly yet.

## Cognitive load (partial, mobile only)

Checklist items that failed on the Review and Home renders: single focus (floating note competes with the lesson list on Home), one statement per status (Review), visual hierarchy (Home note over the section heading). Count so far: 3 failures. Moderate band, pending the desktop pass.

## Emotional journey

Peak: the Express arrival scene (Ge-chan, "So this is Lantern Haven!", paper bubbles, Next in a gold focus ring) is calm and on-brand. Valley: the empty Review screen ("Nothing to review yet" repeated three times), which reads as nothing happening rather than as a first-run path.

## Strengths

1. Home hero: the "你好" practice-cell title with the cinnabar seal, the Kai-style Hanzi and the cream "Start Lesson 1" action make a clear single primary action in both themes. Light and dark keep the same character.
2. Writing practice (390px, both themes) fits in exactly one 844px viewport: progress, pinyin, the drawing canvas and the Animate / Outline / Review set all sit above the nav bar. This meets DESIGN.md "One viewport first" (line 275).
3. Dark theme keeps the warm ink-and-paper temperature (`#141311` ground, cream ink). The lesson "b · p" tiles and the list cards keep visible borders and edges, so they do not go flat.

## Priority issues

**P1. Ge-chan "Study tip" note covers the Home content.** Route `/`, 390px, light and dark. A "FUN FACT · Study tip" popover floats over the "Explore lessons" heading, the device-pronunciation row and the top of the first lesson card, and the Ge-chan sprite sits over the card's lower left corner. The note is open on first load.
- Why: the first screen a learner sees has a heading and a card hidden under a popover.
- Fix: dock the note above the bottom bar or inside the Home flow, and do not open it on first load. Keep the close button.
- Command: `/impeccable layout` (then `/impeccable polish` for the Ge-chan position).
- Spec: DESIGN.md line 287 says one Ge-chan mascot per screen and used sparingly; this is a floating note, not a mascot. The Ge-chan note section (around line 759) was not read, so the docked-note rule is unverified against it.

**P2. Quiz chapter "selected" state loses emphasis in dark.** Route `/quiz`, 390px, dark. The selected chapter chip "1" is near-black on navy, so the selection looks like a hole. In light the same chip is white on navy and reads as selected.
- Why: selection is the one state the learner needs to read at a glance.
- Fix: use the grid-green `accent` fill with a `selected-border` for selected chapter chips, as the selection rule requires.
- Command: `/impeccable polish`.
- Spec: DESIGN.md line 331 "The Selection Rule": grid-green `accent` for selection. The dark chip is a spec violation.

**P2. Review repeats one status three times.** Route `/review`, 390px, light and dark. The hero card says "Nothing to review yet. Study a lesson, or add a chapter from Deck…"; below it "Review fills itself from quiz misses, flags, handwriting mistakes and lessons you study"; then the empty state says "Review fills itself as you study…".
- Why: three statements of one status push the next action down and dilute it.
- Fix: keep the hero's one line and the empty state's action; drop the sparkle paragraph and keep "Turn off" next to the explanation.
- Command: `/impeccable distill`.
- Spec: DESIGN.md line 277: "a status is stated once per screen". Violated.

**P2. Vocabulary filter clips "Grammar".** Route `/vocabulary?q=你`, 390px, both themes. The segmented control "All 50 · Vocabulary 2 · Gramm…" is cut off at the right edge with no fade or scroll cue, so the Grammar tab looks missing.
- Why: a whole content type is hidden at the phone width, which is the default.
- Fix: shorten labels on phone (for example "Words" and "Grammar" with counts moved), or wrap to a second row.
- Command: `/impeccable adapt`.

**P3 and minor observations** (not ranked further):
- Quiz mode carousel, 390px, both themes: the third tile ("Multiple choice") is clipped at the right edge. The horizontal scroll has no visible cue. Fix: add a fade or peek consistent with the tile width.
- Settings header icon, all phone routes: a sun-like glyph sits beside the sky theme switch and is highlighted on `/settings`. Both read as appearance controls. In `components/layout/AppShell.tsx` the Settings link is built from `settingsDestination.icon`; the rendered glyph was not traced to its icon name. Fix: use a gear or sliders icon and keep its label visible on phone. Command: `/impeccable clarify`.
- Lesson reader `/lessons/1`, 390px: the "View" button (top right) and the grid FAB (bottom right) invert between themes (indigo in light, cream in dark). The View button in dark is a near-black tile on the ground with a faint edge. Fix: keep one raised night treatment for both. Minor.
- Writing `/writing`, 390px: "Device pronunciation · Unavailable / Voice setup" appears in dark and not in light on the same route and viewport. The probe may be timing-dependent. Not confirmed.
- Desktop `/review` at 1280x800: the page is 841px tall (41px scroll). Minor.

## Persona red flags

- **First-time Chinese learner on a phone** (`/`, 390px): the open Ge-chan note covers the first lesson list, so they may not see what to tap first. Review's empty state says "study a lesson" without a button to the lesson.
- **Power user on desktop**: not assessed. The 1280px renders were captured but not viewed, and the interaction pass did not run.

## Component UX issues outside the spec

Each line gives component, route, viewport, theme, what is wrong, why it hurts, fix, priority.

- Ge-chan note popover | `/` | 390 | light and dark | floats over the heading, a list row and the first card on load | covers the first screen's content | dock it, closed by default | P1
- Segmented filter (All / Vocabulary / Grammar) | `/vocabulary?q=你` | 390 | light and dark | "Grammar" is clipped with no cue | a whole content type is hidden | shorter phone labels or two rows | P2
- Chapter chips (selected state) | `/quiz` | 390 | dark | selected chip is near-black on navy | selection is unreadable at a glance | accent fill plus selected border | P2
- Empty-state copy | `/review` | 390 | light and dark | the same explanation appears three times | adds reading with no new information | keep one line and the action | P2
- Quiz mode carousel | `/quiz` | 390 | light and dark | third tile clipped at the edge, no scroll cue | the third mode looks unavailable | a peek fade or visible scroll affordance | P3
- Header Settings icon | all phone routes | 390 | light and dark | sun-like glyph reads as a theme control; the theme switch sits beside it | the wrong control is found by accident | gear or sliders icon with visible label | P2
- Lesson View and FAB | `/lessons/1` | 390 | dark | View button near-invisible on ground; FAB inverts | two floating controls disagree | one raised night style | P3
- Device pronunciation row | `/writing` | 390 | light vs dark | row appears in dark only | inconsistent status across themes | confirm probe timing, make it stable | P3

## Coverage ledger

**Read (spec and rubric):**
- DESIGN.md: lines 256-290 (overview, one viewport, brand), 291-332 (colours), 333-352 (type), 353-393 (layout), 394-579 (Express world v2), 580-602 (elevation, shapes), 603-645 (copybook primitives, study flow), 1224-1258 (do's and don'ts).
- DESIGN.md NOT read: 646-1223 (required foundation, iconography, buttons, Ge-chan note at about 759, review deck, settings rows, navigation, vocabulary, audio, AI tutor, Tailwind rules at 1163-1223).
- PRODUCT.md: lines 32-55 (users, purpose), 359-428 (Express world), 429-505 (principles, owner changes, removals, accessibility).
- PRODUCT.md NOT read: 1-31, 56-358 (operating context, capabilities, evidence, Express Learn, connected study, mobile navigation, quiz).
- Rubric: critique-rubric.md lines 1-116 (cognitive load, Nielsen heuristic 1 only) and 463-496 (persona selection). critique.md lines 50-62 and 296-327 (score bands, P0-P3).
- Rubric NOT read: Nielsen anchors for heuristics 2-10 and the persona walk-throughs (lines 117-462).

**Live captures (`http://127.0.0.1:3112`), done by `capture.mjs`:**
- Routes: `/`, `/lessons`, `/lessons/1`, `/express`, `/vocabulary?q=你`, `/writing`, `/review`, `/quiz`, `/settings`, `/offline`, `/zz-missing-page`.
- Viewports: 390x844 (touch, mobile) and 1280x800. Themes: light and dark. 44 screenshots in `.../scratchpad/assessA/` named `{vp}-{theme}-{route}.png`, metadata in `pages.json`.
- No page errors. No horizontal overflow at 390px. Desktop width gap is the scrollbar only.
- Caveat: `/express` captures show the arrival scene because the skip key was wrong at capture time (`express-arrival-seen`). Correct key is `express-arrival-seen:hsk-1` (`components/express/world/landing/ArrivalScene.tsx` line 11). Express landing and world screens need a re-capture.

**Viewed (composed light|dark pairs at 390px, `.../assessA/pairs/m-*.png`):** home, lessons, lesson1, express (arrival only), vocab, writing, review, quiz, settings.

**Created but NOT viewed:**
- Pairs `m-offline.png`, `m-notfound.png`, and all `d-*.png` desktop pairs (`d-home` through `d-notfound`).
- Single 1280px shots generally.

**Interaction pass (`interact.mjs`):**
- Launched in the background, not confirmed finished. Output goes to `.../assessA/interact.log` and `interact.json`, with shots named `{vp}-{theme}-{state}.png`.
- Targets: express landing, vocab sheet (click "你们"), review dialog, lesson View popover, Settings select, quiz tile, classic runner (`/lessons/1?view=source` then "Practise this").
- NOT verified: none of these screenshots has been viewed, and whether each click reached its target is unknown until `interact.log` is read.

**Not inspected at all:** Express world region, level, boss and star-chart screens; classic runner ChoiceTile and ResultBand states; Bubble and Select popovers; offline and 404 renders; desktop layouts in any depth; dark-mode contrast measurements; any component source beyond `AppShell.tsx` header link and `ArrivalScene.tsx` key.
