# Lessons controls and tiles audit

Date: 2026-11-17. Stage A6 deliverable (`express-revamp-01-design-fixes.md`).
Measured with a Playwright script against a production build at 1280px wide,
light theme: it walks every `button`, link, `[data-slot]` and tile-like element
on each Lessons page and groups them by computed border, bottom edge, radius,
padding, weight and background. "Edge" is the bottom border width and colour.
"I" means interactive, "-" display-only.

The reference is the **fa tile**: `Button variant="secondary"` in
`components/lessons/PhoneticContrasts.tsx` (white surface, 1px
`--control-border`, 3px `--control-edge` bottom edge, 12px corners, 44px tall,
weight 600). It is the 3D language `DESIGN.md` calls "Buttons".

## Pages covered

Lesson catalog (`/lessons`), reader in Full page and Paged layouts, lesson 1
(phonetics, vocabulary, dialogue, grammar, exercises, writing, other) and
lesson 6 (phonetics exercises, exercise tables, dialogues), plus a pass over all
15 lessons for the remaining tables. The appendix lives at
`/appendices/language-points-01-partial`; it renders through `SourceContent`, so
it uses the same rows 12-21 below (language-point tables and speech lines) and has
no controls of its own beyond the shared speaker buttons. The vocabulary word
sheet belongs to PR #38 and is listed here without changes.

## Inventory

| # | Element (component) | Variant | Border / edge | Radius | Padding | Weight | Size | Role | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Contrast syllable chip (`PhoneticContrasts`, `Button`) | secondary | 1px + 3px `--control-edge` | 12 | 11/18 | 600 | 44 x 58-63 | I: plays clip | **Reference (fa)** |
| 2 | Contrast pair speaker (`PhoneticContrasts`) | ghost icon | none | 12 | 0 | 600 | 44 x 44 | I | Keep (icon button) |
| 3 | Initials / Finals cell (`PhoneticPronunciation` inside `.source-list > li`) | none: `li` | none, no edge | 12 | 8/12 | 400 | 44-71 tall, 153-210 wide | I only through a small ghost speaker | **Change**: flat grey, looks static, speaker is the only target |
| 4 | Initials / Finals speaker (`.express-sound`) | ghost icon | none | 12 | 0 | 600 | 44 x 44 | I | Absorbed into the whole-tile target |
| 5 | 听后选择 item `(1) A. xiāngjiāo` (`.source-list > li`) | none | none | 12 | 8/12 | 400 | 44-72 | - | **Change**: flat grey; display-only, tile surface without press edge |
| 6 | "yi" / 听后标上声调 / 儿化 item (`.source-list > li`) | none | none | 12 | 8/12 | 400 | 44 or 71 (wraps) | - | **Change**: uneven height, mid-syllable wrap |
| 7 | Contrast pair label `j · zh` (`h4`) | text | none | - | - | 400 | - | - | Keep, tighten spacing (A7) |
| 8 | Exercise number (`.exercise-number .hanzi-cell`) | practice cell | 1px green `--hanzi` border, no edge | 0 | 0 | 650 | 21 x 21 (set to 28 in CSS, rendered 21) | - | Keep (practice-cell language); note size mismatch below |
| 9 | Exercise prompt heading (Kai, `.exercise-prompt`) | heading | none | - | - | - | `--type-title` | - | Keep |
| 10 | Exercise prompt speaker (`SoundButton`) | ghost icon | none | 12 | 0 | 600 | 44 x 44 | I | Keep |
| 11 | Section speaker (`SectionVoiceButton`) | ghost icon | none | 12 | 0 | 600 | 44 x 44 | I | Keep |
| 12 | Dialogue line (`TextSection`, `.dialogue-line`) | row | none | 12 | 12/14 | 400 | 119+ tall | - | Keep; zebra from `--vocabulary-hover` |
| 13 | Dialogue speaker label (`speakerClass`) | tinted label | none | 12 | 0/10 | 650 | - | - | Keep (label, not a control) |
| 14 | Dialogue line speaker (`SoundButton`) | ghost icon | none | 12 | 0 | 600 | 44 x 44 | I | Keep |
| 15 | Vocabulary row in reader (`.vocab-row`, `Button` ghost) | ghost row | none | 0 | 10/0 | 400 | 64-91 x 557 | I: opens word sheet | Keep (the hover tint removal is PR #38, not this branch; no edge by owner decision) |
| 16 | Mark studied (`Button` secondary lg) | secondary | 1px + 3px | 12 | 11/18 | 600 | 44 x 145 | I | Keep |
| 17 | Flag for later (`Button` ghost lg) | ghost | none | 12 | 11/18 | 600 | 46 x 175 | I | Keep |
| 18 | Practise this (`Button asChild` secondary sm) | secondary | 1px + 3px | 12 | 11/18 | 600 | 46 x 171 | I | Keep |
| 19 | Character practice link (`CharacterPracticeLinks`, outline) | outline | 1px + 3px | 12 | 6/12 | 450 | 55 x 52 | I | Keep (already 3D) |
| 20 | Exercise Items table (`SourceContent` `table.source-table`) | table | cell borders 1px | 0 | 12 | 400 | 221-551 tall | - | **Change** (A8) |
| 21 | Notes tables (`source-table`, lesson 6) | table | cell borders 1px | 0 | 12 | 400 | 271-551 tall | - | Keep when genuinely tabular; null cells empty, no caption |
| 22 | Lesson catalog card (`list-card`) | card + link row | none | 16 | 18/22 | 400 | 130-157 tall | I | A10, out of scope |
| 23 | Catalog speaker (`SoundButton`) | ghost icon | none | 12 | 0 | 600 | 44 x 44 | I | Keep |
| 24 | Start Lesson 1 (`Button` default lg) | primary | 1px + 3px | 12 | 11/18 | 600 | 46 x 186 | I | Keep |
| 25 | Reader header View / back / minimap | ghost / icon | none | 12 | - | 600 | 44 | I | Keep; outside the page body |
| 25b | Vocabulary word sheet (`study-sheet`, PR #38) | sheet | - | - | - | - | - | I | Listed only; owned by PR #38 |
| 26 | `<summary>` disclosures (Voice setup, "Names in the source") | text | none | 0 | 0 | 600 | 44 tall | I | Keep; not tile-like |

Sizes seen for speaker buttons: every speaker renders 44 x 44. The "different
sizes" in the owner's screenshot come from the glyph and the surrounding row
(Kai heading at `--type-title` next to a 44px button, Initials speaker sitting
at the cell's right edge, dialogue speaker beside 119px rows), not from the
button box. Exercise number: the CSS asks for a 28px cell (`--cell: 28px`) but
the cell renders 21px, so the green bordered `1` reads smaller than the 44px
speaker beside it. That mismatch stays (it is a practice cell, not a button),
but it is called out for A7 tightening.

## Findings

1. Three pressable languages coexist: the 3D `Button` (rows 1, 16-19, 24), the
   bare ghost icon (2, 4, 10, 11, 14, 23), and the flat grey `li` blocks (3, 5,
   6) that look static even where they play sound.
2. The flat grey blocks come from one unlayered rule,
   `.phonetics-content .source-list > li` in `app/styles/reader.css`, plus the
   `auto-fit` grid rules for `.source-list` in `app/styles/base.css`
   (initials/finals at 10rem, everything else at 120px), and
   `overflow-wrap: anywhere` on `.source-list > li` and `.source-prose`, which
   causes the mid-syllable wraps ("yi zhāng / guāngpán").
3. Row heights are uneven because grid rows size to the tallest wrapped tile
   and there is no single-line guarantee.
4. Only the contrast chips and Initials/Finals have a bundled recording for the
   printed text. Bare syllables in 听后标上声调 or the "yi" items would play a
   first-tone clip, which supplies the answer, so those stay display-only.

## Convergence plan

| Element | Becomes |
|---|---|
| Initials / Finals cell | Large pressable tile: whole cell plays the bundled recording; letter centred, IPA small, example with tone colour; accessible name "b, example bō, play"; 4 columns on desktop, 3 on phone. Same renderer for Finals. |
| 听后选择 items, "yi" items, 儿化 items, 听后标上声调 items | Display-only tiles: tile surface, 1px border, 12px corners, **no** 3px edge, no press motion, single line, equal heights per row. |
| Contrast chips | Unchanged (reference). |
| Exercise Items table | Exchange cards (A8). |
| Everything else | Unchanged. |

Interactive after A6: contrast chips and pair speakers (already), Initials and
Finals tiles (new). Display-only: all other phonetics item lists.

## Tables that remain after A8

Genuinely tabular and kept as `<table>` (hidden caption, empty cells for absent
values, zebra rows): L4 phonetics `Initial | Syllable` and `Base | Syllable`
groups, `Original | Pronounced`, tone-change tables, `Radical | Name | Printed
pinyin | Example` (L9-15), `Topic | Explanation` grammar points, L2 `Number |
Country zh | Country pinyin`, L3 `Name | Printed pinyin`. Not converted in this
stage, flagged as follow-up: the numbered `Number | Question | Printed pinyin`
comprehension lists (text sections) and the `Number | Chinese | Printed pinyin |
Meaning` expressions table, which are lists more than tables; and the L6-7
`Title zh | Title en | Explanation` notes table, whose headers are schema names.
