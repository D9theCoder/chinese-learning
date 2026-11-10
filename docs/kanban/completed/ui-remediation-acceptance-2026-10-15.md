# UI remediation acceptance record — 2026-10-15

> **Evidence note:** the screenshots and JSON files this document cites were removed from the repository on 2026-11-10 to reduce its size. They remain in git history at commit `d291546` under `docs/evidence/`; the descriptions below are kept as written.

Baseline: `d1af97d`; verification was performed on the implementation in the
working tree before the owner authorized local commits. This record supersedes the earlier acceptance pass for
[the eleven-finding handoff](ui-remediation-handoff-2026-10-15.md). Historical
screenshots in the parent evidence directory describe that earlier pass; current
first-content measurements and screenshots are in
evidence/verification.

## Hydration defect — resolved

The production error was attributed to Back into `/vocabulary`, but a phase-aware
reproduction records React #418 **entering `/writing`, before Back is pressed**.
`WritingPage` initialized `returnTo` from `window.location.search` on the client
and `null` on the server. The client inserted a contextual Back link absent from
the prerendered HTML. Both allowed and blocked service-worker contexts reproduced
it; forcing the search route dynamic did not address this cause.

`WritingPage` now reads context with `useSyncExternalStore`, using a `null` server
snapshot for the first hydration render. Browser context becomes available after
hydration. The explicit return uses browser Back when the referrer matches the
origin context, otherwise replaces writing with the validated destination.
Regression coverage checks errors on entry to writing, Back, Forward, explicit
return, search reload, and direct contextual writing entry in desktop and phone
contexts. Phone coverage also blocks optional session storage.

Diagnostics used a production server on 4123 and a separate source copy under
`/tmp/remediation-dev` on 4124, avoiding the existing development lock. Development
did not reproduce the production exception. The existing server on 3000 was not
modified or stopped.

## Findings and dispositions

| Finding | Implementation and acceptance evidence |
|---|---|
| F01 — Context continuity | Search term, scopes and selection use URL parameters. Request-key/abort handling prevents stale results; errors retain the submitted term and retry. URL-selected sheets retain a row focus target; stale selections, including empty results, show recovery feedback. Context is threaded through lesson vocabulary, reference vocabulary, character practice and Express. Express flag filtering now survives reload/return through `flagged=1`. Safe-return validation handles malformed encoding and long legitimate search URLs. Component/unit tests cover these contracts; production regressions cover desktop/phone Back/Forward/reload/explicit return, blocked session storage, long-list scroll/focus, and lesson/Express destinations. |
| F02 — Material before setup | Compact phone heading/wayfinding spacing; labeled Find and filter tools, active query/chapter/flag summary, clear filters, and writing-status key inside word-list tools. Pronunciation keeps a visible status with synthesis limitations/setup in a disclosure available in either voice state. Useful first-word content and actual first-sentence text are measured at natural scroll 0 in both 320×844 and 390×844 contexts, with available/unavailable speech fixtures. Existing reader, grammar, tablet, small-height and large-text browser checks exercise the shared hierarchy. |
| F03 — Persistent desktop navigation | Sticky, viewport-bounded scrolling rail. Historical 1440px/2200px evidence is supplemented by a 1280×400 keyboard traversal across every rail destination after scrolling long lesson and Express pages. Existing desktop/mobile minimap tests retain map navigation and overflow checks. |
| F04 — Direct access | Manifest-derived chapter jump; Home's next-three window fills from nearest preceding lessons at the end, retaining source order. Unit fixtures cover start/middle/end and short catalogs. Browser clicks open Chapter 15, the sole published HSK level, and All HSK levels; zero/multiple-published-level API fixtures retain the chooser. Upcoming levels remain visible. |
| F05 — Writing cues | Neutral rows use a compact icon plus explicit accessible text; completed states retain icon/text/color. The full badge remains in details/picker/practice. Explanatory keys remain available by disclosure. The existing real-stroke browser regression uses the new row cue while checking neutral/yellow/green status across Lessons, Express and Writing; flag controls remain separate. |
| F06 — Review states | One saved-card snapshot and one clock derive enrollment, due order and next future due. Storage reads are caught explicitly rather than assuming Dexie returns null on failure. Retry, loading, no enrollment, future-only, mixed/boundary schedules and final-rating states have unit/component coverage. Home distinguishes no enrollment, caught-up and failed reads. FSRS and explicit enrollment are unchanged. |
| F07 — Read before completion | Grammar detail has quiet Studied information near the top; its single reversible action set follows explanation/examples, with the same canonical ID. Grammar reading and preference browser checks pass. |
| F08 — Learning/source fidelity | Paired titles/topics use readable Learning headings, with printed pinyin retaining its own visibility class. An explicit source presentation preserves structural labels, nulls, nested tables/examples and unfamiliar fields in Original source; the new composition is no longer applied globally. Tests cover these cases and readable grouped occurrence links. Additive `lesson_title` projection retains original targets and identity; corpus APIs remain private/no-store. |
| F09 — English preference | Show English meanings and explanations describes supplied translations and app-added aids. The `meanings` key/backup compatibility and independent pinyin remain. Updated browser assertions exercise English hiding and printed pinyin. |
| F10 — Search targets | Every search tab has a 44px minimum width and height. The original measurement pass recorded bounds at 320/390/820/1440; existing production search/layout checks exercise scope activation and overflow. |
| F11 — Restore preview | Shared parsing/50 MB validation, read-only per-store preview, unique additions/replacements and last-write-wins duplicates. Duplicate overlapping keys count once. Replacement-set identities use unambiguous serialization and are checked inside the atomic write transaction. Selection generations invalidate superseded file reads/previews and cancellation. Tests cover read-only counts, duplicate overlap, invalid/oversized files, legacy ignored stores and pre-studyMarks backups, changed overlap with unchanged counts, rollback after a later-store failure, cancellation/races and round trips. The browser backup flow exercises export/preview/restore. |

## Current first-content measurements

Regular text, filters collapsed, no selected entry, scroll 0. Both speech fixtures
produce the same bounds. The vocabulary measurement includes Hanzi, printed
pinyin, supplied English, cue and row padding; sentence measurements use actual
Chinese utterance text rather than the card heading.

| Viewport | Chapter 15 word top / bottom | First Essential sentence top / bottom | Navigation top |
|---|---|---|---|
| 320×844 | 594 / 741 | 711 / 752 | 775 |
| 390×844 | 543 / 668 | 638 / 679 | 775 |

The earlier pass measured only the first row/card's top edge. Its 320px screenshot
still hid useful word content behind navigation, so that pass did not satisfy
F02. Current assertions require the entire word row and actual sentence text to
end above navigation. No body-type reduction, supplied-content hiding or
automatic scrolling was used.

## Validation

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm test`: 134 tests passed across 21 files.
- `python3 tests/test_lookup.py`: 6 passed.
- `npm run ui:registry:check`: 18 components match.
- `npm run build`: passed, including corpus validation/index reconciliation.
  The sandbox returned empty TypeScript subprocess output; the production build
  passed when run with the required process permissions.
- Production Chromium/API Playwright: all 24 cases passed across the complete
  run (19 passed, 5 failed on outdated assertions) and focused rerun (5 passed).
  Stale selectors and modal-background/async-URL assertions were corrected in the
  affected tests. Logs are saved beside the current screenshot evidence.

## Evidence and limits

The discoverable regression file is `tests/e2e/mobile-ui-remediation.spec.ts`.
Existing `mobile-express`, `mobile-learning`, and `mobile-study-progress` tests
were updated for disclosure persistence, compact cues and preview status roles.
The new suite uses separate desktop contexts, not only widened phone viewports.
Available-voice adapters establish layout/interaction only; no actual Mandarin
speech quality, physical-device behavior, Safari/WebKit, or exhaustive assistive
technology acceptance is claimed. Existing responsive captures include 320×568,
760/768/820px and large text; a dedicated landscape run remains unexecuted.

`DESIGN.md` and the affected surface briefs document the adopted behavior without
regenerating design sidecars. The historical critique scores remain unchanged.
Two documents were already staged at verification start (critique and handoff);
the verification preserved that index state. Task-started servers on 4123/4124
are stopped; Playwright contexts are closed and the isolated development copy is
removed. The owner subsequently authorized local commits.
