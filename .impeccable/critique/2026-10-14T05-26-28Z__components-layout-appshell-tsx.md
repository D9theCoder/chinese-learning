---
target: App-wide icon consistency, color usage, clutter and phone study flows
total_score: 28
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 1
target_identity: "file:/home/kevin/coding/chinese-learning/components/layout/AppShell.tsx"
target_fingerprint: "sha256:12783fdc0bcaee444fc3facfeb92c3281ec855d961a73c8ff5ffe3752fe7f2d8"
target_path: /home/kevin/coding/chinese-learning/components/layout/AppShell.tsx
timestamp: 2026-10-14T05-26-28Z
slug: components-layout-appshell-tsx
closed: true
---
⚠️ DEGRADED: single-context (sub-agents declined by user)

The app has a coherent, quiet visual identity. Keep the deep teal, mint selection, and generous Chinese typography. Improve the custom icon shapes, make the study task easier to reach, and reduce the administrative information around it.

**Icon finding, revised from the owner's screenshots and explicit preference:** Lucide React is installed, but the rendered UI uses ten custom SVG icons from [Icon.tsx](/home/kevin/coding/chinese-learning/components/layout/Icon.tsx:13). Shared size, stroke, and color settings mask uneven glyph quality. The Review icon's cramped arrow/clock construction and the Settings icon's polygonal gear look crude at navigation size. The earlier assessment overstated their visual consistency. Replace every custom interface icon with an appropriate icon from the installed `lucide-react` package. This is a required visual-quality correction in the proposed follow-up. No implementation is included in this critique revision.

Use the following Lucide replacements, all confirmed available in the installed package:

| Current icon | Lucide replacement | Intended meaning |
|---|---|---|
| `home` | `House` | Home destination |
| `book` | `BookOpen` | Lessons and reading |
| `pen` | `PencilLine` | Handwriting practice |
| `review` | `History` | Revisiting learned material |
| `download` | `Download` | Offline downloads |
| `settings` | `Settings` | Preferences and data settings |
| `arrow` | `ArrowRight` | Forward navigation and opening an item |
| `close` | `X` | Dismiss a sheet |
| `search` | `Search` | Vocabulary and source search |
| `check` | `Check` | Confirmation and completion |

Keep one shared icon size and stroke policy, inherit color from the surrounding control, and preserve accessible control labels. Apply the replacements across the header, desktop rail, mobile navigation, lesson rows, vocabulary rows and sheets, and any other consumers of the shared icon component. Review the glyphs at their actual rendered size in active and inactive states. Use Lucide components directly or a thin shared mapping; remove the hand-authored interface path definitions during implementation. Suggested command: `$impeccable polish`.

**Shared component foundation, added at the owner's request:** Use shadcn/ui as
the default foundation for standard controls and surfaces, with owned source
under `components/ui/`. The current implementation only provides a shared
shadcn-pattern `Button`; many action links, fields, notices, panels, and overlay
elements still repeat feature-level markup and styling. Centralizing these
patterns makes sizes, spacing, focus, disabled/loading states, and error variants
manageable across the app.

| Current pattern | Required shared foundation |
|---|---|
| Buttons and manually styled action links | `Button` with common variants |
| Inputs, textareas, checkboxes, selects and labels | `Input`, `Textarea`, `Checkbox`, `NativeSelect`, `Field`, `Label` |
| Information and failure notices | `Alert` with explicit severity variants |
| Vocabulary overlay | Shared `Dialog` / `Sheet` composition |
| Repeated panels, status labels and dividers | `Card`, `Badge`, `Separator` |
| Loading and empty states | `Skeleton`, `Empty` |

Build on the installed Radix primitives, theme shared components with the
existing teal/mint palette and flat surfaces, and centralize component variants.
Keep Hanzi/pinyin typography, source-ordered reading, vocabulary rows, handwriting
canvases, and phone navigation as product-specific compositions. Preserve focus
restoration, touch targets, source fidelity, persistence, offline behavior, and
explicit review enrollment. The complete component and icon rules are in
[DESIGN.md](../../DESIGN.md#required-component-foundation).

Component adoption and the seven priority findings below belong to one
remediation pass. shadcn adoption must include the layout, clarity, navigation,
contrast, and state corrections; installing primitives alone is not completion.

**Design specificity and strengths.** Large Hanzi with nearby printed pinyin makes this feel grounded in Chinese study. Flat white surfaces and restrained dividers support reading. The vocabulary sheet is the strongest interaction: it keeps the word, pronunciation, meaning, and character practice together. Escape dismissal and focus returning to the vocabulary row worked in the browser.

**Design health: 28/40, Good.** These are heuristic judgments, not acceptance-test results.

| Heuristic | Score | Main observation |
|---|---:|---|
| System status | 3/4 | Useful saved/loading messages; some failures share neutral styling |
| Familiar language | 2/4 | Mounted, extraction, and source-record language interrupts study |
| Control and freedom | 3/4 | Sheet dismissal, studied undo, and restore cancellation exist |
| Consistency | 2/4 | Duplicated UI patterns, custom glyph quality, current-location treatment, and decision emphasis vary |
| Error prevention | 3/4 | Explicit enrollment and restore warning; review emphasis nudges Good |
| Recognition | 3/4 | Labeled navigation; mobile vocabulary access is indirect |
| Efficiency | 3/4 | Resume and preferences help; writing setup consumes space |
| Minimalist design | 3/4 | Calm composition with repetitive metadata and controls |
| Error recovery | 3/4 | Mostly actionable messages; failure appearance is inconsistent |
| Contextual help | 3/4 | Useful limitations; review ratings need recall-based explanations |

**Seven priority issues, in order**

1. **[P1] The home layout breaks at tablet widths.** At 768px, the document is 857px wide; the lesson list clips to the right. The same overflow occurs at 760px and 820px. The sidebar and padding leave less space than the grid's minimum tracks require. Keep the home sections stacked until the available content width supports two columns. Evidence: [grid rules](/home/kevin/coding/chinese-learning/app/globals.css:763), [tablet capture](/home/kevin/coding/chinese-learning/.impeccable/critique/evidence-2026-10-14/tablet-home.png). Suggested command: `$impeccable adapt`.

2. **[P2] Custom SVG glyphs weaken the interface's visual quality.** The owner's Review and Settings screenshots expose awkward contours and unbalanced detail at small sizes. A uniform stroke setting does not resolve the shape quality. Replace all ten custom interface icons with the Lucide mappings above, using a consistent size, stroke, alignment, and active-state treatment throughout the app. Evidence: owner-supplied Review and Settings screenshots and [custom path definitions](/home/kevin/coding/chinese-learning/components/layout/Icon.tsx:13). This replacement is explicitly requested for the future implementation. Suggested command: `$impeccable polish`.

3. **[P2] Shared UI foundations are applied inconsistently.** Only Button has a shared shadcn-pattern implementation; action links, form controls, notices, panels, and overlay structures repeatedly assemble their own markup and styles. This distributes visual and state decisions across features and contributes to inconsistent error treatment, field guidance, and sizing. Adopt the shared shadcn foundations listed above, theme them with the existing design system, and migrate every affected consumer during the same pass as the other findings. Keep the learning-specific compositions and native phone-friendly select behavior. Evidence: [shared Button](/home/kevin/coding/chinese-learning/components/ui/button.tsx:1), [Settings controls](/home/kevin/coding/chinese-learning/components/settings/SettingsPage.tsx:55), and [vocabulary overlay](/home/kevin/coding/chinese-learning/components/vocabulary/VocabularyList.tsx:107). Suggested commands: `$impeccable extract`, `$impeccable polish`.

4. **[P2] Writing setup crowds out the drawing surface.** On a 390×844 phone viewport, the canvas starts at y525 and ends at y879; bottom navigation starts at y774. The learner must reposition the page before the whole canvas is visible. Source information, a selector, wrapping Previous/Next buttons, and the start action all precede it. Compact character navigation, keep the practice action nearby, and position the canvas above the fixed navigation when practice starts. Consolidate retry and supporting actions around the canvas. Evidence: [WritingPage](/home/kevin/coding/chinese-learning/components/writing/WritingPage.tsx:201), [phone capture](/home/kevin/coding/chinese-learning/.impeccable/critique/evidence-2026-10-14/mobile-writing.png). Suggested commands: `$impeccable layout`, `$impeccable distill`.

5. **[P2] Source bookkeeping gets too much default attention.** Lesson rows repeat section counts, vocabulary counts, and Extraction: completed alongside bilingual titles. Reader sections add long headings and repeated audio-availability notes. This slows scanning without helping the next study decision. Move routine extraction metadata into the existing Source & verification disclosure, retain visible partial-content warnings, and separate app-generated labels from canonical textbook content. Preserve source text and section order. Evidence: [LessonCatalog](/home/kevin/coding/chinese-learning/components/lessons/LessonCatalog.tsx:26). Suggested commands: `$impeccable distill`, `$impeccable clarify`.

6. **[P2] Navigation loses its current-location treatment on Vocabulary and Settings.** Both routes lack active desktop links; neither has a corresponding mobile destination indicator. Vocabulary is accessed indirectly on phones, while Settings appears in both the header and desktop rail. Use shared route matching for every destination and give vocabulary/search a consistent mobile entry point. Keep labeled icons. Evidence: [AppShell](/home/kevin/coding/chinese-learning/components/layout/AppShell.tsx:50). Suggested commands: `$impeccable shape`, `$impeccable polish`.

7. **[P2] Color and emphasis sometimes send the wrong signal.** Good is the only filled button among four self-assessment ratings, which suggests a preferred answer. Give all four equal priority and explain them in terms of recall. Settings and review failures use the same neutral notice style as successful messages; apply the existing error treatment consistently. Search and exercise placeholders measure 2.8:1 contrast on white; use an explicit accessible placeholder color, and keep essential instructions in visible labels or help text. Evidence: [rating variants](/home/kevin/coding/chinese-learning/components/review/ReviewPage.tsx:83), [notice styles](/home/kevin/coding/chinese-learning/app/globals.css:362). Suggested commands: `$impeccable clarify`, `$impeccable polish`.

**Cognitive load and emotional journey.** The home page gives a reassuring starting point, and the vocabulary sheet creates a clear word-to-character transition. Friction rises during writing setup and metadata-heavy reading. Writing spreads more than four actions across separate groups; the seven desktop destinations lack task/utility grouping. Simplify those decisions while preserving the complexity inherent in learning Chinese. Successful handwriting completion was not exercised, so its ending is assessed from source code only.

**Persona red flags.** Casey, the distracted phone learner, must scroll to frame the canvas and find its supporting controls. Jordan, the first-time learner, encounters technical corpus terminology and unexplained rating distinctions. Sam, the keyboard or low-vision learner, gets useful focus restoration but weak placeholder contrast, 11.2px mobile navigation labels, and missing current-route semantics on Vocabulary and Settings.

**Smaller consistency issues.** Review pinyin loses the muted supporting typography used in the reader and vocabulary sheet. Home Downloads/Review buttons stretch vertically with their rows. Several palette values are repeated as literals outside the root tokens, increasing future drift risk. The Settings file input stretches across the desktop content width.

**Detector evidence.** The static scan returned zero primary findings and 12 advisories: 11 font-size notices and one undocumented brand-border color, all in app/globals.css. Sizes 1.125rem, 1.8rem, and 0.7rem are already explained in DESIGN.md prose, so those are false positives against the structured ramp. The remaining advisories call for token/documentation reconciliation, not an automatic restyle. Browser injection succeeded on five representative routes and reported two low-contrast placeholders plus one punctuation warning in source content. Preserve that source punctuation. The detector did not catch the tablet overflow or review-choice emphasis.

**One-pass implementation scope and sequence**

The owner's follow-up sets the scope to the full current critique, including
broader shadcn adoption and replacing every custom interface icon with Lucide.
Address all seven priority findings and the smaller consistency observations
together. Use this dependency order within the implementation pass:

1. Establish shared theme tokens and shadcn component variants in `components/ui/`.
2. Replace the ten custom icons with the specified Lucide components throughout
   the header, navigation, rows, sheets, and action controls.
3. Migrate buttons/action links, fields and alerts first; then consolidate
   overlays, panels, status labels, loading and empty states.
4. Fix the tablet layout and phone writing flow, reduce routine metadata through
   progressive disclosure, complete navigation location feedback, and correct
   review-rating emphasis, placeholder contrast, and failure styling.
5. Resolve review pinyin styling, vertically stretched action buttons, repeated
   color literals, and overly wide settings controls. Finish with
   `$impeccable polish` across the affected surfaces.

Acceptance must cover the 760/768/820px overflow cases, the complete phone canvas
above fixed navigation during practice, consistent route indicators, equal
review-rating emphasis, accessible placeholder text, distinct failure feedback,
and consistent Lucide glyphs. Preserve vocabulary-sheet keyboard dismissal and
focus restoration, source fidelity, local records, and offline functionality.
Report verification evidence according to what was actually exercised.

**Revision scope:** The shadcn foundation and Lucide replacement are explicit
owner requirements for the next implementation. The original heuristic score,
inspection timestamp, and source fingerprint are retained; these document
amendments do not represent a fresh browser assessment or completed migration.
Application source has not been changed for this revision.
