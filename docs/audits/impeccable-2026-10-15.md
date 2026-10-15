# Technical interface audit — 2026-10-15

**Remediation:** All eight actionable findings below were addressed in the
[remediation record](impeccable-remediation-2026-10-15.md). This report and its
14/20 score describe the original baseline; they are retained as historical
evidence rather than silently replaced with a new score.

**Implementation integrity verdict: PASS, with isolated defects.** The implementation expresses the documented Chinese-study product: shared shadcn controls, Lucide icons, teal/mint tokens, source provenance, explicit review enrollment, and separate reading/writing status. It is a coherent product-specific system. The bundled detector reported **0 primary findings and 18 advisories**; rendered and interaction checks found issues the detector does not cover. This verdict does not mean accessibility conformance.

## Executive summary

**Audit Health Score: 14/20 — Good; address accessibility and enlarged-text behavior.**

Eight actionable findings: **P0: 0 · P1: 4 · P2: 4 · P3: 0**. Priorities count root causes, not repeated instances across viewports.

| # | Dimension | Score | Key evidence |
|---|---|---:|---|
| 1 | Accessibility | 2/4 | Visible-label/name mismatches, invalid writing-surface semantics, and generic document titles |
| 2 | Performance | 3/4 | Production code splitting and on-demand audio/geometry; local measurements only |
| 3 | Theming | 4/4 | Coherent tokens throughout the supported light appearance; drawing reads the same CSS variables |
| 4 | Responsive design | 2/4 | Regular-size layouts fit all 48 samples; 200% text makes mobile navigation overlap |
| 5 | Implementation indjacent Settings control has a 44px minimum, but the brand does not.
- **Impact:** The Home shortcut has a shorter activation area than the project's other header actions.
- **Standard:** The project's documented 44px control target. A 34px-high link is not automatically a failure of WCAG 2.5.8's 24px minimum; [that standard also has exceptions](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).
- **Recommendation:** Expand the link's activation area to at least 44px without enlarging the 34px brand mark or changing the shell's visual identity.
- **Suggested command:** `$impeccable adapt`.

### A08 — [P2] The Source & licenses summary omits the shipped recordings

- **Location:** `components/settings/SettingsPage.tsx:259`.
- **Category:** Implementation integrity.
- **Evidence:** Settings says **Audio and printed character diagrams are not included**, then attributes only stroke geometry and links its license. The app now ships 55 on-demand MP3s for phonetic examples; `PRODUCT.md` and `PhoneticPronunciationNotice` explicitly describe and attribute them.
- **Impact:** The main source/license summary gives an incomplete account of the installed material and blurs the distinction between absent textbook audio and available app-added recorded examples. Attribution exists in the lesson disclosure, so this is not a finding of unlicensed distribution.
- **Standard:** The product's source/provenance and clear-availability requirements.
- **Recommendation:** Distinguish textbook audio from app-added example recordings and add their existing attribution/license destination to this summary. Preserve the statement that printed diagrams are absent.
- **Suggested command:** `$impeccable clarify`.

## Detector interpretation and excluded findings

- **0 primary findings; 18 advisories.** Three `1.125rem` notes and the `1.8rem` note correspond to the documented tertiary-heading and larger-Chinese exceptions, so they are not automatically visual defects. The other 14 notes flag sizes/radius values absent from the machine-readable ramp; retain them as documentation-review candidates rather than 14 separate defects. Do not change the incumbent type sizes simply to silence the detector, or repair design-document drift as an audit side effect.
- **Checkbox size:** the raw checkbox is 20px, but `CheckboxField` associates it with a visible label at least 44px high. The detector's raw-element dimensions do not establish a too-small overall activation target. Inline attribution/license links are also not treated as standalone button-size failures.
- **Open Select:** axe reported hidden focusable background content, a missing main/heading, and content outside landmarks while Radix intentionally hides the background. Four Tab presses stayed on the active option; no focus escaped into hidden content. These results are retained in `confirmation.json`, but are not promoted to four product defects. This does not establish every assistive-technology interaction as correct. See [open Select capture](../evidence/audit-2026-10-15/chapter-select.png).
- **Vocabulary label warnings:** the full-rule lesson-map scan also flagged 29 vocabulary buttons whose names contain the primary Hanzi while pinyin/meaning/status are presented as supporting row content. Their exact label-versus-description boundary needs targeted assistive-technology review; these are not counted as 29 confirmed failures. The unambiguous navigation and flag mismatches are A01.
- **Popup focus:** immediate post-Escape reads initially observed closing content. Waiting for closure confirmed restoration to `#writing-character` and the originating `.vocab-row`; the repository tests also passed. No focus-restoration defect is asserted.
- **Reduced motion:** CSS removes transitions/animations while text, pressed states, and progress feedback remain; writing stroke fade explicitly becomes zero. No `0.01ms` animation workaround or autoplay issue was found in the reviewed paths.

## Performance observations

The cold first Home navigation requested approximately **202,184 encoded JS bytes** across 12 script resources. Subsequent resource-size readings varied with cache/service-worker response metadata and are not treated as comparable cold-network budgets. The local desktop Home sample reached `load` in approximately 102ms; this is an unthrottled loopback observation, not a mobile or field-performance claim.

Writing's character index response was approximately **138,419 encoded bytes** in the recorded desktop session. This is a profiling candidate if real-device loading proves slow, not a demonstrated regression. Hanzi Writer and the practice component are dynamically loaded; review enrollment defers its scheduling import; recordings and geometry load on request and are excluded from shell precaching. The interface uses system fonts and no decorative raster assets. No measured frame-drop or layout-thrashing defect was established, so no speculative performance refactor is recommended.

## Patterns and strengths

The principal gap is in **feature composition around otherwise shared primitives**: ARIA overrides, page metadata, gesture lifecycle handling, and enlarged navigation labels sit outside the primitives' guarantees. The existing regression suite verifies successful study workflows, but does not catch these semantic and interruption cases.

Maintain the flat tokenized surfaces, clear Hanzi/pinyin relationship, source-language attributes, explicit null/availability labels, local learner records, separate study/flag actions, and source-bound Express curation. Regular-size phone/tablet/desktop layouts, keyboard-operated shared menus, popup restoration, restore preview safeguards, and writing-progress synchronization all had positive evidence in this pass. No contrast violation was reported in the sampled rendered states; that is a bounded result rather than a whole-app contrast certification.

## Recommended actions

1. **[P1] `$impeccable harden`:** A01, A02, A04 — align accessible names with visible labels, expose the writing region correctly, and supply task-specific page titles. Add focused semantic checks.
2. **[P1] `$impeccable adapt`:** A03 — repair enlarged-text navigation and related mobile overflow. Include A07's brand activation area in the same responsive pass.
3. **[P2] `$impeccable harden`:** A05, A06 — cancel interrupted strokes cleanly and give each source-table region a useful contextual name.
4. **[P2] `$impeccable clarify`:** A08 — update the source/license summary to distinguish textbook audio from the existing recorded examples.
5. **`$impeccable polish`:** inspect the changed surfaces together after the fixes, keeping the existing design system and source content.

You can ask me to run these one at a time, all at once, or in any order you prefer.

Re-run `$impeccable audit` after fixes to see your score improve.
tegrity | 3/4 | Strong shared foundation; audio/license copy has fallen behind implemented behavior |
| **Total** | | **14/20** | **Good — address weak dimensions** |

Fix the shared accessible names and writing-surface role first, make mobile navigation survive enlarged text, and give each task a descriptive document title. Then handle interrupted drawing, repeated table-region names, the short brand hit area, and audio attribution.

The score is a bounded engineering assessment, not a WCAG certification, Lighthouse score, or physical-device acceptance. Performance is provisional without constrained-device profiling. Dark mode is not a documented feature; its absence is not counted as a defect.

## Scope and evidence

- Source baseline: commit `485bfa6`; working tree was clean before the audit. Read `AGENTS.md`, `PRODUCT.md`, `DESIGN.md`, both persisted surface briefs, and the installed Next.js accessibility guide. No application, corpus, design-system, or surface-brief edits were made.
- Production build: Next.js 16.4.0 / Node.js 22.23.2. Build, lint, and TypeScript checks passed. The first sandboxed build failed while parsing child-process `tsc --showConfig` output; the authorized build outside the sandbox passed without application changes.
- **24 repository Playwright tests passed**, including saved progress, synthesized Chromium touch strokes, backup restoration, source-search return context, large Chinese text, and phone/tablet/desktop layout checks. The command was `PLAYWRIGHT_PORT=3108 npm run test:e2e`.
- **48 baseline route/viewport checks:** 12 routes at widths 320, 390, 768, and 1440; height 900. Widths below 760 used Chromium mobile/touch emulation. No page-level horizontal overflow or JavaScript page errors occurred at regular text size.
- Routes: `/`, `/lessons`, `/lessons/1`, `/lessons/15`, `/express`, `/express/words/dc2-ec1/15`, `/express/grammar/word?book=dc2-ec1`, `/express/topics/hsk-1-curated/essentials`, `/writing?character=习`, `/review`, `/settings`, and `/vocabulary?q=&kind=all&language=all`.
- Baseline axe-core scans used `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`, and `best-practice` tags. These omit WCAG 2.1 A rules such as Label in Name. Four additional full-rule scans covered the character picker, vocabulary sheet, chapter Select, and lesson map, exposing that issue. Do not interpret the baseline result as a complete WCAG 2.2 AA pass.
- Focused checks exercised keyboard navigation and Escape restoration, open popups, synthetic 200% text, and CDP `touchCancel`. Text enlargement set `html` to `font-size: 200%` and `body` to `32px`; it models text enlargement, not browser zoom or the system accessibility setting. `configuredWidth` in the evidence distinguishes the intended viewport from `innerWidth`, which expanded on some overflowing mobile pages.
- Production service workers were enabled for retained captures. An initial run blocked them and produced an artificial installation warning; those captures were replaced and the warning is not a finding.
- Saved evidence: [source hashes and tool versions](../evidence/audit-2026-10-15/manifest.json), [baseline measurements](../evidence/audit-2026-10-15/screens.json), [interaction checks](../evidence/audit-2026-10-15/interactions.json), [focused confirmations](../evidence/audit-2026-10-15/confirmation.json), [detector results](../evidence/audit-2026-10-15/detector.json), and [validation output](../evidence/audit-2026-10-15/checks.txt).

Physical Android/iOS, screen readers, speech recognition, real device voices, WebKit, forced colors, production hosting, and constrained-network/CPU Core Web Vitals were not validated by this audit. The baseline Review screen had no enrolled cards; populated review behavior was covered by the existing regression suite rather than the 48-screen axe matrix.

## Detailed findings

### A01 — [P1] Accessible names omit visible navigation and flag labels

- **Location:** `components/layout/AppShell.tsx:89`; `components/progress/StudyProgress.tsx:66`.
- **Category:** Accessibility.
- **Evidence:** Mobile links display **Read** and **Write**, but their `aria-label` values are **Lessons** and **Writing**. The noncompact writing flag displays **Flag for later**, but its name is **Flag 习**. Full-rule axe scans reported `label-content-name-mismatch`. The flagged variant similarly uses **Unflag …** while displaying **Flagged**.
- **Impact:** People using voice control cannot reliably activate controls by saying the words they see; screen-reader users hear different wording from nearby sighted collaborators.
- **Standard:** [WCAG 2.5.3 — Label in Name, Level A](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html).
- **Recommendation:** Derive names from the rendered label. For example, preserve “Read”/“Write” at the start of the mobile name and “Flag for later”/“Flagged” in noncompact flag names, with the source item as additional context. Preserve concise names for icon-only flags.
- **Suggested command:** `$impeccable harden`.

### A02 — [P1] The writing surface has a prohibited accessible name

- **Location:** `components/writing/StrokePractice.tsx:215`.
- **Category:** Accessibility.
- **Evidence:** `.writing-canvas` renders a plain `div` with `aria-label="Writing surface for 习"` and no role. Axe reported `aria-prohibited-attr` at all four baseline widths.
- **Impact:** The intended name is attached to a generic element whose role prohibits naming, so assistive technology cannot rely on the surface being identified as intended.
- **Standard:** WAI-ARIA's [generic role](https://www.w3.org/TR/wai-aria-1.2/#generic) prohibits naming; [WCAG 4.1.2 — Name, Role, Value](https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html) requires appropriate component semantics.
- **Recommendation:** Use a nameable semantic container suited to the drawing region, connect its instructions and live feedback, and verify the resulting accessibility tree. Do not add `role="application"` indiscriminately. Path-dependent handwriting does not, by itself, require a keyboard drawing simulator.
- **Suggested command:** `$impeccable harden`.

### A03 — [P1] Enlarged text makes the mobile navigation unreadable

- **Location:** `app/globals.css:574` and `app/globals.css:586`.
- **Category:** Responsive design / Accessibility.
- **Evidence:** At configured width 320 with synthetic 200% text, all five bottom labels remain in fixed equal-width columns while label text becomes 24px. **Home, Read, Express, Write, Review** overlap and the last label is clipped. On the Home sample, the layout viewport expanded to 391px; Settings expanded to 327px. The screenshot shows the failure even where document `scrollWidth` alone does not detect it.
- **Impact:** Learners who enlarge text lose the ability to distinguish the primary destinations. Some task content also exceeds the configured viewport.
- **Standard:** [WCAG 1.4.4 — Resize Text, Level AA](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html) requires enlarged text without loss of content or functionality. The demonstrated failure uses synthetic text enlargement; real browser/system scaling remains an acceptance check.
- **Recommendation:** Give enlarged labels sufficient width or a responsive wrapping/navigation arrangement without suppressing the text-size preference. Review the related Home/Settings content overflow in the same pass; keep wide source tables inside their existing local scroll regions.
- **Suggested command:** `$impeccable adapt`.
- **Capture:** [200% text at 320px](../evidence/audit-2026-10-15/vocabulary-text200-320.png).

### A04 — [P1] Document titles do not identify the current study task

- **Location:** `app/layout.tsx:8`; `app/express/[[...path]]/page.tsx:5`; page metadata in Lessons, Writing, Review, Settings, and Vocabulary.
- **Category:** Accessibility.
- **Evidence:** The seven sampled non-home routes outside Express all inherit **Chinese learning**. Express hub, Chapter 15 words, grammar, and essential sentences all use **Express Learn | Chinese learning**. The differing visible `h1` text does not change `document.title`.
- **Impact:** Browser tabs, history, and document-load announcements do not distinguish lessons, writing, review, settings, and specific Express material. This is particularly disruptive because much of the app uses full-document anchor navigation.
- **Standard:** [WCAG 2.4.2 — Page Titled, Level A](https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html). The installed Next.js guide also recommends descriptive page titles for route announcements.
- **Recommendation:** Supply task-specific metadata; include the lesson/chapter or collection where appropriate. Keep all title content source-bound and avoid exposing learner records in it.
- **Suggested command:** `$impeccable harden`.

### A05 — [P2] A cancelled touch stroke stays active

- **Location:** `lib/writing/render-target.ts:102`.
- **Category:** Responsive design / Implementation integrity.
- **Evidence:** End listeners handle `mouseup` and `touchend`, but not `touchcancel` or window interruption. In Chromium CDP: start a partial stroke for 习, dispatch `touchCancel`, then move the mouse without pressing a button. The ink path remains and gains a new segment: `… L 688 742` becomes `… L 688 742 L 1037.5 -135.8`. Drawing the next complete first stroke then reports **Try that stroke again. 1 mistake so far.**
- **Impact:** An interrupted gesture can leave stray ink, contaminate the next stroke, and add a practice mistake. Restart is available as a workaround. A physical-device interruption was not tested.
- **Standard:** Interrupted-gesture robustness required by this audit playbook; no separate WCAG failure is asserted for the synthetic interruption.
- **Recommendation:** Add an explicit cancellation path that discards the unfinished user stroke, clears active input state, and handles cancellation/blur without scoring the discarded path as an attempted stroke. Preserve AbortSignal cleanup. Verify the next valid stroke after cancellation.
- **Suggested command:** `$impeccable harden`.
- **Capture:** [active ink after cancellation and a button-free mouse move](../evidence/audit-2026-10-15/writing-touch-ghost.png).

### A06 — [P2] Different source tables share the same region name

- **Location:** `components/lessons/SourceContent.tsx:150`.
- **Category:** Accessibility.
- **Evidence:** Lesson 15 renders multiple focusable table regions named **Source table**, including `#dc2-ec1-l15-s02`. Axe reported `landmark-unique` at every baseline width.
- **Impact:** A screen-reader landmark list cannot distinguish the tables without entering each one and inspecting its content.
- **Standard:** Landmark naming best practice; the axe best-practice result is not independently counted as a WCAG AA failure.
- **Recommendation:** Pass source section/table context into the renderer and use a meaningful `aria-labelledby` relationship or contextual name. Keep the local keyboard-scrollable region and canonical source text.
- **Suggested command:** `$impeccable harden`.

### A07 — [P2] The brand link falls below the project's touch target

- **Location:** `app/globals.css:526`; `components/layout/AppShell.tsx:49`.
- **Category:** Responsive design.
- **Evidence:** The brand link measured approximately **205 × 34px** on a 320px phone, with the same 34px height throughout the baseline matrix. The a
