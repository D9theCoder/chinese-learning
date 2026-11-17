# Stage A: design fixes on surviving screens

Date: 2026-11-17. Read `express-revamp-00-overview.md` first.

Scope: visual and layout defects the owner reported on screens that survive
the Express revamp (Lessons reader, Search/Vocabulary and its word sheet,
Settings, shared primitives). **Out of scope:** the Express lesson runner and
Express home, which stage C replaces. `DESIGN.md` may be edited in this stage
only to record what these fixes change (removed row hover token, Settings
navigation pattern, pressable phonetics cells, table treatment); the owner
approved these fixes on 2026-11-17.

The owner's screenshots are mapped to tasks below. An earlier draft of the
plan (in conversation) attached some screenshots to the wrong pain point; this
file is the corrected mapping. All file paths were located on 2026-11-17;
confirm before editing.

## A1. Arrow and speaker icons misaligned vertically

**Observed:** in word rows the "open" arrow (→) and the speaker sit at
different vertical positions.

**Where to look:** `components/source/VocabularyList.tsx` (row actions),
`components/vocabulary/vocabulary.css`, `components/icons/` and
`components/icons/icons.css`, the speaker button in `components/speech/`.

**Check by measuring, not guessing:** different icon box sizes, an inline
(baseline-aligned) svg, padding on one control only, or the speaker glyph's
optical centre in its 24-unit grid.

**Fix:** both actions in one flex row with `align-items: center`, equal button
boxes (≥44px), icons `display: block` at the same size. If the speaker glyph
itself is off-centre, report it; any redraw goes through the advisor (one icon
per call, `CLAUDE.md`).

**Accept when:** `getBoundingClientRect()` centres of both icons in a row
differ by ≤0.5px everywhere the row appears.

## A2. Remove hover tint on word rows

**Observed (screenshots: 英国 Yīngguó Britain; 中国 Zhōngguó with →, 🔊,
bookmark):** hovering a word row in Lessons, Search and Express paints a tint
that stops at the action buttons, so it looks clipped.

**Where:** `vocabulary-hover` token (`DESIGN.md` colours), `vocabulary.css`,
`VocabularyList.tsx`, row rules in `components/lessons/lessons.css` and
`components/express/express.css`.

**Fix:** remove the hover background entirely (owner request). Keep a clear
`:focus-visible` outline. Remove the `vocabulary-hover` token if unused and
update the `DESIGN.md` line that mentions it. While here, check the pinyin
column in the 中国 row: it starts at a fixed column far from the Hanzi; align
it with the 英国 row layout (Hanzi, pinyin, meaning in one baseline-aligned
group).

**Accept when:** no background change on hover; keyboard focus visible in
both themes.

## A3. Misaligned controls in the Vocabulary search word sheet

Three reported cases (owner item 3):

1. **"Add to vocabulary review" + "See in lesson"**: a raised outlined button
   next to a bare underlined link with a book icon. Different heights,
   baselines and visual weight; reads as two unrelated controls.
2. **"Practice one character" 台 + "Add to vocabulary review"**: the character
   tile and the button are stacked with no gap (the tile's bottom edge touches
   the button), left edges and heights do not relate, the heading sits tight
   on the tile.
3. **Sentences card** (阿明是泰国留学生…): the speaker floats at top right not
   aligned to the Hanzi line; the footer "Lesson 4 · 你学习法语吗" and
   "See in lesson" have different baselines and weights.

**Where:** `components/source/VocabularyList.tsx` (word sheet: review button,
practice character, sentences), `components/express/CollectionPractice.tsx`
(same buttons), `components/vocabulary/SearchPage.tsx`, `vocabulary.css`.

**Fix direction:**

- Case 1: one action row, both controls the same height. "See in lesson"
  becomes a `Button` (ghost or outline variant, same height) with its icon, or
  both become a compact pair of pressables; no underline link beside a raised
  button.
- Case 2: a labelled group with consistent spacing (`DESIGN.md` spacing
  scale) between heading, character tiles and the review action; the review
  action belongs in the action row of case 1, not wedged under the tile.
- Case 3: speaker centred on the first Hanzi line; footer as one flex row with
  `align-items: center`, lesson reference left, "See in lesson" right as the
  same control style as case 1.
- Use tokens (`text-(length:--var)`) per `DESIGN.md`'s Tailwind v4 rules.

**Accept when:** screenshots at 390px and 1280px show all three aligned;
computed styles compared with the previous build.

## A4. Settings navigation

**Observed:** the Reading / Study / Sound / Appearance / Data tab strip is
pill-shaped (V1) and useless on desktop.

**Where:** `components/settings/SettingsPage.tsx` and section components.

**Required behaviour:**

- **Desktop:** no tab strip; all sections in order with their headings.
- **Mobile:** a plain list of section names (icon if one exists, chevron at
  right, ≥44px rows, 12px control radius, not pills). Tapping one shows **only
  that section**, with a back control to the list. Keep the place in the URL
  (e.g. `?section=study` or a sub-route; read the Next.js guide first) so
  back/forward and reload work. Move focus to the section heading on open and
  back to the list item on return.

**Accept when:** e2e covers open → back on mobile emulation; desktop shows all
sections; no pill shapes. Record the pattern in `DESIGN.md`.

## A5. Remove pills

**Observed:** green rounded-full tags (e.g. the proper-name tag 马丁).

**Known sources:** `components/ui/badge.tsx` (`rounded-full`), used by
`GrammarIndex.tsx`, `VocabularyList.tsx`, `WritingPage.tsx`, `TopicEntries.tsx`
(removed in stage B), `ExpressLessonRunner.tsx` (replaced in stage C),
`StudyProgress.tsx`, `QuizResults.tsx`. Also `app/styles/theme.css:19` and
`components/quiz/quiz.css:645` (a 96px round control: decide whether it is a
decorative illustration, which `DESIGN.md` permits, or a control, which it does
not).

**Fix:** tags use `--radius-control` (12px) or the existing smaller tag
radius; never `rounded-full`. Grep for `rounded-full`, `999px`, `9999px` and
list every hit in the PR with its decision (progress bars and status dots in
`MemoryOverview.tsx` are not pills in the owner's sense, but record them).

## A6. Lessons pages: one pressable language (owner item 5)

**Owner reference ("I like the former better"):** the bordered, raised
syllable tile from the Phonetic contrasts ("fa", "bo/po" tiles: white
surface, thin border, 3px darker bottom edge, 12px corners), built in
`components/lessons/PhoneticContrasts.tsx`.

**Inconsistent with it (owner screenshots):**

- **Initials grid** (b [p] … h [x]): flat grey cards with a small letter, IPA,
  "Example: bō" and a speaker at the right. No border, no edge; they look like
  static boxes although they play sound. (The owner's "make this more
  appealing" item is the Items table, A8, not this grid.)
- **"听后选择正确的拼音" items**: flat grey blocks "(1) A. xiāngjiāo / B.
  xiāngjiào".
- **"给下面的 yi 标上声调" items**: flat grey boxes of uneven height with
  awkward wraps ("yi zhāng / guāngpán").

**Required:** these become "fa"-style tiles. Where an item plays sound or can
be chosen, the whole tile is the pressable (bundled recording for bare pinyin,
never the device voice, per `DESIGN.md`). Where an item is display-only in the
reader (no action), still use the tile surface and border so the page speaks
one language, but without the pressable edge and press motion, and say in the
PR which items are interactive. Equal heights per row, no mid-syllable wraps
(let tiles size to content or use a grid that fits the longest item).

**Initials/Finals cells specifically:** large letter centred, IPA small
beneath, example syllable with tone colour; the whole tile plays the
recording; screen-reader name like "b, example bō, play". Grid of 4 on
desktop, 3 on phone. Same renderer for Finals if shared.

**Audit deliverable (before changing code):** go through **every Lessons
page** (reader scroll and slides modes, lesson catalog, vocabulary sheet,
phonetics sections, exercises, tables, appendix) and list every control and
tile-like element: component, variant, border, edge height/colour, radius,
padding, font weight, interactive or not. Put the list in the PR description
or `docs/kanban/ongoing/lessons-control-audit.md`, then converge on
`Button`/`ChoiceTile` variants and the "fa" tile. Also list: exercise number
cell (green bordered `1`) vs Kai heading vs speaker sizes; section speaker
buttons of different sizes.

**Where:** `components/lessons/SectionRenderer.tsx` (phonetics tables and
exercise item lists), `PhoneticContrasts.tsx`, `ExerciseHeading.tsx`,
`lessons.css`, `components/ui/choice-tile.tsx`, `components/ui/ui.css`.

## A7. Lessons pages: too much vertical space (owner item 5)

**Observed (Part One Phonetics - Phonetic Exercises, 听读辨音 contrasts):**
components are spread far apart so the learner scrolls a lot: large gaps
between the page title, the exercise heading, the English instruction, the
"Contrasts" heading and the pair label (b · p); each contrast row is tall; the
three columns leave wide gutters.

**Required:** tighten the reader's vertical rhythm using the `DESIGN.md`
spacing scale (smaller gaps between heading → instruction → content; group
label close to its tiles; contrast rows denser, e.g. tiles 40–44px tall with
8px row gaps). Keep touch targets ≥44px where tiles are interactive (use
padding, not extra margins). Check every section type, not only phonetics:
dialogues, vocabulary, grammar, exercises, tables.

**Accept when:** before/after screenshots of the same sections at 1280px and
390px show a measurable reduction in page height (report the numbers) with no
overlaps, in both themes.

## A8. Make the exercise Items table more appealing (owner item 7)

**Observed (Items table: Number / Prompt / Prompt a / Blank b / Prompt b):**
a generic data grid with an "Items" heading repeated as a caption, a
"Prompt" column that repeats the content of "Prompt a" and "Blank b",
"Not supplied" filler cells, a speaker squeezed beside wrapped text, and
column labels that are schema names ("Prompt a", "Blank b").

**Required direction (to confirm with the owner in the PR or before starting,
since they asked only to "make it more appealing"):** render dialogue-style
completion exercises as **exchange cards** rather than a table: per item, the
number in a small practice cell, line A and line B as two speech lines (Hanzi,
printed pinyin, English below), the blank shown as a ruled writing gap, and one
speaker per line aligned to its first line. Hide columns that only duplicate
other columns; omit "Not supplied" cells instead of printing them (the absence
is not information for the learner; keep the data untouched). Keep a real
`<table>` only where the source is genuinely tabular (multi-column comparisons),
and then give it header labels a learner understands, no duplicate caption,
and zebra rows from tokens.

**Constraint:** source fidelity. Do not change source data, order, printed
pinyin or nulls; this is presentation only (`AGENTS.md`).

**Where:** `components/lessons/SectionRenderer.tsx` (table rendering for
`table_columns`/`rows`/`items`), `components/source/SourceContent.tsx`,
`lessons.css`.

## A9. Quiz mode art missing at rest (Quiz page)

> **Resolved in PR #38, with a different cause than diagnosed below.** All
> eight mode illustrations already showed at rest. The blank square was the
> loadout's power-ups help trigger (a `Bubble`), whose `data-slot` missed the
> night-panel button rule, so its icon was invisible until hover.

**Observed (owner screenshot, 2026-11-17):** on `/quiz`, the **Tone lantern**
mode card ("Hear a word, then pick its tones. Printed pinyin shows after.")
shows an empty light square where the mode's illustration belongs. The art
(the owner calls it the "info icon") appears only while the card is hovered;
at rest the box is blank. Check every mode card, not only Tone lantern: all
eight illustrations were animated in PR #36 (Flash cards, Fill in the blanks,
Multiple choice, Listen and pick, Pair lanterns, Sentence scramble, Tone
lantern, Say it; Say it is removed in stage B).

**Where:** `components/quiz/QuizArt.tsx` (`ModeArt`, viewBox 120 × 72,
class `quiz-mode-art`), `components/quiz/QuizSetup.tsx` (mode buttons around
line 297 and the history ticket around line 342), `components/quiz/quiz.css`
(`.quiz-mode-art` rules from about line 177; parts such as `.art-seal`,
`.art-badge`, `.art-spark`, `.art-ring`, `.art-dot` start at `scale(0)` or
`opacity: 0`).

**Likely causes to check (measure, don't guess):** the resting transform or
opacity of the main shapes (not only the animation-only extras) is `scale(0)`
or `opacity: 0` and only the hover/focus/press keyframes bring them in; an
animation with `animation-fill-mode` leaving the start frame at rest; or the
art at the card's size (the small square) using a different rule from the
setup grid (`.quiz-modes .quiz-mode[data-slot="button"] svg.quiz-mode-art`)
so the art is clipped or zero-sized.

**Required:** each mode card shows its **resting picture** at rest, on touch
devices (no hover), under keyboard focus, and under reduced motion. Only
animation-only elements (seals, sparkles, halos, rings) stay hidden at rest
(`CLAUDE.md` "Rest state matters"). Do not redraw the art; fix the CSS. If a
drawing itself is wrong, that goes back to the advisor, one illustration per
call.

**Accept when:** screenshots of the quiz setup page with no pointer over it
show all mode illustrations, in light and dark, at 390px and 1280px, with
reduced motion on and off; plus a frozen mid-animation frame of Tone lantern
on hover (`document.getAnimations()` pause/`currentTime`).

## A10. Bland white cards across the platform

**Observed (owner screenshots, 2026-11-17):** the card *container* (not its
content, art or calligraphy) is a plain white rounded rectangle with no
border, edge, tint or texture, and it is used for almost everything, so every
screen looks the same and nothing signals what is clickable. Examples:

- **Lesson row card** (Lessons catalog: 你学习法语吗 cells, "Lesson 4 | Do You
  Study French", "24 words", → and 🔊 at right).
- **Review hub tile** (Home: 复习 calligraphy, "Review >", "27 enrolled cards
  are due", "27 due"). The owner means the white card, not the calligraphy
  or its animation.
- **Quiz page cards**: the eight mode cards (white card around the night art
  panel) and the **Recent runs** tickets (950 Tone lantern · Medium …). The
  card frames, not the art or contents.

The same white card appears on Home, Lessons, Review, Writing, Search
results, Settings panels and Express. This is a design-system issue:
`DESIGN.md` currently prescribes "flat paper panels without outlines"
(`surface` `#ffffff`, `--radius-surface` 16px), so the fix changes that rule
(owner instruction, 2026-11-17).

**Where:** `components/ui/card.tsx` (13 importers), `list-card.tsx`,
`hub-tile.tsx`, `night-panel.tsx`, `components/lessons/LessonRow.tsx`,
`components/home/`, `components/quiz/QuizSetup.tsx` (mode cards, history
tickets), `components/quiz/quiz.css`, tokens in `app/styles/tokens.css` and
`app/styles/ui.css`. Inventory every card-like container (grep for
`bg-card`, `bg-surface`, `--surface`, `rounded-(--radius-surface)` and the
card components) and list them in the PR, each marked **navigates/acts** or
**static**.

**Direction (owner decision, 2026-11-17: all three of the following).** Run
it through Impeccable since it changes `DESIGN.md`, and show the owner a
rendered before/after of the three screens above before rolling it out
everywhere:

1. **Cards that navigate or act get the pressable language (V2):** thin
   `control-border`, a 3px darker bottom edge, press-down on tap, like the
   "fa" tile the owner likes, at card scale. Static information panels stay
   flat so the difference tells the learner what is clickable.
2. **Area identity:** a small accent per area so cards stop being
   interchangeable, e.g. Lessons grid-green, Review seal-red or gold, Quiz
   night indigo, Writing ink, applied as an icon cell, a top rule, or a
   tinted corner, never as a full saturated fill.
3. **Paper character:** an optional subtle copybook detail (faint ruled grid
   or paper grain in a corner, a printed edge) from tokens, both themes,
   not competing with content.

All three are required. For 3, tune the detail until it passes contrast
checks (text on the card keeps its current contrast ratio in both themes) and
does not compete with Hanzi or art; report the measured ratios. Keep the 16px
surface radius, ≥44px targets, `:focus-visible`, and
reduced motion (no press motion). No drop shadows unless `DESIGN.md` is
revised to allow them; no pills.

**Coordination with stage C (owner agreed, 2026-11-17):** if the design discussion in
`express-revamp-04-world-design.md` §6 decides the world theme applies to the
whole app, do this card revision there instead, once, so cards are not
redesigned twice. If the theme stays Express-only, do it here.

**Accept when:** the inventory is in the PR; before/after screenshots of the
Lessons catalog, Home, and Quiz page (mode cards and Recent runs) in light and
dark at 390px and 1280px; clickable and static cards are distinguishable
without hovering; `DESIGN.md` records the new card rules.

## Validation

See overview. Component tests for Settings mobile navigation, the initials
tile (name, plays recording), and the exchange-card rendering (no "Not
supplied" text, duplicated columns hidden); e2e for Settings open/back.
Screenshots for A1–A8 in the PR: light and dark, 390px and 1280px.
