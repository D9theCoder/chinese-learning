# Mobile navigation acceptance — 2026-11-03

## Delivered behavior

- Phones retain five fixed destinations: Home, Learn, Practice, Review, Search.
- `/learn` offers Textbook lessons and Express Learn; `/practice` offers
  Handwriting and Quiz. Their child routes keep the corresponding mobile tab
  selected, including appendices and the active quiz run.
- Each hub offers continuation from its group's existing saved study destination.
  Existing Home continuation, the Home Quiz shortcut, and Quiz's unfinished-run
  resume remain available. No learner-record schema or study semantics changed.
- Desktop retains Home, Lessons, Express Learn, Writing, Review, then the original
  separator, Vocabulary, Quiz, and Settings, with the original icons and styling.
- The two new static hubs join the existing PWA precache entry pages.
- Quiz's Coming soon tile uses the standard solid border. The dashed lantern
  outline is removed; padlock markup, hover animation rule, and animation
  keyframes match baseline `d82f0c3` exactly.
- DESIGN.md and its preview sidecar document the mobile extension without
  introducing new design tokens.

## Validation

- `npm run lint`: passed, including UI foundation and registry checks.
- `npm run typecheck`: passed; production builds also passed TypeScript checks.
- `npm test`: 37 files, 305 unit/component tests passed, including 17 navigation
  and hub checks for grouped selection, desktop links, and saved-place isolation.
- `npm run build`: passed, including corpus reconciliation and quiz-bank checks.
  Next.js subprocess output required running the build outside the shell sandbox.
- The two new browser tests passed, covering all seven activities, parent-tab
  selection, reload, writing continuation, and desktop access. Layout checks
  covered 320px, 390px, and 1440px widths at normal and 200% text, with no document
  overflow and the final hub row reachable above the mobile bar after scrolling.

The final full Chromium run passed 47 of 51 tests. Three search-test failures reproduced
against an isolated build of the original `d82f0c3` commit: the mobile preference
test expects filters outside their dialog, the desktop search-return test uses a
selector matching both language and match tabs, and its phone counterpart waits
for filters without opening the dialog. These were left outside this change.

The review-session persistence test passed in the first full run, failed after
an immediate reload in the final full run, and passed when rerun alone. An initial
handwriting-stroke test failure passed both the baseline check and final full run.
These intermittent results remain documented rather than changing their flows
or weakening assertions as part of navigation work.

## Rendered evidence

Final production Chromium captures, from isolated browser test contexts:

- [Learn at 320px](../../evidence/mobile-navigation-2026-11-03/learn-320.png)
- [Practice at 390px](../../evidence/mobile-navigation-2026-11-03/practice-390.png)
- [Original desktop navigation](../../evidence/mobile-navigation-2026-11-03/desktop-navigation.png)
- [Quiz lock without dashed outlines](../../evidence/mobile-navigation-2026-11-03/quiz-lock.png)

Mobile emulation and enlarged-text checks do not establish physical-device
acceptance. No commit, push, or deployment was performed.
