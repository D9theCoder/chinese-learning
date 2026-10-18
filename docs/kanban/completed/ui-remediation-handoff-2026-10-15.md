# Desktop and mobile UX remediation handoff

Date: 2026-10-15. Planning baseline: `d1af97d`.

Status: implementation plan only. None of the changes below have been
implemented or accepted by this document. The owner requested equal attention
across the reviewed areas and coverage of **all eleven findings**. Every finding
is required for completion; the sequence below follows dependencies, not a
reduced scope or a decision to defer smaller issues.

## Start here

Read `AGENTS.md`, `PRODUCT.md`, `DESIGN.md`, and the
[source critique](../../../.impeccable/critique/2026-10-15T01-29-52Z__components-layout-appshell-tsx.md).
Inspect the current working tree before implementation. The critique is a
review of the application at the baseline commit, not proof that later code has
the same behavior.

The critique snapshot is currently an untracked task artifact. Preserve it
alongside this plan when preparing the eventual documentation commit. Its
`/tmp/chinese-critique-*` screenshots and raw logs are supplemental session
evidence and may expire. The observed behavior and measurements needed for this
handoff are recorded below; capture fresh evidence against the implementation.

Read the relevant installed Next.js guides in `node_modules/next/dist/docs/`
before changing client navigation, search parameters, or routing. Use the
installed framework behavior, not assumptions about another Next.js release.

## Outcome and boundaries

A learner can find material, open a word, practice handwriting, and return to
the exact study context. Collection pages put actual learning content before
repeated setup. Desktop task navigation remains available during long reading.
Later chapters are directly reachable, secondary metadata is understandable,
and review/restore states explain what will happen next.

Preserve these contracts:

- Keep the existing teal/mint identity, flat reading surfaces, Chinese-capable
  typography, owned shadcn primitives, Lucide icons, and responsive breakpoints
  unless a narrowly documented change is needed for an acceptance criterion.
- Preserve the compact numbered minimap: sticky right sidebar at desktop widths
  of 1100px and above; circular floating trigger and nonmodal popover below that
  breakpoint. Do not restore the redundant section dropdown or full-width map.
- Keep the five primary destinations and the Express Word list / Grammar / HSK
  structure. Future HSK levels remain visible as Upcoming in the level view.
- Preserve canonical IDs, source text/order, printed pinyin, explicit nulls,
  partial coverage, source-English precedence, and app-authored aid attribution.
  Presentation changes must not edit the corpus or regenerate it unnecessarily.
- Keep learner records in IndexedDB. Reading, navigating, and opening tools must
  not mark material studied, finish handwriting, or enroll review cards.
- Retain private, no-store corpus access. Navigation memory must not introduce
  localStorage/sessionStorage caches of corpus responses or learning text.
- Keep the existing `meanings` preference key, backup format, database schema,
  and FSRS scheduling behavior. No migration is planned.
- No new learning content, adaptive recommendation engine, telemetry, remote
  speech provider, deployment, or public distribution is included.

## Complete finding register

Original severity is retained as evidence; all rows are in the same delivery scope.

| ID | Finding | Severity | Main implementation surface |
|---|---|---|---|
| F01 | Search context lost after handwriting and Back | P1 | Search, vocabulary sheet, character links, writing navigation |
| F02 | Learning material starts below the first phone screen | P2 | Express material header, pronunciation notice, lesson reader |
| F03 | Desktop global navigation scrolls away | P2 | App shell and desktop rail CSS |
| F04 | Later chapters and familiar collections require excessive scanning | P2 | Chapter index, Home, HSK entry route |
| F05 | Repeated neutral writing badges dominate vocabulary lists | P2 | Vocabulary rows and shared writing-status composition |
| F06 | Review empty state conflates no enrollment with nothing due | P2 | Review state query and empty/session-ending presentation |
| F07 | Grammar completion controls precede the explanation | P2 | Express grammar detail |
| F08 | Schema labels and canonical IDs leak into reading UI | P2 | Learning renderer and vocabulary source-occurrence links |
| F09 | English visibility preference has a misleading label | P3 | Settings copy and related tests |
| F10 | Search All tabs are narrower than the 44px project target | P3 | Shared search-tab layout and theme CSS |
| F11 | Restore confirmation lacks a useful replacement preview | P3 | Settings and shared backup parsing/inspection |

## Observed baseline

These are historical critique observations, not results for the future implementation.

| Journey or view | Observed behavior |
|---|---|
| Search `你` → word detail → handwriting → browser Back | Empty query/results and lost selection at desktop 1440px and phone 390px |
| Chapter 15 first vocabulary row, 390×844 / 320×844 | Starts at document y=972px / y=1074px |
| Essential Sentences first card, same sizes | Starts at y=877px / y=1000px |
| Phone navigation at 390×844 | Begins around y=775px |
| Desktop Chapter 15 first word | Near y=795px |
| Word list chapter index at 390px | Approximately 3424px tall |
| Desktop Lesson 15 scrolled to 2200px | Empty left rail; global destinations no longer visible |
| Search All tabs at phone widths | Approximately 35×44px |

The first-content measurements include unavailable Mandarin pronunciation in
headless Chromium. Test both an available-voice adapter and an unavailable-voice
adapter; do not extrapolate that environment to every physical device.

## Work package A — Preserve study context (F01)

Relevant files:
`components/vocabulary/SearchPage.tsx`,
`components/vocabulary/VocabularyList.tsx`,
`components/progress/StudyProgress.tsx`,
`components/writing/WritingPage.tsx`, and
`components/express/use-scroll-memory.ts`.

1. Make submitted source-search state addressable by URL: query, result scope,
   language scope, and the selected canonical entry when a sheet is open.
   Preserve current defaults and explicit submit behavior. Draft typing must
   not trigger a request on every keystroke.
2. Restore state from the URL on direct entry, reload, browser Back/Forward, and
   an explicit return from handwriting. A restored submitted query re-fetches
   through the existing private API; it does not depend on a saved response.
3. Restore list position only after the matching results are ready. Reuse or
   narrowly generalize the existing Express scroll-memory convention. Store
   only route identifiers, canonical selection IDs, and numeric scroll position
   in optional session storage. New searches start at their results, not at an
   unrelated previous offset.
4. Carry a contextual return destination through character-practice links.
   Support source search, a lesson section, and an Express collection/detail.
   Use a small route-context helper rather than feature-specific string
   concatenation. Accept only known same-origin app paths; reject absolute,
   protocol-relative, malformed, or recursively nested return destinations.
5. Show a contextual Back action on writing when a valid origin exists. Direct
   entry to `/writing` still works with a useful fallback. Keep the selected
   character/source parameters and existing picker behavior.
6. A sheet restored from the URL must have a valid return-focus target after
   results render. If the entry disappeared or no longer matches, retain the
   query/results and explain the unavailable selection without a modal loop.
   Network failure retains the submitted search and provides a retry.

Acceptance:

- Search `你`, open its sheet, enter writing, then use browser Back: query,
  filters, results, selection, and list position return on desktop and phone.
- The explicit writing Back action returns to the same context; Back/Forward
  does not create a writing/search navigation loop or an excessive history trail.
- A direct reload of a search URL restores that search; a stale entry and a
  failed request retain usable controls and clear recovery feedback.
- Blocking session storage does not erase URL-backed search state or break
  navigation. Returning from writing to a lesson restores its correct section
  and view; returning to Express preserves its filters and source context.
- No corpus response cache, database migration, enrollment, or study-status
  mutation is introduced by navigation.

Meaningful tests: URL normalization/return-path validation; delayed and stale
search responses; browser search→sheet→writing→Back/Forward/reload; contextual
returns to lesson and Express. Extend existing tests rather than duplicating
the entire learning suite.

## Work package B — Keep navigation and destination access efficient (F03, F04)

Relevant files: `components/layout/AppShell.tsx`, `app/globals.css`,
`components/home/StudyHome.tsx`, `components/lessons/LessonCatalog.tsx`,
`components/express/ExpressPage.tsx`, and existing Express scroll memory.

1. Keep the desktop global navigation available while scrolling. Prefer a
   sticky rail with a viewport-bounded height and its own overflow when needed.
   Account for the existing flex layout and header; do not add a second fixed
   navigation bar. At short heights, every destination must remain reachable.
2. Add a labeled shared `Select` chapter jump to the Word list chapter index.
   Populate it from the manifest-derived Express overview, with original titles
   and numeric source order. Selecting Chapter 15 goes straight to its words.
   Retain the complete chapter list and its return-scroll behavior.
3. Make Home exploration relative to the existing current lesson, without
   copying that lesson's primary continuation action. Show the next three
   available lessons; near the end, fill the remaining slots with the nearest
   preceding lessons and display the chosen set in source order. Handle fewer
   than four lessons without duplicates or invented recommendations. Use the
   manifest and existing lesson progress, not a new learner-profile store.
4. When exactly one HSK level is published, let the existing Specialized HSK
   topics hub entry reach that level's topics directly, with destination copy
   identifying the level. Keep a visible All HSK levels link on the topics page.
   With multiple published levels, use the level chooser. Direct navigation to
   `/express/topics` always retains the complete level view and Upcoming rows.
   Derive this behavior from configuration, not a hard-coded HSK 1 route.

Acceptance:

- At 1280/1440px, scroll a long lesson and an Express list by at least 2200px:
  all global destinations remain usable and the right minimap still works.
- At a short desktop window height, keyboard focus can reach every rail link;
  the document does not gain horizontal overflow. Mobile keeps its existing bar.
- Chapter 15 can be opened from the chapter index without scrolling through
  fourteen earlier entries. Chapter list and selector expose the same real data.
- Home behaves correctly with no progress, current Lesson 1, a middle lesson,
  the final lesson, and a saved lesson no longer in the manifest.
- The HSK shortcut and All levels route both work; configuration fixtures with
  zero, one, and multiple published levels retain honest availability.

## Work package C — Put material before repeated setup (F02, F05, F07–F10)

Relevant files: `components/express/ExpressPage.tsx`,
`components/express/Pronunciation.tsx`, `components/lessons/LessonReader.tsx`,
`components/lessons/SectionRenderer.tsx`, `components/lessons/SourceContent.tsx`,
`components/vocabulary/VocabularyList.tsx`,
`components/vocabulary/SearchPage.tsx`,
`components/progress/StudyProgress.tsx`,
`components/settings/SettingsPage.tsx`, and `app/globals.css`.

### F02: material-page composition

- Use one compact heading/context group; avoid independently spaced title,
  chapter identity, pinyin, English, and metadata blocks before every list.
- Put secondary search and filter controls behind a labeled disclosure. Keep
  their active state visible in a concise summary, including query and
  Flagged-only status. Provide an obvious clear/reset path; opening the tools
  must not reset the query or scope. Retain accessible labels and keyboard use.
- Keep a brief visible Device pronunciation label and availability status.
  Put expanded synthesis limitations, voice setup guidance, and Recheck voices
  in disclosure. Preserve explicit activation, Stop, cancellation on navigation,
  and error announcements. Do not depend on voice availability to shorten UI.
- Keep a brief visible app-authored-English attribution when relevant; expose
  full source explanations through existing details. Do not hide provenance
  merely to satisfy a screenshot target.
- Apply the same hierarchy to the lesson reader without changing Learning vs
  Original source, optional material, saved position, source headings, or map.

Acceptance: with the page at its natural top, regular text, default controls
collapsed, and data settled, the first useful vocabulary row or sentence is
visible above phone navigation at 390×844 and 320×844. For word lists, its Hanzi,
printed pinyin, and supplied English must be readable together when enabled.
For sentence collections, show actual sentence text, not only its card heading.
Do not meet this by auto-scrolling past the heading, reducing body type, hiding
supplied content, or placing controls behind unlabeled icons.

Check Chapter 15, Essential Sentences, Lessons 1/15, and a grammar detail.
At 320×568, landscape, large text, or expanded error/tool states, prioritize
readability and reachable controls over forcing a whole item into one screen.
Measure before/after first-item position and usable viewport boundaries under
the same content, font preference, and speech state.

### F05: vocabulary writing status

Add a reading-list presentation for writing status. In vocabulary lists, neutral
status should not require a separate full row per entry. Preserve a visible
compact status cue, an accessible explicit status, and a shared explanatory key
through disclosure. Finished statuses remain distinguishable by text/icon as
well as color. Keep the full status composition in writing practice, the picker,
and detail sheets. Flags remain independent touch-sized sibling controls.

Acceptance: a neutral chapter list is visibly denser while source order,
meanings, pronunciation, detail activation, and independent flagging still work.
The same completed character/word continues to show the same saved status in
Lessons, Express, and Writing. No manual handwriting completion is added.

### F07: grammar completion placement

Move grammar detail study/flag controls to a footer after the explanation and
examples. Preserve the entry's current status near its title as quiet information
when useful; do not make a second interactive completion control. Short and long
details retain an obvious reversible completion action keyed to the same ID.

### F08: learner-facing labels and source locations

Use an explicit learning presentation for known source structures. Render
paired title/topic fields as readable headings and their supplied text; avoid
labels such as Title zh / Title en and redundant wrapper headings. Preserve
unknown fields through a readable fallback rather than silently discarding them.
Do not globally flatten the generic renderer: Original source must retain its
complete structural view, null handling, tables, examples, and source order.

In vocabulary occurrence links, use actual lesson/section titles when available,
falling back to an honest Lesson N / source-location label. Canonical identifiers
remain available in Source details; never invent a title or change link targets.
Resolve labels through existing corpus lookups/projection rather than adding
per-row network requests. Any additive label fields must keep private no-store
responses and original identity/revision semantics.

Acceptance: Learning and Express details have readable labels; Original source
retains all source fields and explicit missing values. Tests cover bilingual
pairs, printed pinyin, absent English, nested examples/tables, unknown keys, and
partial appendix content. Every occurrence link still resolves to its original
canonical section, including grouped equivalent vocabulary results.

### F09: English preference wording

Use a label such as **Show English meanings and explanations**, with concise
help stating that it includes supplied translations and app-added English aids.
Verify the wording against every surface it controls. Keep preference ID
`meanings`, existing saved values, pinyin independence, and per-entry provenance.
Update accessible-name assertions that currently require Show source meanings.

### F10: search tab targets

Give every trigger, including both All options, at least a 44×44px activation
area. Keep each four-option group readable at 320px without horizontal page
overflow or clipped focus. Check actual rendered bounds and label activation;
do not count only the enclosing TabsList width.

## Work package D — Explain review and restore states (F06, F11)

### F06: review states

Relevant files: `components/review/ReviewPage.tsx`,
`components/home/StudyHome.tsx`, and existing review/storage tests.

Distinguish loading, storage failure, no enrolled cards, cards due, and enrolled
cards with none due. Derive total enrollment, due count, and earliest future due
from actual saved cards with a consistent notion of now. Show All caught up and
a locale-formatted next-review time when known; no enrolled cards should explain
explicit enrollment. After the final rating, show the appropriate resulting
state rather than generic enrollment instructions. Home must not tell a learner
with existing future cards that they need to add cards merely because due=0.

Use existing study/vocabulary destinations for next actions. This package does
not add a card-management route, change FSRS, infer proficiency, or turn a
writing attempt into an automatic review rating.

Acceptance: verify zero cards, future-only, mixed due/future, recognition/writing,
last-due-card rated, and storage-read failure. Loading is not briefly presented
as no enrollment. Time-dependent tests use a controlled clock. The existing
explicit rating and handwriting-review separation remain intact.

### F11: backup preview

Relevant files: `components/settings/SettingsPage.tsx`,
`lib/storage/export-import.ts`, and `tests/unit/storage.test.ts`.

Extract reusable parsing/validation from the existing importer rather than
creating a weaker preview validator. Planned helper names are implementation
choices, not APIs that already exist. Respect the 50 MB bound and current
schemaVersion 1/legacy compatibility.

Before enabling Restore, display filename, export timestamp, schema version,
recognized record counts, and effective additions/replacements by store. Read
the current database for overlap; preview performs no writes. Respect actual
store keys (`lessonId` for lesson progress, `id` for the other restored stores).
Distinguish incoming rows from unique effective keys; explain duplicate IDs
using the importer's existing last-write-wins behavior. Legacy download/cache
entries remain accepted and ignored, not counted as restored learner records.

Selecting another file clears the previous preview immediately. An unreadable,
oversized, or invalid file never leaves an older file actionable. Cancel clears
the selection and preview. The existing export-first guidance remains visible.

At restore, use the same validated interpretation and retain one atomic write
transaction across stores. If the file or local overlap changed since preview,
refresh the preview and require a fresh confirmation before applying a changed
replacement set. Preserve the current database if validation or any write fails.

Acceptance: valid preview has no writes; counts match the effective import;
cancel/invalid-file replacement are safe; new and overlapping IDs, duplicate
incoming IDs, old backups without studyMarks, ignored legacy stores, oversized
files, malformed records, changed overlap, and transaction rollback are covered.
Export/import round trips retain preferences, study marks, reviews, and attempts.

## Implementation sequence and handoff boundaries

1. Establish the shared route/return-state contract and implement package A.
2. Implement package B without changing material-page hierarchy at the same time.
3. Implement package C as one coordinated desktop/mobile layout pass. Changes
   to shared vocabulary/status rendering must include every consumer and its
   corresponding source-fidelity checks.
4. Implement package D with separate review-state and backup-preview changes;
   keep backup validation and its tests together.
5. Complete the acceptance matrix for all eleven findings, update the durable
   design/behavior documentation, and assemble the review handoff.

This is not a delegation requirement. One implementer can perform the sequence.
If work is split, AppShell/CSS, shared vocabulary/return context, and shared
status components need a single coordinating owner. Do not have independent
workers rewrite `app/globals.css` or `ExpressPage.tsx` concurrently.

## Validation and evidence gates

No implementation tests or browser runs are authorized or claimed merely by
writing this plan. During the implementation task, follow the owner's active
test instructions and `AGENTS.md`. The proposed checks are:

| Gate | Required evidence |
|---|---|
| F01 continuity | Desktop and phone search→sheet→writing→Back/Forward/reload; exact query/filter/item and sensible scroll/focus restoration |
| F02 first content | Matching before/after first-item bounds at 390×844 and 320×844; screenshots for available and unavailable speech |
| F03 navigation | Scrolled desktop lesson/list and short-window keyboard traversal; mobile navigation and minimap unchanged |
| F04 access | Chapter 15 jump, dynamic HSK availability fixtures, Home progress positions, catalog return-scroll |
| F05 status | Neutral-row density plus unchanged independent studied/flagged/writing states across consumers |
| F06 review | Deterministic enrollment/due/error states and correct ending after a rating |
| F07 grammar | Read-before-complete layout; same persisted ID and reversible action |
| F08 source fidelity | Known and unfamiliar structures remain accessible; original-source and grouped occurrence links retain identity |
| F09 preference | Existing backup/preference value still controls the intended English text across Learning and Express |
| F10 targets | Actual trigger bounds ≥44×44px at 320/390/820/desktop; visible focus and no overflow |
| F11 backup | Preview/read-only tests, accurate overlap, legacy compatibility, cancellation, atomic rollback and round trip |

Use `npm run lint`, `npm run typecheck`, meaningful affected Vitest tests and
then `npm test`, `npm run ui:registry:check`, and a production `npm run build`.
The build already includes corpus validation/index reconciliation. Use
`python3 tests/test_lookup.py` when corpus retrieval/projection changes warrant
it. None of these commands has been run as part of this documentation task.

Extend existing `tests/e2e/mobile-learning.spec.ts`, `mobile-express.spec.ts`,
`mobile-study-progress.spec.ts`, and `mobile-minimap.spec.ts`; add focused
regressions where these suites cannot express the changed behavior. Existing
Playwright projects include only `mobile*.spec.ts` for Chromium, so keep new
browser filenames discoverable or deliberately update the config. Create a
separate desktop browser context for desktop assertions; viewport widening alone
does not establish desktop input behavior. Use an unused production port via
`PLAYWRIGHT_PORT`, record process ownership, and stop task-started servers.

Inspect desktop and phone together in one planned visual round, fix the
resulting defects in a batch, and use at most one confirmation round. Include
320×844, 390×844, 820px tablet, and 1280/1440px desktop; add 320×568, short desktop,
landscape, and large text to the affected layouts. Test mouse, keyboard, touch
emulation, reduced motion, focus restoration, missing content, storage/network
failure, and unavailable pronunciation where relevant. Chromium evidence must
not be described as physical-device, actual Mandarin audio, or Safari acceptance.

Save screenshots and measured results with the implementation review evidence.
Record the source commit, route, viewport, font preference, speech fixture,
selected filters, and scroll state so before/after comparisons are reproducible.
A clean detector alone does not satisfy any journey gate. Treat the critique's
17 token advisories as items to interpret against DESIGN.md, not automatically
as 17 more required UI defects.

## Documentation and final completion gate

After implementation, update `DESIGN.md` narrowly for the adopted compositions,
and affected surface briefs where their interaction contract changed. Explain
the context-return behavior, compact material header/disclosures, desktop rail,
status presentation, and review/restore states. Do not rewrite historical
critique scores or claim the old evidence validates new code. Do not regenerate
the stale design sidecar as an incidental repair; perform that as an explicit
document workflow if requested.

Create a remediation acceptance record mapping F01–F11 to implemented files,
test results, browser evidence, and any remaining limitations. Every row must
have a disposition. A blocked or untested row is not complete; there is no
approved smaller release subset in this handoff. Close the original critique
snapshot only once all inherited priority findings are actually resolved, and
report smaller findings separately as required by the full scope.

Before claiming completion:

- All eleven findings have implementation and appropriate acceptance evidence.
- Source data/order/identity, learner records, explicit enrollment, and existing
  minimap behavior remain intact.
- Required checks passed, or a concrete blocker is reported without a success
  claim. Review the final diff for unrelated changes and temporary artifacts.
- No task-started servers or throwaway browser profiles remain active.
- The implementation handoff states what changed, why, measured results,
  validation limits, and any unexecuted checks.

This request authorizes the plan, not feature implementation, staging, commits,
or deployment. For eventual authorized commits, read `docs/kanban/reference/commit-conventions.md`,
stage intended paths, and keep each dependent change with its relevant tests.
Suggested coherent boundaries are context restoration; navigation/access;
material presentation; review states; and backup preview. Update documentation
with its corresponding behavior rather than leaving it for an unrelated commit.
