# Invariants and the bug ledger

What must always be true in this app, how each statement was checked, and what
happened to every bug fixed so far. Written 2026-12-29.

- Property tests: `tests/properties/`, run by `bun run test` (13 files).
- Proofs: `scripts/prove-invariants.py`, run by `bun run prove` (needs the Z3
  solver, see the top of the script). It is not part of `bun run test`.

How strong each check is:

| Mark | Meaning |
| --- | --- |
| **Proved (Z3)** | No input of any size breaks the model of the code. The script stops when the modelled source changes. |
| **Proved (all cases)** | The domain is finite and the test walks all of it. |
| **Tested** | Random inputs, 100 to 20,000 per run, with a small counterexample on failure. Strong evidence, not a proof. |
| **Refuted** | A counterexample was found. The table says what was done. |

## Counterexamples found

These statements were assumed by the code and were false. All are fixed, and each
property below failed on the old code first.

| Assumption | Counterexample | Effect on the learner | Property |
| --- | --- | --- | --- |
| A backup can be restored | Any device that had shown a fun fact stored `funFactSeen`; export wrote it and import refused the whole file | The backup could not be restored at all. Old files now restore too | storage: "can always restore what it exported", "restores a file that an earlier version wrote" |
| A saved attempt is final | Type, save, type again before the write lands | The saved answer was replaced by a draft | drafts: "never rewrites a finished attempt" |
| Every day has 24 hours | New York or London, the six days after a clock change | A 7-day review streak showed 1 to 6; the forecast put two days in one bar | dates: "counts one streak day per calendar day", "puts one card due per day" |
| Every syllable can be split | `zài`, `cài`, `sān`: 245 toned syllables that start with a single z, c or s | About 50 textbook words never appeared in the Tone game | pinyin: "splits every syllable into itself" |
| A sentence puzzle is never dealt solved | A decoy tile came first, so moving "the first tile" changed nothing (12 of 2,142 puzzles) | The puzzle was already in order | quiz: "never deals a sentence puzzle already in order" |
| The tutor shows the whole reply | A reply that ends in `<`, or `</think>` cut from the text after it | The last characters were lost, or blank lines appeared | tutor: "loses nothing but the tags", "delivers a whole reply" |
| An event stream ends with a line end | A stream that stops inside its last line | Spaces and tabs at the start of the last message were lost, and a `\r` could stay on it | tutor: "reads the same messages wherever the network cuts it" |
| `{name}` in a text is only ever a given value | `{constructor}` printed a JavaScript function | None seen; closed because the same hole was fixed for the catalogue before | study: "treat only their own words as words" |

Refuted and left as they are:

- *100% always means full marks.* Rounding breaks it for a paper of 200 units or
  more. The largest paper has 120, and it is proved below 200.
- *The fonts cover every character in the books.* Three stroke shapes (𡿨 𠃌 𠃊)
  are not in the Kai font and five phonetic letters (ɤ ɕ ɛ ʂ ʐ) are not in Baloo 2.
  They use the system font.
- *An empty list survives paging.* A slide drops it. It shows nothing either way.

## Invariants

### Scores and progress

| Invariant | Check |
| --- | --- |
| A paper's percent is 0 to 100, never falls with more points, and rounds half up | Proved (Z3); all marks to 400 |
| 100% means full marks: papers under 200 units, quizzes under 200 questions | Proved (Z3) |
| An exercise shows 100 only for every point, and more right answers never lower it | Proved (all cases to 300 points); Tested |
| The book's own answers score 100 and a blank page earns 0, in every graded exercise | Proved (all cases) |
| Every authored Express item accepts its answer and pays nothing for junk | Proved (all cases); junk Tested |
| Replays never lose stars, a best score or a finished level | Tested |
| Only the boss clears a region, at exactly the pass mark | Proved (all cases) for the mark; Tested for regions |
| Papers keep their size, minimums and no repeats, and are refused after any content change | Tested, all regions |

### Quiz runs

| Invariant | Check |
| --- | --- |
| After any sequence of actions: lives stay in range, each question has one answer, and no question is open without a life | Proved (Z3, by induction); Tested on real decks |
| A run ends, and nothing changes it afterwards | Proved (Z3) |
| Any unfinished run can be resumed from its saved copy | Tested |
| No repeated question or option; the answer is offered; Split never removes it | Tested over 756 decks from the textbook |
| Moving the first tile breaks a solved order, unless the rest only repeats that tile | Proved (Z3) for equal lengths 1 to 3; decks Tested |

### Pinyin and answers

| Invariant | Check |
| --- | --- |
| `ma3` and `mǎ` are the same answer; `mǎ` and `mà` never are; `ü` is never `u` | Proved (all 410 syllables × 5 tones) |
| Every syllable splits into itself for the Tone game, tone notes and search | Proved (all cases) |
| A pinyin choice has the answer and three readings that are really wrong | Proved (all authored items) |
| Every vocabulary entry is found by its Hanzi, its pinyin and its bare letters | Proved (all entries) |

### Addresses

| Invariant | Check |
| --- | --- |
| The script that runs before the first paint agrees with the app on what is a world screen, for every string | Proved (Z3, language equality) |
| Every world, region, level and boss address reads back as written | Proved (all cases) for single parts |
| A return or resume link never leaves the site, the study pages, or builds a chain | Tested, 20,000 hostile paths per run |

### Lessons and source

| Invariant | Check |
| --- | --- |
| Paging loses, repeats and reorders nothing | Proved (all lessons); Tested for lists of any length |
| A link to any record opens the slide that holds it | Proved (all records) |
| Hiding takes out only what is listed and never changes the source | Proved (all lessons) |
| The id index answers exactly as a search through the lesson does | Proved (all records) |
| A translation never changes Chinese or pinyin | Proved (all lessons) |
| Search on the device gives the same results as the server, in the same order | Tested, random searches in both languages |
| Paging mounts only opened slides, shows one, and keeps what was typed | Tested |
| Home's copybook prints every taught character once, in the lesson that teaches it first | Proved (all books) |
| Every lesson has an object, and the words on it come from that lesson | Proved (all lessons) |
| Colouring the words of a text keeps the printed line exactly | Tested, random lines |

### Learner records and time

| Invariant | Check |
| --- | --- |
| A word's ink follows how long its memory lasts; a due word fades one step and never returns to red | Tested |
| A finished attempt is never rewritten, and the last text typed is kept while storage works | Tested, with slow storage |
| Import does exactly what its preview says, twice is the same as once, and a bad file changes nothing | Tested |
| Streaks and forecasts count calendar days | Proved (all days of 2026 in 7 time zones) |
| Writing progress does not depend on the order attempts are read in | Tested. Assumes one stroke count per character |
| The queue offers an item once, never an enrolled one, best first, within its target | Tested |

### Speech, tutor, windows

| Invariant | Check |
| --- | --- |
| Only Mandarin voices; an online voice only when chosen | Tested |
| No Latin letter is spoken and no Chinese character is skipped | Tested |
| Late callbacks never change which word shows as playing | Tested |
| A stream reads the same however it is cut | Tested |
| A provider's error never repeats a key | Tested |
| The tutor window stays on any screen over 24 px | Proved (Z3) |

### Express stage

| Invariant | Check |
| --- | --- |
| A comet's tail never divides by zero | Proved (Z3); without the clamp it is refuted at −0.06 |
| A backdrop never shows past its edge, on any screen shape | Proved (Z3) |
| Hops, light and confetti take the same time from 20 to 360 frames a second | Proved (all whole rates) for the light; Tested for the others |
| A hop goes forward once and ends on the stop | Tested |
| Capitals stand in their own province; names stay on screen and apart | Tested, 320 to 2,400 px |
| Stage code is asked for once; a failure draws flat | Tested |

## Bug ledger

Every commit that fixed a bug, and every fix inside a squashed pull request.
**P** names the property that covers it. **C** means the bug lives in CSS, WebGL,
a painted file, a dependency or a browser's own behaviour, where a random-input
test has nothing to vary; the check that does cover it is named. "None" means no
automatic check exists.

### Commits

| Commit | Bug | Covered by |
| --- | --- | --- |
| 5e2e736 | Chapter layouts too loose | C: `mobile-ui-remediation` "whole first material fits" |
| 092149e | Repeated words gave repeated search rows | P lessons: "groups repeats without losing or doubling one" |
| 126d25a | Picker showed an extra note | C: none (text removed) |
| d1af97d | Section map took too much room | C: `mobile-minimap` |
| a2a5fe9 | Restore replaced records without warning; stale previews | P storage: "previews exactly what the import then does" |
| 754bc17 | Search context lost after writing practice | P navigation: "carries a return address"; C: `mobile-ui-remediation` |
| f6bd15a | Labels, reflow, interrupted strokes | P study: "records one attempt per practice"; C: `mobile-audit-fixes` |
| 91059db | Android Mandarin voices not recognised | P study: "speaks Mandarin only" |
| aebafe0 | Pinyin notes read aloud twice | P study: "keeps Latin letters out" |
| 5e04690 | Sheet content, focus and anchors lost on exit | C: `mobile-ui-fixes` |
| 17a00a2 | Source jumps broken; stale search requests | P lessons: "open the slide that holds the record"; C: `mobile-source-navigation` |
| 199e23c | No notice when speech is unavailable | C: `express-speech` and `study-pronunciation` tests |
| e09c09a | Exercises without ids | P exercises: "gives every exercise and every prompt an id of its own" |
| ec4afc6 | Speech permission and mixed controls | C: `ui:check` (voice input was removed later) |
| e00835f | Heading lost its style | C: none (CSS) |
| d9a90c5 | Box behind the writing cue | C: `mobile-study-progress` |
| 1dee271 | Python lookup missed phonetics exercises | All cases already: `tests/test_lookup.py` walks every exercise |
| f30c1e2 | A late draft overwrote a saved attempt | P drafts: "never rewrites a finished attempt" |
| 9848034 | Re-rating and blur rewrote saved attempts; drafts lost on leaving | P drafts: same property, both forms |
| 00dbb10 | Old practice controls stayed for a new character | C: `stroke-practice` tests |
| ac83906, d82f0c3 | Next.js security release | C: dependency version |
| 7d05894 | Mixed translations | P study: "carry the same placeholders" |
| f9c4337 | Stroke-data errors lost their Indonesian text | C: `i18n-errors` test |
| 07a4792 | Inherited names read as translations; late language | P study: "treat only their own words as words"; C: `i18n.spec` |
| 3393779 | Pinyin search missed spaces, digits and grammar | P pinyin: "finds a syllable by digits, marks or bare letters"; P lessons: "finds every word of the book" |
| b03764e | Translation taken from another record with the same English | P lessons: "replace only the texts they name" |
| 9b23014 | Wrong language name in labels | C: `i18n.spec` |
| 8dd27d1 | Active filter looked empty | C: none (CSS order) |
| b33582a | Ink canvas and seal out of place | C: none (WebGL) |
| 5a99cef | CSS error | C: build |
| 4657fc1 | Tutor models, reasoning, errors | P tutor: "does not depend on how the reply is cut", "never repeats a secret" |
| 75894f2 | Language cookie rewritten on every load | C: `language-cookie-sync` tests |
| d291546 | Model list and voice input | C: `tutor` tests (voice input was removed later) |
| 1a1a98d | Contrast, 200% text, 44 px targets | C: `ui-audit-*` tests, `mobile-ui-audit-s2` |
| f26ef5d | Busy reader and buttons | C: `ui-audit-*` tests |

### Fixes inside pull requests

| Pull request | Bug | Covered by |
| --- | --- | --- |
| 9dcaa34 | Ground sky fell back to space without WebGL | C: `express-world-stage` tests |
| 9dcaa34 | Entrances moved with Celebrations off | C: none (CSS motion) |
| 9dcaa34 | Comet drew a black wedge | Proved (Z3): "a comet's tail never divides by zero" |
| 9dcaa34 | Planet still counted as a pill | C: `mobile-express-world` layout check |
| 9dcaa34 | Planet faded in as two globes; lagged its frame; glided on resize | C: none (WebGL layer) |
| 9dcaa34 | Trail stayed after motion was turned off | P stage: "hops only forward … never with motion off" |
| 9dcaa34 | Failed models asked for every frame; stale loads | P stage: "asks for its code once" |
| 9dcaa34 | Street empty after context loss; stood down for the wrong failure | C: none (the 3D street) |
| 9dcaa34 | Results hard to read; tone mark on its own line; halo on the wrong class | C: none (CSS) |
| 9dcaa34 | Level-clear rays widened the page | C: `mobile-express-world` layout check |
| 9dcaa34 | Boss roof trim, blush colour, atlas skin | C: none (painted files) |
| 9dcaa34 | Feedback band trapped in its plate | C: `result-band` tests |
| 9dcaa34 | Start button under the navigation | C: `mobile-world-player` presses it at 390 px; other sizes none |
| 9dcaa34 | Boss empty on context loss, did not follow scroll | C: none for the loss itself; `express-boss-stage` tests the still that stands in |
| 9dcaa34 | Hidden mascot loaded its model | C: none (media query) |
| 9dcaa34 | Map scroll reset when only the height changed | C: none (scroll position) |
| 9dcaa34 | Ge-chan missing from, then covering, the flat map | C: none (layout) |
| 9dcaa34 | Province names touched or ran off the edge (two fixes) | P world: "stand every capital in its own province" |
| 9dcaa34 | Letters missing from Baloo 2 | See "Refuted and left as they are" |
| 9dcaa34 | Seal empty above level 9 | P stage: "writes every HSK level from 1 to 99" |
| 9dcaa34 | Still renderer asked for a deleted model | C: script removed |
| 9dcaa34 | Ring lanterns popped at the edge | C: none (shader) |
| 9dcaa34 | Planet blank when its map could not load | C: `planet-globe` tests |
| 3f214de | Word sheet flickered | C: `mobile-word-sheet`, `sheet-layout` tests |
| 3f214de | Planet light faster at a high frame rate | P stage: "turns a planet's light at the same pace" |
| 3f214de | Confetti stopped on some frames | P stage: "moves every loose piece of confetti on every frame" |
| 3f214de | Ground tile seams, double boss and lamps, black glow, pond sparkles | C: none (painted scene) |
| 3f214de | Scenery moved when the window changed; frozen clock ignored | P stage: "gives one trail the same fireflies"; C: `express-painted-layout` tests |
| 3f214de | Hidden scenery shown, or lost, when meshes were merged (two fixes) | C: code removed with the 3D world |
| 3f214de | Linked item not scrolled to | P lessons: "open the slide that holds the record"; C: `mobile-source-navigation` |
| c1fa8fc | Missing art asked for again and again | P stage: "asks for its code once"; C: `express-painted-layer` tests |
| c1fa8fc | Seams, clipped names, landmarks off stage | P stage: "covers any screen"; C: `express-painted-layout` tests |
| f9c4337 | Every page failed in the development server | C: `instrumentation` test |
| a8889a3 | PixiJS calls left three.js drawing from old state | C: `mobile-express-handoff` |
| a8889a3 | Face off centre in the chat avatar | C: none (CSS) |
| 2026-12-29 | A late address change replaced letters typed after it | C: `url-draft` tests, random typing |
| 2026-12-30 | Ge-chan's note covered the copybook on phones | C: `mobile-ui-audit-s2`, "never covers the copybook" |
| 2026-12-30 | Focusing Ge-chan's note on phones made it grow and moved the page | C: `mobile-ui-audit-s2`, "keeps its size when focused" |
| 2026-12-30 | Pair lanterns and Sentence scramble showed the question card twice after a redraw (two siblings shared one React key) | C: `mobile-fit`, "one question card that holds all its text" |
| 2026-12-30 | A quiz question spilled out of its card on phones | C: `mobile-fit`, "one question card that holds all its text" |
| 2026-12-30 | Pinyin in Pair lanterns had 1.7:1 contrast | C: `mobile-fit`, "print pinyin that can be read" |
| 2026-12-30 | The lesson pager moved up and down with the length of the slide | C: `mobile-fit`, "the lesson pager stays in one place" |
| 2026-12-31 | The first rating squeezed the Review title to one letter a line and pushed the card off a phone screen | C: `mobile-fit`, "rating a card moves nothing" |
| 2026-12-31 | The rating buttons pictured an ink the word would not get | P ink: "pictures on each answer the ink that answer leaves" |
| 2026-12-31 | Home counted a fading character as in ink in one place and not in another | P ink: "counts a page as the sum of its lessons" |
| 2026-12-31 | A theme chosen in the app left the browser bar in the device's colour | C: `mobile-fit`, "the browser bar follows the chosen theme" |
| 2026-12-31 | At 200% text, Search covered the app name and headings broke inside words | C: `mobile-fit`, "large text" |
| 2026-12-31 | At 150% text the lesson bar grew over most of the phone screen | C: `mobile-fit`, "keeps the lesson bar short" |
| 2026-12-31 | A tap during the theme cross-fade was lost | C: `mobile-fit`, "a second theme choice" |
| 2026-12-31 | "Next word" on Home lost the keyboard focus while the strokes loaded | C: `mobile-fit`, "inking a word on Home" |
| 2026-12-31 | Pausing a card pushed the next card down 131px | C: `mobile-fit`, "pausing a card moves nothing" |
| 2026-12-31 | Every answer and rating in Review sent the keyboard back to the top of the page | C: `mobile-fit`, "review keeps the keyboard focus" |
| 2026-12-31 | The chosen quiz game could be off screen on a phone | C: `mobile-fit`, "the chosen quiz game is in view" |
| 2026-12-31 | The writing goal arrived late and pushed Writing down | C: `mobile-fit`, "the writing goal keeps its place" |
| 2026-12-31 | Hover styles stayed on a phone after a tap | C: `interface-guards`, "applies hover styles only" |
| 2026-12-31 | Messages built from template literals stayed English in Indonesian | C: `interface-guards`, "translates every message" |
| 2026-12-31 | A failed save that ended after a second save reopened the finished attempt, and the next edit replaced it | P drafts: "never rewrites a finished attempt" |

## Adding to this

When you fix a bug, first write the general statement it broke, not only the case
that was reported. Put it in the matching file in `tests/properties/`, see it fail,
fix the code, and add one line to the ledger. In `fast-check` 5 every `fc.assert`
is asynchronous: `await` it, or a failure is reported outside its test.
