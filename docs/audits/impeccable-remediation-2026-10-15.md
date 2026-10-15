# Audit remediation — 2026-10-15

All eight actionable findings from the [technical audit](impeccable-2026-10-15.md)
are resolved. Applied the Impeccable harden, adapt, clarify, and polish workflows
within the incumbent design system. This record documents the implementation
and its validation before the separately requested local commit.
The original audit score remains historical; this is a remediation acceptance
record, not a new whole-application accessibility certification.

| Finding | Change | Verification |
|---|---|---|
| A01 — label/name mismatch | Mobile navigation derives its name from its visible label. Noncompact flag names retain the full “Flag for later” or “Flagged” wording, followed by item context. | Browser assertions cover Read/Write, the flag action, and its saved pressed state. Compact icon-only flags retain their existing names. |
| A02 — writing surface semantics | The writing surface is a named group associated with its live feedback. | Browser locates the named group; no `aria-prohibited-attr` results in the 48-screen matrix. |
| A03 — enlarged-text overflow | Navigation items retain complete words and wrap into rows as their text grows. Main-content and map-button clearance scale with text; Home layout and status badges wrap within their available width. The brand name wraps between whole words beside its original decorative monogram. | 32 page/width/text-size combinations pass on the final build, including viewport bounds, whole brand words, all five destinations, label bounds, and map clearance. |
| A04 — generic document titles | Static study pages have task titles; lessons and Express chapter, grammar-detail, and topic pages resolve source/curation titles on the server. React cache shares lesson/appendix reads within a request. Express metadata failure preserves the existing retry screen. | Browser checks the task titles, source lesson/chapter names, curated sentence collection, and a grammar point reached through the actual list. Titles exclude search terms and learner records. |
| A05 — interrupted strokes | The managed target tracks the active touch identifier, ignores unrelated input, and handles touch cancellation, blur, and visibility loss. The practice component resumes through Hanzi Writer's public `quizStartStrokeNum` option, keeping the same attempt and prior mistakes. | Synthesized Chromium touch tests cancel a partial second stroke after completing the first, verify that a button-free mouse move adds no ink, then finish the attempt with the expected zero or one prior mistake. A separate two-finger test finishes with zero mistakes. |
| A06 — repeated table names | Source-content rendering carries section and indexed-entry context into table-region names. Express and search supply their source context too. | Lesson 15's table-region names are distinct; no `landmark-unique` results in the 48-screen matrix. Canonical tables, captions, values, and order are preserved. |
| A07 — short brand target | The brand link has a minimum activation height of 44px. Its decorative mark retains its original 34px square and nominal 20px glyph; the product-name text still enlarges normally. | All 32 reflow samples assert the activation height. Regular rendering retains the established header appearance. |
| A08 — recording/license copy | Settings distinguishes absent textbook audio and printed diagrams from app-added recorded examples and device pronunciation. It links the existing recording attribution and Unlicense file. | Browser checks the wording and successfully fetches both local attribution/license destinations. No new licensing claim or asset was introduced. |

`DESIGN.md` records the resulting navigation, typography/wrapping, accessible
names, page titles, table context, gesture cancellation, and source/license
behavior. The palette, fonts, component foundation, corpus, curation, learner
schema, and review enrollment rules are unchanged.

## Validation

| Check | Result |
|---|---|
| Production build | Passed, including corpus/index reconciliation |
| ESLint / strict TypeScript | Passed |
| Unit/component tests | 147 passed across 24 files |
| Python retrieval checks | 6 passed |
| Shared component registry | 18 official components match their recorded installation |
| Full production browser suite | 28 passed; one existing search-menu test timed out waiting for a grammar response during the parallel run |
| Unchanged existing test, isolated retry | 1 passed; no test or application workaround was added for the timeout |
| Final audit regression file | 5 passed on the finished build |
| Regular-size technical matrix | 48 screens: no page overflow, page errors, invalid writing-surface ARIA, or duplicate table-region names |
| Text-size matrix | 32 checks: four pages × four widths × regular/200% text; no document overflow, split brand words, overlapping navigation labels, or obscured map toggle |

The full suite and isolated retry cover all 29 distinct browser cases. This is
not a claim that one full-suite invocation passed 29/29: the timeout and retry
are preserved in [validation output](../evidence/audit-remediation-2026-10-15/checks.txt).
The five new audit cases were then confirmed together on the finished build.

Widths were 320, 390, 768, and 1440 CSS pixels. The text-size check sets `html`
to 200% and `body` to 32px; it is synthetic text enlargement, not physical-device
or browser-zoom acceptance. Drawing tests use Chromium CDP touch input; blur is
dispatched as a window event. Physical Android/iOS interruptions, stylus input,
screen readers, voice-control software, and real device voices remain untested.

## Evidence and polish verdict

**Pass for the eight actionable audit findings.** The study paths remain
connected, local persistence and source fidelity checks pass, and the final
responsive checks preserve readable labels and all five destinations. No further
visual redesign or token changes were introduced.

- [Source hashes and tool versions](../evidence/audit-remediation-2026-10-15/manifest.json)
- [48 regular-size screen checks](../evidence/audit-remediation-2026-10-15/screens.json)
- [32 final text-size checks](../evidence/audit-remediation-2026-10-15/text-reflow.json)
- [Phone, 200% text](../evidence/audit-remediation-2026-10-15/home-320-200.png)
- [Desktop, 200% text](../evidence/audit-remediation-2026-10-15/home-1440-200.png)
- [Phone source search, 200% text](../evidence/audit-remediation-2026-10-15/search-320-200.png)
- [Writing surface](../evidence/audit-remediation-2026-10-15/writing-320.png)

The expanded axe scan included WCAG 2.1 A and 2.2 A tags as well as the original
AA and best-practice rules. Its remaining `label-content-name-mismatch` results
are confined to the vocabulary-row primary-label versus supporting-content
question already excluded from the original actionable findings. That manual
assistive-technology review is still open; no whole-app axe-clean claim is made.
The original detector advisories and design-sidecar freshness notice are also
not silently converted into unrelated design-system repairs.

Temporary server processes were stopped. Existing acceptance screenshots and
the generated `next-env.d.ts` were restored after verification. No files were
staged or committed during remediation; committing was handled separately
after the owner's subsequent request.
