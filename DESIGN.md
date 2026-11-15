---
name: Chinese learning
description: A practice copybook for personal Chinese study.
colors:
  primary: "#123f44"
  primary-hover: "#1d555b"
  primary-foreground: "#ffffff"
  accent: "#b9e6d5"
  background: "#f5f5f2"
  foreground: "#293b3d"
  surface: "#ffffff"
  muted: "#e9edeb"
  muted-foreground: "#556467"
  border: "#c6cecb"
  pinyin-ink: "#62517d"
  tone-1: "#9a3546"
  tone-2: "#315e91"
  tone-3: "#726018"
  tone-4: "#754b8b"
  info-background: "#e3ecf8"
  info-text: "#274a7c"
  control-border: "#7d8b87"
  scrollbar-thumb: "#a6aeab"
  focus: "#326fe4"
  destructive: "#a72d33"
  danger-background: "#fff0ef"
  error-text: "#862c31"
  warning-background: "#f9edcc"
  warning-text: "#715019"
  success-background: "#e1f2e6"
  success-text: "#235639"
  character-selected-border: "#629d87"
  vocabulary-hover: "#eff1f0"
  vocabulary-border: "#d9dcda"
  writing-border: "#7d8b87"
  writing-guide: "#dcdedc"
  writing-ink: "#17656a"
  writing-outline: "#d2d4d2"
  writing-highlight: "#397e66"
  sheet-overlay: "#092e3670"
  dialogue-border: "#dfe1df"
  table-head: "#ebeceb"
  skeleton: "#d8d9d7"
  brand-border: "#84aba9"
  header-muted: "#d2e5df"
  rule: "#a3c2b8"
  rule-guide: "#c9dbd5"
  quiz-night-deep: "#0c3034"
  quiz-on-night: "#eef6f3"
  quiz-on-night-muted: "#a9c6c1"
  quiz-cinnabar: "#c8423b"
  quiz-cinnabar-deep: "#8f2a27"
  quiz-gold: "#e3b54f"
  quiz-gold-deep: "#b4872a"
  quiz-glow: "#ffd27a"
  quiz-paper: "#fbfaf5"
  quiz-correct-border: "#3f8a6f"
  quiz-wrong-bg: "#fbe5e1"
  quiz-wrong-text: "#7d211d"
typography:
  headline:
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "1.875rem"
    fontWeight: 650
    lineHeight: 1.35
    letterSpacing: "-0.025em"
  title:
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "1.375rem"
    fontWeight: 650
    lineHeight: 1.35
    letterSpacing: "-0.025em"
  body:
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "16px"
    lineHeight: 1.6
  label:
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.6
  chinese:
    fontFamily: '"Hanzi Kai", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "1.5rem"
    fontWeight: 450
    lineHeight: 1.7
    letterSpacing: "0.025em"
  lesson-title:
    fontFamily: '"Hanzi Kai", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "2rem"
    fontWeight: 450
    lineHeight: 1.5
    letterSpacing: "-0.025em"
  pinyin:
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif'
    fontSize: "0.95rem"
    lineHeight: 1.7
rounded:
  surface: "0px"
  control: "2px"
spacing:
  "4": "4px"
  "6": "6px"
  "8": "8px"
  "10": "10px"
  "12": "12px"
  "14": "14px"
  "16": "16px"
  "18": "18px"
  "22": "22px"
  "24": "24px"
  "28": "28px"
  "30": "30px"
  "32": "32px"
  "36": "36px"
  "40": "40px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.control}"
    padding: "11px 18px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    rounded: "{rounded.control}"
    padding: "11px 18px"
  button-secondary-hover:
    backgroundColor: "{colors.muted}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.primary}"
    rounded: "{rounded.control}"
    padding: "11px 18px"
  button-ghost-hover:
    backgroundColor: "{colors.muted}"
  button-danger:
    backgroundColor: "{colors.danger-background}"
    textColor: "{colors.destructive}"
    rounded: "{rounded.control}"
    padding: "11px 18px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
    width: "100%"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.surface}"
    padding: "24px"
  current-lesson:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.surface}"
    padding: "28px"
  navigation-item:
    textColor: "{colors.muted-foreground}"
    rounded: "{rounded.control}"
    padding: "13px 14px"
  navigation-item-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
  character-chip:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "6px 12px"
    size: "1.5rem"
  character-chip-selected:
    backgroundColor: "{colors.accent}"
  vocabulary-row:
    backgroundColor: "transparent"
    padding: "14px 0"
    width: "100%"
  writing-canvas:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.control}"
    width: "100%"
  quiz-stage:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.quiz-on-night}"
    rounded: "{rounded.surface}"
    padding: "22px 28px 28px"
  quiz-card:
    backgroundColor: "{colors.quiz-paper}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.surface}"
    padding: "22px 20px 24px"
  quiz-primary:
    backgroundColor: "{colors.quiz-gold}"
    textColor: "{colors.quiz-night-deep}"
    rounded: "{rounded.control}"
    height: "52px"
  quiz-primary-hover:
    backgroundColor: "{colors.quiz-glow}"
  quiz-choice:
    backgroundColor: "{colors.quiz-paper}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.control}"
    padding: "10px 14px 10px 10px"
    height: "58px"
  quiz-choice-correct:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.primary}"
  quiz-choice-wrong:
    backgroundColor: "{colors.quiz-wrong-bg}"
    textColor: "{colors.quiz-wrong-text}"
---

# Design System: Chinese learning

## Overview

**Creative North Star: "The copybook"** (replaces "Bilingual exhibition labels" on 2026-11-15, chosen by the owner after a critique found the earlier look too rounded and generic).

The interface is a practice copybook the learner fills in. Hanzi are set in a regular-script (Kai) face, the model a learner copies, and titles sit one character per ruled practice cell with dashed centre guides. Surfaces are square boxes ruled in the copybook's printed green-teal. Finished work is stamped with a cinnabar seal. The world lends type, palette, density and that one signature move; layout, navigation and controls stay standard so the app remains a working tool.

The system supports brief personal sessions on a phone. Buttons, lists, and navigation use familiar forms; mint identifies selection. Reading, vocabulary exploration, and one-character writing share the same typography and color vocabulary. The selected direction gives the current study task one clear primary action and uses explicit text for availability and partial content.

**Key Characteristics:**

- Kai-script Hanzi with aligned, source-supplied pinyin; titles in ruled practice cells.
- Square geometry: ruled surfaces at 0px, controls at 2px.
- Deep teal as cover cloth and ink, green-teal printed rules, mint selection, cinnabar for seals.
- English controls with visible source and availability labels.
- Flat ruled panels, compact lesson rows, and touch-sized actions.
- Brief state changes that respect reduced motion.

## Colors

The palette combines quiet neutral greys with a deep teal anchor. The frontmatter preserves the implementation's hex values; synthesized tonal ramps in the sidecar are preview aids, not additional application tokens. Light is the reference palette and the values below are its tokens. A dark theme (added 2026-11-03, see **Hub calligraphy and dark theme**) redefines the same token names under `:root[data-theme="dark"]`; components never branch on the theme.

### Primary

- **Deep Teal** (`primary`): header, primary actions, active desktop navigation, writing strokes, and selected text.
- **Teal Hover** (`primary-hover`): primary button hover.
- **Mint Selection** (`accent`): text selection, active mobile navigation icons, and selected character chips.
- **Drawing Teal** (`writing-ink`): live writing strokes and lesson-link hover.

### Neutral

- **Study Ground** (`background`): the page canvas and sticky reader tools.
- **White Reading Surface** (`surface`): panels, source sections, fields, writing canvas, and vocabulary sheet. `primary-foreground` shares this white for text on teal.
- **Reading Ink** (`foreground`): body text and Chinese content.
- **Soft Grey** (`muted`): notices, status tags, and secondary or ghost hover.
- **Quiet Grey Ink** (`muted-foreground`): supporting text, source metadata, and inactive navigation.
- **Quiet Divider** (`border`): field-adjacent row boundaries, separators, and section actions. Vocabulary rows retain their slightly lighter `vocabulary-border` and `vocabulary-hover` treatment.

### Text roles

- **Pinyin Ink** (`pinyin-ink`): printed pinyin throughout the interface, separate from supporting-text ink. The shared `PinyinText` primitive in `components/ui/pinyin-text.tsx` adds tone cues only to already-marked graphemes, including recorded syllable examples.
- **Tone colors** (`tone-1`..`tone-4`): first through fourth tone marks in printed pinyin. Unmarked text retains its inherited ink. Original tone marks, ü, whitespace, punctuation, and Unicode normalization remain unchanged; colors never infer a Hanzi-to-pinyin alignment. All four colors meet (4.5:1) on white surfaces, the study ground, and mint selection.

### Semantic

- **Informational Blue** (`info-background` / `info-text`): informational notices and study status messages that describe state without marking success. Text on this background meets (7:1).
- **Success Green** (`success-background` / `success-text`): completed study states and success confirmations.
- **Warning Gold** (`warning-background` / `warning-text`): partial material, practiced-but-not-mastered states, and availability warnings.
- **Error Red** (`destructive`, `danger-background`, `error-text`): errors, failures, and flagged items.

**Surface details.** `dialogue-border` separates dialogue lines, `table-head` shades source-table headings, `skeleton` fills loading placeholders, and `brand-border` and `header-muted` outline the monogram and quiet the teal header's secondary text.

**Control boundaries.** `control-border` meets (3:1) against white surfaces and the study ground and is reserved for boundaries that must stay perceivable: text inputs, textareas, selects, checkboxes, outlined buttons, and the character-picker search group. Row boundaries, table cells, and other separators stay on the quieter `border`. Focus blue identifies keyboard focus. The warning, error, writing-guide, writing-outline, writing-highlight, selected-chip border, and translucent sheet-overlay tokens retain their specialized source roles. Scrollbars use a neutral `scrollbar-thumb` so page chrome does not compete with study content.

**Printed rules.** `rule` (`#a3c2b8`, dark `#2f5a55`) outlines cards, list cards, sheets, dialogs and practice cells; `rule-guide` (`#c9dbd5`, dark `#244643`) draws the dashed centre guides inside a cell. They are the copybook's printed grid and are decorative boundaries: anything that must meet 3:1 still uses `control-border`.

**Cinnabar.** `cinnabar` is the seal and nothing else in the study UI: it marks finished work and never an error. Gold is reserved for scoring: the quiz, the level star, clean stroke pips, and the brush marks on hub tiles.

**The Selection Rule.** Use mint for selection and deep teal for the task's primary action; retain text labels for status and availability.

## Typography

**Interface font:** the system sans stack in frontmatter, for English, pinyin, digits and controls.

**Hanzi font:** `Hanzi Kai`, a subset of LXGW WenKai GB Medium (SIL OFL 1.1; `public/fonts/`, built by `scripts/prepare-hanzi-font.py`). It covers every Han character in the corpus and the application source plus CJK punctuation, about 176 KB. Its `unicode-range` is CJK only, so Latin and pinyin never use it; a character outside the subset (for example free text in the tutor) falls back to the system stack. It applies to `.zh` and every `lang="zh-Hans"` element through `--font-hanzi-stack`. Regenerate it whenever corpus or interface Hanzi change.

**Character:** English headings are compact and firm; Chinese is brush-derived regular script, larger and lighter. Pinyin uses the interface stack in its own pinyin ink, preserving tone marks and ü.

### Hierarchy

- **Headline:** the page heading role, with balanced wrapping and slightly tight tracking.
- **Title:** section headings; tertiary headings use the same weight and line height at (1.125rem).
- **Body:** ordinary English text, with paragraphs capped at (72ch).
- **Label:** form labels; small supporting text uses the same size with normal weight.
- **Chinese:** source Hanzi; lesson rows reduce this role to (1.35rem), and the large reading preference increases it to (1.8rem).
- **Lesson title:** reader title. The current-lesson title shares its size and weight but retains heading line height (1.35) and positive tracking (0.02em). Vocabulary sheet titles use the same size and weight with heading tracking.
- **Pinyin:** printed pronunciation beside vocabulary or below titles. Never create missing pinyin to fill a visual gap.

**The Bilingual Label Rule.** Keep Chinese and its printed pinyin close and preserve their separate size and color roles; mark Chinese content with its language.

## Layout

The centered application frame caps at (1320px). The mobile header has a minimum height of (76px), with (16px 24px) padding. Main content uses (32px 22px 7.5rem), plus the bottom safe area, leaving room for fixed navigation as text grows. Below or at (420px), side padding becomes (18px) and the Settings text is hidden while its labeled icon remains. The brand link has a 44px minimum activation height. Its decorative monogram retains the existing 34px square and 20px glyph while the adjacent product name grows and wraps at word boundaries with enlarged text.

At (760px), navigation becomes a left rail of (205px) that stays available while content scrolls: it is sticky at the viewport top with a (100dvh) height bound and its own overflow scroll, so every destination stays reachable at short window heights. Main content uses (40px 36px 60px). The home layout remains one column until (1040px), then uses two shrinkable columns with a (36px) gap and a (1.3fr / 1fr) ratio. The reader caps at (900px); writing content caps at (580px), with a square canvas capped at (360px).

Panels use (24px) internal padding and (26px) bottom spacing. Source sections use (28px 24px), becoming (32px) at tablet widths and (24px 18px) on narrow phones. At (1040px), chapter-reader sections use (24px 28px), a (16px) section gap, and tighter bilingual heading and footer spacing. Current-lesson panels use (28px), becoming (36px) on desktop and (25px 22px) on narrow phones. Numeric spacing keys in frontmatter name observed repeated CSS values; the code does not expose a spacing-variable scale.

Vocabulary uses a three-column grid on phones: Hanzi, printed pinyin, and an arrow; the meaning occupies the first two columns below. At (1040px), chapter vocabulary uses four columns for Hanzi, pinyin, meaning, and action, with a (64px) minimum row height. Dialogue places the speaker in a narrow column beside the Hanzi/pinyin reading group on desktop and stacks it above the group on phones. The reader combines Learning/Original source and available Pinyin/Meanings preferences in one wrapping sticky toolbar; device pronunciation remains immediately below, outside the sticky region. Section completion and flag actions share a row, with provenance tertiary. Source sections do not contain a redundant Card wrapper. The desktop chapter header keeps the title, supplied pinyin, and English title beside metadata and provenance. Source tables scroll within their own region; metadata and long content wrap rather than widening the page.

Phonetic scalar arrays use semantic lists without discarding source values or nested drill groups. Desktop contrast groups form a three-column grid; tone rows and other primitive lists use compact aligned columns. Exercise number and prompt share a compact introduction, with supplied instructions and track references nearby. Narrow layouts retain a single reading flow. Other source section types keep their existing generic content presentation; canonical section order, source provenance, and study controls remain unchanged.

### Curated learning and source reference

Learning is the default chapter view. A touch-sized two-button view control
switches between Learning and Original source. Core sections retain canonical
anchors; mixed exercise sections put optional tasks in an internal disclosure,
not a second section with a duplicate ID. Additional practice, name glossaries,
and reference material use native disclosures. Unavailable source items are
explained in a separate collapsed disclosure rather than repeated warning panels.
Only core sections have the study-completion action and count toward core progress.

App-added English learning aids sit beside untranslated Chinese reading,
questions, instructions, and explanations. A single visible attribution identifies
them as learning aids, not textbook translations. The existing Meanings control
hides these overlays; Original source never shows them. Existing source English
and printed pinyin remain authoritative. Measure-word associations appear in
vocabulary rows and details, and remain visible when English meanings are hidden.

Saved positions outside core study reveal the corresponding optional material or
Original source on resume. Source omissions are not treated as deleted records.

### Express Learn layout extension

The new surface inherits the Bilingual exhibition labels system. Keep the teal
shell, white surfaces, mint selection, existing type roles, flat depth, and
spacing vocabulary. HanziPro supplies the interaction reference: grouped study
choices, readable Chinese entries, and adjacent pronunciation controls. Preserve
the brief's close functional resemblance through those patterns while using the
project's owned components. Existing frontmatter remains normative; no Express
colors, fonts, shadows, or radius tokens are introduced by this extension.

The hub presents three stacked, touch-sized navigation rows: **Word list**,
**Grammar**, and **Specialized HSK topics**. Each has a short explanation and a
forward affordance. Nested pages use a visible back link and context heading,
then one selector or category list before the learning material. The screen
sequence and route proposal live in [Express Learn implementation plan](docs/kanban/completed/express-learn-plan.md),
with implementation evidence in [Express acceptance](docs/kanban/completed/express-acceptance.md).

Phone content stays in one reading column above the existing safe-area-aware
bottom bar. At the existing desktop rail breakpoint, retain a single content
column until there is enough room for an optional chapter/category list beside
the material. Do not force the split at tablet widths. Long Hanzi, explanations,
and translations wrap; source tables scroll within their own labeled region.
Selectors discover mounted chapters and configured HSK collections rather than
assuming a 15-chapter or fixed-level layout.

Keep an entire word's printed pinyin next to its Hanzi. Do not divide pinyin into
per-character tiles without a source-provided alignment. Each learning row keeps
Hanzi, pinyin, meaning, and sound in one readable group. Source details belong in
a disclosure or detail sheet, with a visible lesson reference. Synthetic sound
and app-authored English retain distinct, plainly visible attribution.


## Elevation & Depth

There are no box shadows. Depth comes from white surfaces on the neutral study ground, grey borders, and the translucent teal vocabulary overlay. Layering is explicit: reader tools (z-index 10), mobile navigation (20), the tutor launcher (30), the tutor panel (40), overlay (50), sheet (51), the tutor's history popover (61), and the focus-revealed skip link (100). Popovers and select menus are flat like every other surface: a border, no shadow.

Shared motion uses fast (110ms), feedback (130ms), overlay (160ms), and reveal (180ms) tokens, with `cubic-bezier(0.16, 1, 0.3, 1)` for arrivals and a shorter ease-in exit. Vocabulary sheets use their own calmer pair: 240ms entrance and 180ms exit, with the backdrop fading on the same schedule so panel and overlay leave together. Newly mounted page content has a (140ms) opacity-only appearance; reading sections do not animate on scroll. Controls, navigation, tabs, and selected characters use color and border transitions rather than hover lifts. Vocabulary sheets enter with (22px) travel on phone and desktop; the desktop animation retains horizontal centering. Overlays, popovers, and disclosure content have brief opacity feedback without height tweening. Review's explicit answer reveal unfolds by (8deg) around its top over (180ms), keeping the Hanzi front stationary. Writing stroke fade remains (200ms); no CSS transform touches the drawing surface. Reduced motion removes CSS animations and transitions and sets writing stroke fade to zero; meaningful labels and status icons remain.

The full-corpus character picker is the deliberate exception: it opens and
closes without an entrance/exit animation. Its grid renders whole
four-character rows in a window around the scroll position; every option
stays reachable through search, keyboard navigation (`aria-setsize` covers
the complete result), and assistive technology, while only the mounted rows
pay layout and paint cost. Dense setup must not hide the picker behind a
nearly transparent animation frame.

**The Flat Surface Rule.** Separate reading surfaces with tone, spacing, and printed rules; retain the implementation's absence of shadows.

## Shapes

Square. Two radii exist: `--radius` (0px) for every ruled surface (cards, panels, source sections, night panels, dialogs, sheets, the quiz stage, the tutor panel) and `--radius-control` (2px) for everything a finger presses or reads as a tag (buttons, fields, chips, segmented options, status tags, notices, seals, the handwriting canvas). Tailwind's named radii (`rounded-xs` to `rounded-xl`) are remapped onto these two in `app/styles/tokens.css`, so registry primitives come out square without edits. Write `rounded-(--radius)` or `rounded-(--radius-control)`; a literal pixel radius is drift.

Three shapes are deliberately round because they are pictures, not interface: the header's sky theme switch, the quiz's listen button and lantern art, and small dots. The outlined brand mark stays a 34px square. Vocabulary sheets are capped at (85dvh); desktop width is `min(500px, calc(100vw - 48px))`.

## Components

### Copybook primitives (2026-11-15)

- **`HanziCells`** (`components/ui/hanzi-cells.tsx`, styled in `ui.css`): sets a string one character per ruled square with dashed centre guides. Cells share their rules, wrap as rows, and size from the font size of their container (`--cell`, 1.5em). Assistive technology reads the unbroken text once; the cells are `aria-hidden`. Used for the Home current-lesson title, lesson catalog titles and the reader title. Use it for titles and single words, never for running text.
- **`Seal`** (`components/ui/seal.tsx`): a small cinnabar square with one Kai character (完 by default), tilted -4°, pressed in over 240ms. It is decorative and always sits beside the status in words. It marks studied sections, lessons with studied sections, clean finished writing, and filled goal cells.
- **Night panel as cover.** `.night-panel` is a copybook cover: solid `night`, one printed frame inset 6px, no gradient glow. Its primary action (`data-tone="gold"`, name kept for compatibility) is a paper-white button with `night-deep` text; inside the quiz the same tone stays gold.
- **`Progress cells`.** `<Progress cells>` draws a small goal as one practice cell per unit, stamping each finished unit with a seal; it keeps the `progressbar` role and values. The writing goal uses it. The bar form remains for larger counts.
- **Quiet zeros.** A lesson row shows no studied badge until a section is studied, and the Lessons cover shows its counters only once something is started.
- **Tutor tab.** Below 760px the tutor launcher is a slim tab on the right edge (about 30px wide, 48px tall) sitting in the page margin, so it does not cover controls; from 760px it is the labelled button in the corner.

### Study flow changes (2026-11-15)

Requested by the owner.

- **One section at a time.** Learning shows a single core section per page, with
  a pager beneath it (position bar, Previous, "Section N of M", Next section).
  The other sections stay in the document, hidden, so anchors, resume, saved
  positions and the section map still work: each of them turns the page. Optional
  practice and the unavailable-material disclosure appear on the last page. A
  link switches to all sections on one page for that visit. Original source is
  always the full page.
- **Review fills itself.** On opening Review, the smart queue tops the pile of
  never-rated cards up to ten from the learner's own records: quiz misses first,
  then flags, then words containing a character written with mistakes, then
  words from lessons with a studied section; up to three characters written with
  mistakes also return as writing recall. It says what it added and why, every
  addition can be taken back, and one control turns it off (a per-device
  setting). Manual adding and flags are unchanged. This replaces the earlier
  explicit-enrollment-only rule; quizzes and playback still never enroll
  anything directly.
- **Meaning check.** A recognition card first asks "Which meaning is it?" with
  four meanings drawn from the deck (keys 1 to 4), or "Reveal without choosing".
  The result is stated in words and suggests a rating; the four ratings keep
  equal emphasis and the learner still chooses. Decks with fewer than four
  meanings fall back to the plain reveal.
- **One row per word in search.** When the source lists a word twice with
  different senses, search shows one row with each sense and its part of speech,
  and every source occurrence.
- **Tutor disabled.** The AI tutor is off unless a build sets
  `NEXT_PUBLIC_TUTOR_ENABLED=true`: no launcher, no Settings section, and
  `/api/tutor/*` answers 404. The AI tutor section below describes it when enabled.

### Required component foundation

Owner-approved implementation policy, added on 2026-10-14. This section records
the adopted component foundation and requirements for future UI work. Historical
measurements elsewhere retain the context of the critique that informed the
implementation.

- Use shadcn/ui as the default foundation for standard controls and surfaces.
  Own and customize its source in `components/ui/`, and import these shared
  components from feature code. Extend shared variants when a repeated need
  arises, rather than duplicating markup and styles in each feature.
- Build on the existing Radix primitives when selecting shadcn implementations.
  Use the official `Select` for selection menus, as requested by the owner on
  2026-10-14. Preserve visible labels, keyboard operation, focus restoration,
  touch-sized options, and bounded scrolling menus on phones.
  Use shadcn `Tabs` for compact in-page scopes such as the vocabulary source
  search's type and language filters. Keep visible labels, keyboard operation,
  and touch-sized triggers.
- Route both buttons and links styled as actions through the shared `Button`
  component and its variants. Consolidate manually assembled `.button-*` usage
  during the remediation pass.
- Theme the primitives with the existing teal, mint, white, focus, warning, and
  error tokens. Keep the flat surface treatment, Chinese-capable typography,
  Hanzi/pinyin hierarchy, and touch-sized controls. Centralize shared sizes,
  spacing, radii, colors, and interaction states; do not paste a new palette or
  add default card shadows when adopting components.
- Keep lesson readers, vocabulary rows, character selectors, handwriting
  canvases, and phone navigation as product-specific compositions of shared
  primitives. Component adoption must preserve canonical content and order,
  local persistence, explicit enrollment, and source provenance.

| Interface pattern | Required shared foundation | Implementation purpose |
|---|---|---|
| Buttons and action links | `Button` and common variants | Consistent size, spacing, focus, disabled and loading states |
| Form controls | `Input`, `Textarea`, `Checkbox`, `Select`, `Field`, `Label` | Consistent labels, descriptions, validation and keyboard behavior |
| Search scope filters | `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` | Compact, mutually exclusive in-page search scopes with accessible panels |
| Informational and failure notices | `Alert` with explicit variants | Consistent severity, recovery guidance and status announcements |
| Vocabulary overlay | Shared `Dialog` / `Sheet` composition | Consistent overlay, title, description, close control and focus restoration |
| Panels and informational tags | `Card`, `Badge`, `Separator` | Flat surfaces, meaningful status labels and predictable spacing |
| Loading and empty states | `Skeleton`, `Empty` | Consistent feedback and useful next actions |

Use visible labels and help text for essential instructions. Placeholder text
must meet normal text contrast requirements. Give peer review ratings equal
visual priority and explain them through recall; reserve primary emphasis for
the current task's action. Render failures through the shared error variant.

Adopting shadcn does not resolve layout or information hierarchy automatically.
The 2026-10-14 remediation addressed tablet overflow, phone writing layout,
metadata clutter, navigation location feedback, color semantics, and the smaller
consistency findings recorded in the critique. Apply the same care to future
layout and interaction work.

### Required iconography

Use `lucide-react` for every interface icon. The current implementation uses a
thin shared mapping; extend it or use Lucide components directly. This is
an explicit owner requirement following the Review and Settings glyph critique.

| Current icon key | Lucide component |
|---|---|
| `home` | `House` |
| `book` | `BookOpen` |
| `pen` | `PencilLine` |
| `review` | `History` |
| `settings` | `Settings` |
| `arrow` | `ArrowRight` |
| `close` | `X` |
| `search` | `Search` |
| `check` | `Check` |
| `back` | `ArrowLeft` |
| `filters` | `SlidersHorizontal` |
| `previous` | `ChevronLeft` |
| `next` | `ChevronRight` |
| `express` | `Zap` |
| `quiz` | `Gamepad2` |

Use 22px navigation icons, a shared 2px stroke width, inherited control colors,
and centered alignment. Express any purposeful size changes through shared
variants. Keep decorative icons hidden from assistive technology and label
icon-only controls. Check actual rendered glyphs in active, inactive, disabled,
and focus states on phone and desktop. The interface-icon rule applies to UI
symbols; Hanzi Writer geometry and canonical textbook material retain their
separate content and licensing requirements.

### Buttons

Confident, readable controls use a minimum height of (44px), a (9px) icon gap, weight (600), size (0.9rem), and line height (1.4). Primary buttons use teal with white text. Secondary buttons use white with grey borders; ghost buttons have transparent backgrounds. Outlined buttons use the `control-border` so their boundary stays perceivable. Destructive buttons use pale red with destructive text. Only primary, secondary, and ghost variants have explicit hover color changes; the destructive variant has no separate hover color in the source.

All interactive elements share a (3px) focus-blue outline offset by (4px). Disabled buttons retain their geometry, usually at opacity (0.55); saved section status and disabled recall ratings retain full text contrast. Current-lesson actions span their panel; writing places its full-width primary action before the canvas and secondary controls after feedback.

### Chips

Character chips are direct one-character targets, with minimum width and height (52px). Selected buttons use mint and the selected-chip border. Vocabulary-sheet character links retain the unselected white style. Status tags are smaller informational labels with normal or warning colors; they are not touch actions.

### Cards / Containers

White, flat panels frame one study unit. Their shared surface radius and padding establish the main container grammar. Source sections preserve heading space and separate footer actions with a quiet divider border. Lesson catalog entries are individual bordered cards (revised 2026-11-03); their metadata explicitly labels `Extraction:`.

### Inputs / Fields

Inputs, selects, and textareas use white backgrounds, a (1px) `control-border` that meets (3:1), field corners, minimum height (44px), and (10px 12px) padding. Carets use teal. Labels stay visible above fields. Checkboxes are (20px) with the same `control-border` within touch-sized label rows. Feedback appears in nearby text or notices; no separate field-error border treatment is implemented.

### Navigation

Desktop links pair (22px) Lucide icons with English labels. Active destinations use teal fills and white text; inactive links use quiet ink and soft-grey hover. The fixed mobile bar contains Home, Learn, Practice, Review, and Search. Learn groups Textbook lessons and Express Learn; Practice groups Handwriting and Quiz. The two hubs use flat, divider-separated navigation rows with an icon, a clear label, a short explanation, and a forward affordance. Below an 18rem container width, rows place their icons above full-width text so narrow screens and enlarged text retain readable activity names. An optional Continue action restores the latest saved activity within that group using the existing study-position records; Quiz retains its own unfinished-run continuation on its setup page. Desktop navigation keeps its original links, labels, order, icons, and separator. The mobile bar’s flexible items have a 4em basis relative to their label text, a min-content width, and minimum height (48px). They share one row at the default text size and wrap into additional rows when enlarged labels need room. Keep complete labels readable, derive accessible names from the visible text, and retain all five destinations. Main-content clearance and the phone section-map offset scale in rem so expanded navigation does not obscure the end of a task. Active icons get a mint backing. Mobile label text is (0.75rem) at weight (600), an observed compact exception to the body scale. Settings remains a secondary rail link and a phone header link. All destinations, including Vocabulary and Settings, use route-aware `aria-current` treatment.

At enlarged text sizes, desktop labels may wrap within the fixed rail and their
icons must not shrink. Vocabulary scope fieldsets shrink to the available
reading column so their touch-sized tabs wrap instead of widening the document.

Each document title identifies its task. Lesson, Express chapter, grammar-detail,
and topic titles use the corresponding source or reviewed collection heading;
titles never include learner records or search terms. Scrollable source-table
regions include their section and entry context so repeated tables remain
distinguishable in landmark navigation.
Status badges wrap within their available width when text is enlarged; a
status label must never expand the document beyond the viewport.

The owner-approved mobile grouping of 2026-11-03 replaces the earlier five-slot
arrangement. `/lessons/*`, `/appendices/*`, and `/express/*` select **Learn**;
`/writing` and `/quiz/*` select **Practice**. `/vocabulary` selects **Search**.
The desktop **Express Learn** and **Vocabulary** links retain their own selection.
Source search also remains reachable through the visible **Search source** link
in Express. Existing study routes, Home continuation, and the Home Quiz shortcut
remain available.
Choose Lucide `Zap` for Express and `Volume2` / `Square` for pronunciation and
stop, at the existing shared stroke and control sizes.

### Vocabulary and Writing

Vocabulary rows align Hanzi and printed pinyin, place supplied meanings beneath, and open a focused sheet. Its compact heading groups Hanzi, original pinyin, and independent pronunciation, leaving room for Close. Meaning follows, then combined source metadata, individual-character practice, explicit review enrollment, and provenance. Writing groups selected-character status with the resolved source word and printed pinyin before its previous/picker/next controls and primary practice action. Both character and source-word pronunciation remain independent controls. The canvas guides are interface geometry; licensed stroke geometry remains distinct from textbook diagrams. The sidecar's writing example shows only this interface frame.

Reading-list rows carry writing status as a compact cue inside the meaning cell: an icon with hidden text when neutral, icon plus text when finished, so lists stay dense and finished work stays distinguishable without color alone. The full badge remains in the sheet, the picker, and practice summaries, and the explanatory key is a labeled disclosure (inside Find and filter on Express word lists). Character-practice links carry a validated same-origin return destination, and writing shows a contextual Back action built from it; the source search keeps its submitted term, scopes, and selected entry in the URL so Back, reload, and the practice return restore the study context.

Vocabulary search results use the same stacked row composition as Express,
independently of pronunciation availability: Hanzi, nearby printed pinyin, then
meaning, writing cue, and source-occurrence count with explicit gaps. A flat
white list surface uses the existing 20px inset (12px on small phones), inset
dividers, and centered detail/flag actions. Both All and Vocabulary scopes use
this composition; lesson desktop columns retain their own layout.

### Device pronunciation across study screens

Lessons and Writing reuse the Express device-speech adapter, local Mandarin
voice requirement, current speech rate, and visible Device pronunciation notice.
Lesson catalog titles, reader titles, vocabulary (including its detail sheet),
dialogue lines, and complete Chinese source text offer separate 44px play/stop
buttons. Lesson vocabulary retains its desktop columns and stacks Hanzi, pinyin,
and meaning below 760px to leave room for the sound and flag controls. The catalog's
sound button is a sibling of the navigation link. Nested examples and tables
retain their source structure; pinyin, English, nulls, and incomplete grammar
templates have no synthesized source-text button.

Writing places pronunciation beside the selected character and resolved source
word. Selecting another character cancels speech; changing lesson/view or
leaving a study screen also cancels it. Playback is explicit and never marks
study complete, enrolls a review card, or starts a handwriting attempt. Existing
tokens, flat surfaces, language labels, and keyboard focus styles apply.

### Recorded phonetic examples

The initials/finals lists in Lessons 1–3 keep their exact source pinyin and IPA,
with an adjacent 44px recording control and a visible **Example:** syllable.
These are complete recorded syllables, including carrier initials where needed,
and are labeled as app-added examples rather than isolated phonemes or textbook
audio. The 56 source entries map to 55 unmodified, locally served MP3s from the
Unlicense pinyin-sound collection; source commit and hashes live in the audio
manifest, with licensing under `public/phonetics/`.

Auto-fitting columns keep text and controls together at phone and desktop
widths. Playback loads only on request, works without a local synthesis voice,
has play/stop and recoverable failure states, and shares cancellation with
device speech. Changing views or leaving the screen stops both. Recordings
retain their original speed and are excluded from service-worker precaching.

### Saved study status and flags

Success green (`success-background` / `success-text`) identifies studied reading
sections and finished writing with no mistakes. Warning gold identifies finished
writing with one or more mistakes. Soft grey neutrals identify unfinished work.
Review presents loading, storage failure, no enrollment, cards due, and caught-up
as distinct states; caught-up names the next scheduled review, and enrollment
guidance appears only when nothing is enrolled. The restore flow previews
filename, export time, schema version, and per-store additions/replacements
before its confirmation is enabled, and a changed local overlap re-opens the
preview for fresh confirmation.
These status colors use explicit words and icons; mint continues to identify
selection, and an inset outline identifies the selected writing character
without replacing its saved status color.

Shared success, warning, and error notices pair their existing words with a
decorative Lucide check or warning icon; routine information stays iconless.
Handwriting's live feedback distinguishes a correct stroke, retry, clean saved
completion, and saved completion with mistakes, using green/gold ink and a
small icon without moving the canvas. Saved completion appears only after the
existing device write succeeds. Review's caught-up state adds a quiet check;
Again, Hard, Good, and Easy retain equal secondary-button emphasis and describe
recall, not a correctness grade. Exercise saves stay ungraded when no key
exists, become scored when supplied keys produce deterministic 0–100 practice
feedback, and are self-rated for personal speaking and writing; none of these
scores are review ratings.

Bookmarks use Lucide `Bookmark` and destructive red with a visible or accessible
Flagged label. Lesson map tiles keep their studied background and check mark when flagged,
with a separate red bookmark in the corner. Character picker flags use a red icon and border, preserving
the green/yellow/neutral writing background. Every flag is a separate 44px control
with `aria-pressed`; never nest it inside a vocabulary detail trigger.
For text-labeled flags, the accessible name includes the complete visible
**Flag for later** or **Flagged** wording before the source-item context.

The lesson minimap is a compact five-column grid of 44px numbered links, retaining
canonical section order and numbering even when Learning omits source sections.
At widths of 1100px and above it occupies a 244px sticky right sidebar beside the
reader. Below that breakpoint it opens in a shared nonmodal Popover from a 52px
circular Lucide grid button. On phones the button clears the bottom navigation
and safe area; tablets without the bottom bar use a 24px bottom offset.

A deep-teal inset outline identifies the current section. Green with a check
identifies studied sections; a red bookmark independently identifies flagged
sections. Unfinished sections stay white. Full titles and status are accessible
on every link, with a shared title/status preview for the current, hovered, or
focused section and a compact icon key. The numbered grid has bounded scrolling
for long lessons; it replaces the redundant section dropdown and full-width map
with its paired dividers. A flagged-only filter preserves source numbers and has
an explicit empty state. Map links jump to and focus the section, save the reading
position, and close the mobile popover. Escape restores focus to the circular
trigger; clicking outside dismisses the nonmodal popover. Lesson catalog rows retain saved studied-section
counts and independent flag counts.

Vocabulary rows and character practice links use the same saved writing status
in Lessons, Express, and Writing. The writing picker and selected-character
summary repeat that status. Words remain unfinished until all their Han
characters have finished practice. Handwriting has no manual completion toggle;
grammar/sentence reading and lesson sections retain explicit studied controls.

The named writing-surface group refers to its live feedback. If touch input is
cancelled or the window loses focus during a stroke, discard that unfinished
stroke and resume at the same stroke number without adding a mistake. Keep the
same attempt, previously completed strokes, and existing mistake count. A second
finger cannot take over the active stroke. The next valid gesture works without
requiring Restart.

Settings distinguishes unavailable textbook audio and printed diagrams from
app-added recorded syllable examples and device pronunciation. Its source and
license summary links the existing recording attribution and Unlicense file as
well as the stroke-data license.

### Express Learn compositions

- **Word list:** use a visible Chapter label with the shared `Select`, retaining
  canonical chapter titles and numeric order. Rows show Hanzi, printed pinyin,
  meaning, and a separate 44px sound button. Keep the row's detail trigger and
  sound button as siblings; never nest a button in the current VocabularyList
  row button. Preserve supplementary and proper-name group labels.
  Assign Hanzi, pinyin (including its missing-content label), and supporting
  metadata to three explicit grid rows. Center the detail arrow across all
  three rows beside the sound and flag controls; stack metadata with a 4px gap
  so wrapped meanings and writing cues retain their spacing in words and topics.
- **Grammar:** three labeled navigation rows lead to Word grammar, Phrase
  grammar, and Sentence grammar. Detail pages group a source heading, Chinese
  explanation, supplied English or attributed learning aid, source tables, and
  examples. Optional secondary tags may cross-reference another grammar group
  without duplicating the canonical record or suggesting missing examples exist.
  Collection study actions share the navigation text's horizontal inset: 24px,
  reducing to 18px at the existing 420px phone breakpoint.
- **HSK topics:** numerically ordered level rows lead to topic rows and source
  learning entries. HSK 1 has reviewed selections; configured later levels say
  Upcoming and have no actionable empty course. Show actual collection counts.
  The title **40 essential sentences** requires 40 validated distinct selections;
  partial collections use their actual count and explicit draft status.
- **Pronunciation:** compose `Button` with a labeled Lucide sound icon. A screen
  note says **Device pronunciation** with a short availability status; the
  explanation of synthesized audio, voice-setup guidance, and **Recheck voices**
  live in a labeled disclosure, while failures keep announcing outside it. The disclosure remains available when a voice is ready.
  Allow one active item, show a stop control while speaking, and announce failure
  without moving focus. Never autoplay on page, row, or category entry.
- **Feedback:** shared `Skeleton`, `Empty`, and error `Alert` distinguish loading,
  no matching results, uncovered material, and source-access failure. Missing
  pinyin says **Pinyin not supplied**; missing English says **Meaning not
  supplied**. Place connection and retry guidance near the affected list.
  Material search, chapter, and flag controls sit behind a labeled disclosure
  whose summary names the active query and filter state; opening it never resets
  the learner's input.
- **Accessibility:** retain 44px controls, language attributes, visible labels,
  keyboard focus and sheet focus restoration. Meanings and text-size preferences
  apply to the new learning entries. Do not require audio, color recognition,
  hover, or per-character pinyin alignment to understand a record.

These product-specific compositions consume the shared primitives and current
token frontmatter. The component-preview sidecar is an illustrative frame.
[Express acceptance](docs/kanban/completed/express-acceptance.md) records implementation evidence
and device-pronunciation limits.

### Quiz extension

Requested by the owner on 2026-11-03 as an explicitly gamified, opt-in surface.
`/quiz` keeps the study ground, white surfaces and mint selection for setup:
game tiles, chapter toggles, segmented length and lantern choices, a teal start
panel with a gold primary action, and recent runs. `/quiz/play` moves onto a
deep-teal **night stage** (`primary` with a faint lantern glow from above)
where paper-white cards (`quiz-paper`) carry the question. The stage adds a
small game palette, declared only on `.quiz-setup` and `.quiz-stage`: cinnabar
lanterns (`quiz-cinnabar`), gold score and actions (`quiz-gold`), warm glow
(`quiz-glow`, also the stage's focus outline), and light text on teal
(`quiz-on-night`, `quiz-on-night-muted`). Correct answers use mint with
`quiz-correct-border`; misses use `quiz-wrong-bg` with a cinnabar border.
The night, gold, glow, and cinnabar values were promoted to shared `:root` tokens on 2026-11-03 (see Bold unification); paper, correct, and wrong tokens stay quiz-only. On phones the stage bleeds to the content
edges; from (760px) it becomes a centered (720px) panel with `quiz-stage`
corners. Choice buttons stack on phones and pair into two columns for Chinese
answers, and for English answers from (760px).

Quiz motion is the system's one expressive exception. Points, lanterns, the
seal, and the fuse use their own durations (roughly 360ms–1.1s for responses,
2–4s for ambient sway and flicker) and a spring easing
`cubic-bezier(0.34, 1.56, 0.64, 1)` for drops and correct picks. The shield's
mint glow and the reward pulse's expanding gold ring are the only shadow-like
effects; they are light, not elevation.

Health is a row of paper lanterns that sway, flicker, snuff out with a smoke
wisp on a miss, and relight on a five-answer streak. A cinnabar 好 seal stamps
the card on a correct answer; a firecracker fuse burns down the 10-second speed
bonus; a combo flame grows from ember to blaze at ×2 and ×3. Finish scenes show
lanterns rising through fireworks or the last lantern going out. These authored
SVGs are illustrations, not interface icons: controls (quit, power-ups, rating,
navigation) keep Lucide icons, and every state is also stated in text and
announced politely. Reduced motion stops all quiz animation; the flash-card
back face appears without the 3D turn and the finish scene stays static.

Quiz entry points are the existing secondary desktop rail link, a Home utility
button, and the mobile Practice hub. All four games are playable; a game whose
requirement is missing (Listen and pick without a local Mandarin voice) stays
selectable, states the requirement on its tile in warning text, and disables
Start with a reason. The quiz never marks study,
enrolls review cards, or changes handwriting status.

### Bold unification (2026-11-03)

Requested by the owner so the whole product shares the quiz's bold character.

- **Shared night palette.** `night`, `night-deep`, `on-night`, `on-night-muted`, `gold`,
  `gold-deep`, `glow`, and `cinnabar` live in `:root`. `.night-panel` is the shared
  hero surface (a deep-teal copybook cover with one inset printed frame; see Copybook primitives) used by Home's current lesson,
  the Lessons hero, the writing goal strip, and the quiz start panel. Its primary action
  is set with `data-tone="gold"` on the shared `Button` (registry source stays
  untouched); since 2026-11-15 that tone paints paper-white outside the quiz.
- **Selection.** Mutually exclusive choices (tabs, view toggles, segmented controls,
  quiz modes and chapters, navigation) are marked by a filled deep-teal indicator with
  white text. Mint remains for the mobile navigation backing, text selection, character
  chips, and search-filter tiles.
- **One segmented frame.** Every exclusive choice (shared `TabsList`, `SlidingGroup
  segmented`) is framed by a single `[data-segmented]` rule in `app/styles/ui.css`: white
  ground, 1px `control-border`, `--radius-control` frame, 3px inset, 44px options at button size and
  weight 600. Feature CSS may place a control but never restyle it. The phone filter
  dialog keeps its own full-width tile layout.
- **Single owner per shared pattern.** `NightPanel`, `Progress` (one 6px bar, `night` or
  `light` tone) and `ListCard` (also the Express hub rows) live in `components/ui` and are
  styled only in `app/styles/ui.css`, alongside the segmented frame. Feature stylesheets
  (`lessons.css`, `writing.css`, `reader.css`, `quiz.css`) may place them, never restyle
  them; `npm run ui:ownership:check` (part of `lint`) fails when they do.
- **Sliding indicator.** `SlidingGroup` and the shared `TabsList` render one decorative
  indicator that glides (420ms, `--motion-ease-glide`) to the selected option using
  transforms; the first paint is untransitioned, and the selected option paints its own
  fill until the indicator is measured. Desktop and mobile navigation use it too.
- **Motion.** New tokens: `--motion-glide` (420ms), `--motion-rise` (300ms), and
  `--motion-ease-glide`. Route content and tab panels rise 8-10px while fading in;
  switching Learning/Original source rises the first two sections; arrows lean 4px on
  hover; buttons and rows press to 0.98. Reduced motion removes all of it.
- **Lessons.** The catalog opens with a night hero (lessons started, sections studied,
  one gold continue action) and shows each lesson as a card with a progress trail along
  its bottom edge, the lesson number in the English line, and the word count.
- **Reading comfort.** Section titles sit in a deep-teal band; field labels become
  quiet tags; dialogue speakers are mint tags on alternately tinted lines; drills and
  tables get tinted grounds. Source text, order, and pinyin are unchanged.
- **Writing rewards.** A night goal strip shows today's finished characters against a
  goal of five, the day streak, and a level (100 XP per level; 10 base, one per stroke,
  10 for a clean character). Stroke pips fill gold as strokes land, a flame counts runs of
  clean strokes, and finishing a character releases confetti (large when clean). All
  of it is derived from saved attempts and hidden or static under reduced motion.
- **Quiz fit.** The play stage is exactly one viewport tall below the app chrome, so the
  page never scrolls; only a very short viewport scrolls inside the stage.

### Hub calligraphy and dark theme (2026-11-03)

Requested by the owner.

- **Hub tile marks.** Home's Review, Quiz and Saved tiles and Express's Word list,
  Grammar and Topics tiles carry a two-character calligraphic mark in the top-right
  corner instead of a typed Hanzi with pinyin. Brush forms are baked from Zhi Mang
  Xing and seal forms from the Kaiyuan small-seal set (both OFL; texts and pinned
  sources in `components/ui/hub-glyphs.LICENSE.md`) by `scripts/generate-hub-glyphs.mjs`
  into `hub-glyphs.generated.ts`, so no webfont loads. The marks are decorative
  (`aria-hidden`); the tile's English title is its name.
- **Ink bleed → gather.** Hovering with a mouse (or keyboard focus) floods the tile with
  ink from the pointer's entry point and inverts it. The brush mark swells, runs and
  disperses into the spill and is fully gone before the seal appears; the seal-script
  form of the same word then gathers out of drifting ink drops that pull together
  through one displacement, blur and threshold filter, and settles into cinnabar or
  gold. No brush residue forms the seal, and there is no outline drawing, no falling
  chips and no gleam. The seal is scaled and centred onto the brush's bounding box, so
  the word changes script in place. The whole turn takes about 0.6s (a 1.7s timeline
  played at 3x); leaving rewinds faster from wherever it is. Both scripts are large
  (about 120px tall, up to about 215px on featured tiles), tilted -12°, and bleed past
  the tile's top-right corner; tiles reserve headroom so titles stay clear. Where the
  settled seal covers the tile's words, an inverted copy of the text shows through the
  seal's own outline, cut as a mask when the hover starts, so words stay legible.
  On touch, a quick tap navigates without the effect; pressing and holding for about
  250ms plays it from the finger and holds the tile (lifting rewinds it, and a second
  tap navigates). On a coarse-pointer phone, the first tile to reach the middle of the
  screen plays it once per device as a reveal, tracked by one `localStorage` flag. Reduced
  motion replaces it with a 220ms
  cross-fade. Colors come from `--hub-*` tokens in `ui.css`, the tile's single owner.
- **Dark theme.** `lib/ui/theme.ts` resolves Light, Dark or Match device; an inline
  pre-paint script sets `<html data-theme>` so nothing flashes. The choice is a
  per-device convenience in `localStorage`, not a learner record. Dark tokens keep the
  teal identity: background `#0d1d20`, surface `#142a2e`, primary `#8ccfc0`, night
  `#16484d` with a faint edge, cinnabar `#e2665e`; the quiz overrides its paper and
  answer tokens. Night panels, the header and pressed choices use `night` in both
  themes so their light text stays readable.
- **Theme switch.** The header carries a 58×33 sky window (an illustration, not an
  icon): to dark, the sun sinks behind the front cloud bank, the sky deepens, the
  clouds part and the moon rises through them before the stars come out; to light,
  the order reverses. The page cross-fades through a view transition while the
  switch keeps animating live. Settings offers the same preference as a segmented
  **Appearance** control. Choosing the device's own theme from the header returns
  to Match device.
- **Listen and pick.** The quiz's fourth game plays a word through device
  pronunciation and offers four Hanzi whose toned pinyin all differ. The card holds
  one 96px night play button (gold icon, ink rings spreading while it speaks); after
  answering it shrinks to a 56px replay beside the prompt so the solution fits.
  Playback is always a tap or Space, never automatic.

### AI tutor (documented 2026-11-15)

Recorded from the shipped implementation in `components/tutor/` and
`app/styles/tutor.css`, the tutor's single style owner.

- **Launcher.** A fixed night-toned `Button` (z-index 30) carries a gold-outlined
  seal and a text label: a corner button from 760px, a slim right-edge tab below. The seal fills gold while the panel is open and breathes while a reply
  streams with the panel closed. On phones it clears the bottom navigation and
  safe area and stacks above the lesson section-map button; it is hidden while
  the panel is docked.
- **Panel.** A nonmodal `aside` labeled **Chinese tutor** (z-index 40) that never
  blocks the page behind it. Below 760px it is a bottom sheet,
  `min(88dvh, 760px)` tall with square corners. From 760px it is a
  floating window with square corners that can be dragged by its header
  and resized, including with arrow keys. From 1040px it can dock as a 400px
  right column that narrows the page instead of covering it. Escape closes it.
  The conversation lives in the app shell, so it survives navigation.
- **Chrome.** A 60px `night` header band holds the seal, New chat, the history
  popover, dock/float, and Close as labeled ghost icon buttons. The panel
  separates from the page with `control-border` and the night band; it has no
  shadow.
- **Conversation.** The message list is the panel's only scrolling region.
  Replies offer Copy and Retry; waiting is a text status announced to assistive
  technology, and the reasoning trace stays readable as text.
- **Composer.** One labeled message field with Attach images, Voice input, and a
  Send action that becomes Stop reply while streaming. Attachment and request
  errors appear in error text beside the field. Model and reasoning effort use
  the shared `Select`.
- **Motion.** Entrances reuse the shared tokens: `--motion-reveal` for the
  floating window, `--motion-sheet-enter` for the sheet, and `--motion-glide`
  for the dock. Reduced motion removes them with every other animation.
- **Tokens.** Existing night, gold, surface, mint, and semantic tokens only; the
  tutor adds no colors, radii, or shadows.

### Tailwind v4 implementation rules (2026-11-03)

Feature code is styled with Tailwind utilities. Requested by the owner after the
CSS-to-Tailwind migration; these are the rules that kept it visually identical to
the previous build.

**Syntax**

- Font sizes from tokens use `text-(length:--type-label)`. `text-(--type-label)` is
  parsed as a color, and arbitrary sizes such as `text-[1.25rem]` fail
  `npm run ui:foundation:check`. Colors from variables use `text-(color:--x)`.
- Radii, durations and similar tokens use the variable shorthand:
  `rounded-(--radius)`, `duration-(--motion-feedback)`. Prefer a named token
  (`rounded-card`, `text-on-night-muted`) from `app/styles/tokens.css` over a variable.
- Breakpoints are `xs` 420px, `md` 760px and `lg` 1040px (`max-md:`, `md:`, `lg:`);
  use `max-[Npx]:` only for a legacy breakpoint with no token.
- Keep units as the legacy CSS had them. A control that was `44px` is `w-[44px]`, not
  `w-11`: rem utilities scale with 200% text and broke the phone reflow test.
- `hover:` is wrapped in `@media (hover: hover)`, so touch devices never get it;
  `translate-*` and `scale-*` set the `translate` and `scale` properties, not
  `transform`. Do not combine them with a `transform:` rule on the same element.
- Negative values are `-m-1`, not `m--1`. Never rewrite tokens inside string values
  (`"large"` is data, not a class).

**Cascade and layering**

- Feature CSS in `app/styles/*.css` is unlayered; only the bare-element resets in
  `base.css` sit in `@layer components`. Unlayered CSS beats Tailwind utilities
  whatever the specificity.
- So a utility on an element that unlayered CSS already styles loses silently:
  `[data-slot="button"]` (display, padding, font, radius, gap), `.pinyin`, `.zh`,
  `.small`, `.night-panel`, `[data-slot="empty"]`. Override with `!` (`justify-between!`,
  `p-7!`) or move the rule into an owned CSS rule such as `.vocab-row`,
  `.character-chip[data-slot="button"]` or `.character-picker-trigger[data-slot="button"]`.
- Do not wrap `ui.css` or the button primitive in a layer to make utilities win; it
  changes tabs, fields and every Button's geometry.
- Before declaring a conversion done, compare computed styles against the previous
  build at 390px and 1280px in both themes. A utility that is present in the class
  list but overridden looks identical in the markup and different on screen.

**Structure**

- Recurring patterns are components (`NightPanel`, `ListCard`, `HubTile`, `Empty`,
  `Badge`) or module-level named constants (`lessonRowClass`, `studyEmptyClass`), never
  repeated 40-class strings. A constant belongs next to the component that owns it.
- Put classes on the child element rather than `[&_h2]:` / `[&_p]:` selectors on the
  parent. Child selectors remain only inside shared `components/ui/` primitives.
- Marker classes (`study-state`, `vocab-row`, `lesson-row`, `dialogue-line`) exist only
  as hooks for remaining CSS and tests. Do not add one without a rule or selector that
  needs it, and prefer a `data-*` attribute or role.
- Sanctioned global semantic classes: `.zh`, `.pinyin`, `.small`, `.muted`,
  `.source-prose`, `.hide-pinyin`, `.font-large` and `sr-only`.
- Real CSS stays for keyframes, the theme-toggle sky, the `.reader` / `:has()` layout
  rules and the hub tile's `--hub-*` paint.
- Ownership guards run in `npm run lint`: `.night-panel`, `.hub-tile`, `[data-segmented`,
  `[data-slot="progress"]` and `[data-slot="list-card"]` are styled only in
  `app/styles/ui.css`; feature code uses `<NightPanel>`, `<HubTile>`, `<ListCard>`,
  `<Progress>`. `scripts/check-ui-foundation.mjs` rejects raw controls, font overrides
  and arbitrary font sizes.

## Do's and Don'ts

### Do:

- **Do** keep generous Hanzi and original printed pinyin visually adjacent.
- **Do** use deep teal for the current task's primary action and mint for selection.
- **Do** retain English controls, Chinese language attributes, and explicit availability labels.
- **Do** preserve visible focus, touch-sized controls, and reduced motion behavior.
- **Do** use flat ruled surfaces with square corners, and the observed divider rhythm.
- **Do** set Hanzi titles in `HanziCells` and mark finished work with a `Seal` beside its words.
- **Do** keep writing touch handling confined to the canvas and leave ordinary scrolling available.
- **Do** use themed shadcn primitives for shared UI and Lucide for interface icons.
- **Do** address the full current critique alongside the shared-component migration.
- **Do** style feature code with Tailwind utilities, named constants or shared components, following the Tailwind v4 implementation rules above.

### Don't:

- **Don't** make a modal, sheet or dialog scroll. Its content must fit the viewport in every state: compact the layout, size media to the height left over (for example `max-width: calc(85dvh - …)`), and hide secondary content while a task is in progress. Scrolling inside a dialog is a layout defect, not a fallback.

- **Don't** fabricate pinyin, meanings, textbook illustrations, or completed progress to fill a layout.
- **Don't** present extraction status as learner progress or independent transcription verification.
- **Don't** replace the source-backed study task with a gamified metric grid.
- **Don't** add decorative shadows to the documented flat surface system.
- **Don't** round a study surface, write a literal pixel radius, use cinnabar for errors, or add gold outside scoring and the hub marks.
- **Don't** put running text or pinyin in practice cells, and don't let a seal stand in for a status that is not also written in words.
- **Don't** treat writing geometry as a reproduction of the textbook's printed diagrams.
- **Don't** recreate standard controls per feature or introduce hand-authored interface icon paths; the quiz's lantern, seal, fuse, flame, and scene drawings are illustrations, not icons.
- **Don't** use the quiz's paper, correct/wrong tokens or spring motion outside `/quiz`, `/writing`'s reward moments, and the pip/confetti celebrations documented below. The shared night and gold tokens are not restricted.
- **Don't** mark a component migration complete while its layout and interaction findings remain unresolved.
- **Don't** write `text-(--var)` for sizes, arbitrary `text-[..]` sizes, `[&_x]:` child selectors in feature code, or long repeated class strings; and don't trust a utility that unlayered CSS also styles without checking the computed result.
