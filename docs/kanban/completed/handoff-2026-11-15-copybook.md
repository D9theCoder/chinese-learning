# Implementation handoff: copybook redesign, remaining work and colour revamp

**Status: implemented on 2026-11-15.** Parts 1 to 3 and decisions 1 to 7 are
built on `fix/design-drift`. Typecheck, lint, unit and component tests, the
production build and the Chromium end-to-end suite pass. Not established:
WebKit, physical phones, and speech scoring with a real microphone. The text
below is the specification as written and is kept for the record; see
`docs/kanban/reference/implementation-status.md` for the current state.

Date: 2026-11-15. Branch: `fix/design-drift` (based on `master` at `3bd63f4`).
Nothing is committed or pushed. About 70 files are modified or new.

Design authority, in order:

1. `DESIGN.md` in this repo (rewritten for "The copybook").
2. The Claude design system artifact **Chinese learning**:
   <https://claude.ai/artifact/3SyJwjYHD18S6gUrRNRExk> (version 3, it is public). It is a snapshot derived from the code, not a second source of truth.
   Update it after any token change (see "Updating the artifact").

## State of the branch

Verified on the branch: `npm run typecheck`, `npm run lint`, `npm test`
(635 passing), `npm run build`, and manual checks in Chromium against the
production build. **Not run:** `npm run test:e2e` (no Playwright browsers on the
machine).

Done:

- Design-drift fixes (dead `m--N` margins, child selectors, popover shadow,
  duplicated quiz token string).
- Copybook redesign: square radii (`--radius: 0px`, `--radius-control: 2px`),
  `--rule` / `--rule-guide` tokens, Kai Hanzi font (`public/fonts/hanzi-kai.woff2`,
  built by `scripts/prepare-hanzi-font.py`), `HanziCells`, `Seal`,
  cover-style `.night-panel`, `<Progress cells>`, slim phone tutor tab.
- Tutor disabled behind `NEXT_PUBLIC_TUTOR_ENABLED` (`lib/tutor/enabled.ts`,
  `proxy.ts`).
- Search shows one row per word (`lib/corpus/word-senses.ts`).
- Lessons read one section at a time (`components/lessons/LessonReader.tsx`).
- Review smart queue (`lib/review/auto-queue*.ts`,
  `components/review/SmartQueue.tsx`) and meaning check
  (`lib/review/choices.ts`, `ReviewCardPanel.tsx`).
- `DESIGN.md` and `PRODUCT.md` record all of the above as owner-directed.

## Part 1: what is not done

### 1.1 Commit and PR (do first)

Follow `AGENTS.md`: never commit on `master`; squash-merge through a PR.
Suggested split into coherent commits:

1. `fix(ui)`: design-drift fixes.
2. `feat(ui)`: copybook redesign (tokens, font, HanziCells, Seal, DESIGN.md).
3. `feat(review)`: smart queue and meaning check.
4. `feat(lessons)`: one section at a time.
5. `fix(search)`: one row per word.
6. `feat(tutor)`: disable behind a build flag.

`AGENTS.md` had an uncommitted change before this work started (the Next.js
block re-added by `next dev`); commit it with the work.

### 1.2 End-to-end tests

Install browsers (`npx playwright install chromium webkit`) and run
`npm run test:e2e`. Expect failures to fix in these areas:

- **Lesson paging.** Specs that scroll to, count, or click a section other than
  the first now find it `hidden`. Either click "Show all sections on one page"
  first or page with "Next section". Likely files: `mobile-learning.spec.ts`,
  `mobile-minimap.spec.ts`, `mobile-study-progress.spec.ts`,
  `mobile-source-navigation.spec.ts`.
- **Review.** Opening `/review` after any studied section now auto-adds up to
  ten cards, and recognition cards show four choices before "Reveal". Specs that
  expect an empty deck or click "Reveal source meaning" need
  "Reveal without choosing" or a seeded `localStorage["review-auto-queue"]="off"`.
  Decision 2 below approves twenty-card queue and round caps with the original
  priority weights; update the limits and affected assertions when implemented.
- **Tutor.** `mobile-tutor.spec.ts` self-skips unless
  `NEXT_PUBLIC_TUTOR_ENABLED=true` at build time.
- **Lesson rows.** "No sections studied" is no longer rendered.
- **Visual assertions** on radii, the gold hero button, or the hero glow.

Add new e2e coverage for: the pager (next, previous, resume lands on the right
page, section map turns the page), the smart-queue notice and its undo, the
meaning check, and the merged `gongzuo` row.

### 1.3 Express Learn revamp (not started)

Scope change (decision 6): Express Learn is now the single interactive
learning page and also takes over the lesson Learning view. Everything below
still applies; add the "by lesson" path described in decision 6, and use the
corner and control language in decision 7 where this section says "copybook
language".

Owner's brief: "go wild on how to make it even more engaging and more
informative, especially the grammar menu and specialized HSK topics."

Data available (`generated/express-catalog.json`, `generated/grammar-index.json`):
54 grammar points (each with `topic_zh`, `topic_en`, `explanation_zh`,
`explanation_en`, optional `table`, `examples`, lesson and section ids, and a
curated `category` of word / phrase / sentence), 13 topics, 3 courses
(HSK 1 published), 501 words.

Proposed scope, in the copybook language:

- **Grammar menu as a pattern index.** Replace the three text rows with an
  index grouped word / phrase / sentence, each point shown as its pattern in
  practice cells with a one-line English gloss and its lesson number. Add a
  studied seal per point and a per-group progress count.
- **Grammar detail as a worked page.** Pattern at the top in cells, the
  explanation, then examples one at a time (same pager pattern as lessons),
  ending with a short "build the sentence" check from the point's own examples
  (reorder the source words; no invented sentences).
- **HSK topics as a route.** Topics in numeric order as stamped stops; each
  topic opens on a goal ("12 sentences"), plays entries one at a time with
  device pronunciation, and ends on a recap with a seal. Keep "Upcoming" levels
  non-actionable.
- **Feed Review.** Studied grammar points and topic sentences become queue
  candidates (see 1.4).

Constraints from `DESIGN.md` and `PRODUCT.md`: never invent pinyin, meanings or
examples; keep printed pinyin whole next to its Hanzi; app-added English keeps
its "learning aid" attribution; never autoplay audio; 44px targets.

Run it through Impeccable: `/impeccable shape` for the plan, then build. The
surface brief is `.impeccable/surfaces/app-express-path-page-tsx.md`.

### 1.4 Grammar cards in Review

The smart queue enrolls words and characters only. To add grammar:

- `ReviewCard.kind` is `"recognition" | "writing"`. A grammar card can stay
  `recognition` with id `grammar:<pointId>:recognition`, `front` = `topic_zh`,
  `back` = `explanation_en` (or the attributed learning aid).
- Add an enroll function beside `enrollVocabularyBatch` in `lib/review/fsrs.ts`.
- Extend `rankQueue` candidates with a `kind` and add the signal "grammar point
  in a studied section" (`lessonProgress.completedSectionIds` contains the
  point's `section_id`).
- `meaningChoices` should draw distractors from cards of the same kind only.
- Unit tests in `tests/unit/review-auto-queue.test.ts`.

### 1.5 Smaller items

- **Remember the reading view.** "Show all sections on one page" resets each
  visit. Persist it: add a typed key to `PreferenceValues` in
  `lib/storage/preferences.ts` (and decide whether backups carry it), or use a
  per-device `localStorage` flag like the theme.
- **Accessible names (WCAG 2.5.3).** Vocabulary rows are named "Explore 家"
  while showing Hanzi, pinyin and meaning. Make the name start with the visible
  text. 27 test references use the current name
  (`grep -rn 'Explore ' tests`).
- **Tutor replies are not announced** (`aria-live="off"`); only relevant if the
  tutor is re-enabled.
- **Guard gaps.** `scripts/check-ui-foundation.mjs` does not reject `m--N`
  utilities, `[&_x]:` selectors in feature code, or literal pixel radii. Add
  rules so the drift cannot return.
- **Impeccable housekeeping.** `.impeccable/design.json` is stale: run
  `/impeccable document` in a fresh session. The finish review was done
  in-thread without the independent reviewer; run `/impeccable critique` once
  the colour revamp lands. Baseline score: 26/40
  (`.impeccable/critique/2026-11-14T18-25-51Z__app-page-tsx.md`).
- **Desktop Home hero** has a large empty band between the brush mark and the
  title cells (`pt-48` in `components/home/StudyHome.tsx`).
- **Font upkeep.** Re-run `python3 scripts/prepare-hanzi-font.py` (needs
  `fonttools` and `brotli`) whenever corpus or interface Hanzi change; add it to
  `npm run corpus:check` or document it in `AGENTS.md`.

## Part 2: colour revamp, "Ink, paper and cinnabar"

### Why

The artifact's brand book states the current rule:

> "`primary` (deep teal) is the current task's one primary action, headings, and
> the filled indicator of the selected option."

and for hero surfaces:

> "Hero surfaces are copybook covers: `night` with `on-night` text,
> `on-night-muted` support and one printed frame inset 6px."

Teal and mint are the last part of the look that reads as a generic app. A
copybook uses dark ink on white paper, ruled in green, corrected and sealed in
red. The owner selected indigo ink for the main text, actions and cover
surfaces. The revamp moves the palette to those materials and keeps every
token name, so components do not change.

Rules from the artifact that stay as they are:

> "`cinnabar` is the seal: it marks finished work and is never an error color."

> "`gold` is for scoring only: the quiz, the level star, clean stroke pips, and
> the brush marks on hub tiles."

> "Outline cards, list cards, sheets, dialogs and practice cells with `rule`;
> draw a cell's dashed centre guides in `rule-guide`. These are the printed
> grid, not control boundaries."

### Target values

Owner decision, 2026-11-15: use indigo ink `#1f2a44` for `foreground`, `primary`
and `night`. The remaining values are starting points only. Every pair must
be measured before it ships (see "Acceptance"). Light theme first; dark
values are proposals.

| Token | Now (light) | Target (light) | Target (dark) | Role |
| --- | --- | --- | --- | --- |
| `background` | `#f5f5f2` | `#f4f4f0` | `#141311` | Paper; cool, not cream |
| `surface` | `#ffffff` | `#ffffff` | `#1d1c19` | Page of the copybook |
| `foreground` | `#293b3d` | `#1f2a44` | `#e8e5df` | Indigo ink |
| `primary` | `#123f44` | `#1f2a44` | `#e8e5df` | Primary action, headings, selected fill |
| `primary-hover` | `#1d555b` | `#3a3632` | `#ffffff` | |
| `primary-foreground` | `#ffffff` | `#ffffff` | `#141311` | |
| `night` | `#123f44` | `#1f2a44` | `#26241f` | Cover cloth and header |
| `night-deep` | `#0c3034` | `#0f0e0c` | `#0f0e0c` | |
| `on-night` | `#eef6f3` | `#f4f4f0` | `#f4f4f0` | |
| `on-night-muted` | `#a9c6c1` | `#b8b4ab` | `#b8b4ab` | |
| `muted` | `#e9edeb` | `#eaeae5` | `#26241f` | |
| `muted-foreground` | `#556467` | `#5c5850` | `#aaa69c` | |
| `border` | `#c6cecb` | `#cfcfc8` | `#35322c` | |
| `control-border` | `#7d8b87` | `#807b72` | `#7d786e` | Must stay at or above 3:1 |
| `rule` | `#a3c2b8` | `#8fc0a6` | `#2f5a47` | Printed grid green |
| `rule-guide` | `#c9dbd5` | `#c4dfd0` | `#234536` | Dashed cell guides |
| `accent` | `#b9e6d5` | `#cfe9da` | `#1f4532` | Selection; now grid green, lighter |
| `selected-border` | `#629d87` | `#3f8f6b` | `#5fb58c` | Selected chip, hovered list card |
| `writing-ink` | `#17656a` | `#1c1a17` | `#e8e5df` | Live strokes are ink |
| `writing-highlight` | `#397e66` | `#3f8f6b` | `#5fb58c` | |
| `cinnabar` | `#c8423b` | unchanged | `#e2665e` (unchanged) | Seal only |
| `gold`, `gold-deep`, `glow` | unchanged | unchanged | unchanged | Scoring only |
| `focus` | `#326fe4` | unchanged | `#7aa5ff` (unchanged) | Stays blue so it never reads as ink |

Leave unchanged: `pinyin-ink`, `tone-1` to `tone-4`, the info / success /
warning / error pairs, `quiz-*`. Re-check them against the new grounds; adjust
only where a pair falls below its floor.

Follow-on tokens to retint from the same neutral family: `header-muted`,
`brand-border`, `vocabulary-hover`, `vocabulary-border`, `dialogue-border`,
`table-head`, `skeleton`, `scrollbar-thumb`, `writing-border`, `writing-guide`,
`writing-outline`, `sheet-overlay` (currently translucent teal `#092e3670`;
make it translucent ink).

Retune the related hover, cover-depth, handwriting and dark-theme proposals
to suit the selected indigo palette during implementation, then measure
their contrast pairs.

### Where to change it

1. `app/styles/base.css`: the `:root` block and the
   `:root[data-theme="dark"]` block. Nothing else should need a colour edit if
   components only use tokens.
2. Search for teal literals that bypass tokens and decide each one:
   `grep -rnE '#123f44|#0c3034|#16484d|#1d555b|#17656a|18 63 68' app components public`.
   Known sites: `public/icons/icon.svg` and the generated PNG icons
   (`npm run assets:icons`), `app/manifest.webmanifest` theme colour, the
   pre-paint theme colour meta if any, and the hub tile `--hub-*` paint in
   `app/styles/ui.css`.
3. The sky theme switch (`app/styles/theme.css`) and quiz art keep their own
   literals by owner decision. Check they still sit well on an ink header.
4. `DESIGN.md`: frontmatter `colors`, the Colors section ("Deep Teal", "Mint
   Selection", "Drawing Teal" names), the dark-theme values listed under "Hub
   calligraphy and dark theme", and the Overview's "Deep teal as cover cloth and
   ink" line.
5. `.impeccable/surfaces/app-page-tsx.md`: the OWN-WORLD block says "ruled in
   copybook green-teal ... ink text"; update it to the new palette.

### Acceptance

- Contrast, both themes: body and supporting text at or above 4.5:1 on
  `background`, `surface`, `accent` and `muted`; pinyin and all four tone
  colours at or above 4.5:1 on `surface`, `background` and `accent`;
  `on-night` and `on-night-muted` at or above 4.5:1 on `night`; white (light)
  or dark (dark) seal text on `cinnabar` at or above 4.5:1; `control-border` and
  `focus` at or above 3:1 on every ground they land on. The session's check
  script pattern: compute WCAG ratios from the token table for each pair.
- `npx axe` equivalent: no new violations (current baseline is one rule,
  `label-content-name-mismatch`).
- `impeccable detect --json app components`: zero warnings.
- Look at Home, Lessons, a lesson page, Writing, Review, Quiz setup and play,
  Express and Settings at 390x844 and 1280x800 in both themes. Check that
  selection (now green) is still distinct from "studied" success green; if not,
  keep `accent` green and move success toward the seal (a seal already marks
  finished work).
- `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`.

### Updating the artifact

The artifact's tokens are generated from `base.css`. After the colour change:

1. Regenerate `tokens.json` from the new `:root` blocks (every colour token
   keeps its name; update each `usage` note that says "deep teal" or "mint").
2. Update `README.md` (Color section and the opening paragraph), the `Cover`
   preview (its blocks bind to `night`, `rule`, `cinnabar`, `gold`, so they
   follow the tokens; re-render and look in both themes), and the app icon in
   the Logos group if `public/icons/icon.svg` changes.
3. Publish only the changed files to
   <https://claude.ai/artifact/3SyJwjYHD18S6gUrRNRExk>, reading
   `project/design-system.json` again right before sending it, and set its
   `lastChange` note. Its `tokens.json` `meta.ref` should name the commit.

## Part 3: revision watchlist

### The spirit of the platform (owner, 2026-11-15)

Judge every screen against this before shipping it:

- **Mobile first.** Designed for a thumb on a phone; desktop is the adaptation.
- **Not imposing.** One small thing to do at a time. No walls of fields, no
  page of blanks, no form that looks like homework.
- **Fun, like Duolingo or another gamified app, not a digital book.** Tapping,
  choosing and instant feedback beat typing into boxes and reading a page.

This sharpens the direction contract: the copybook supplies the look (type,
palette, cells, seals); the *interaction* model is a game, not a textbook page.
Where `DESIGN.md` or `PRODUCT.md` still describe a reader of source material
with forms attached, this statement wins, and those documents need updating.

### W1. Lesson mini-exercises (fill-in forms)

Owner's report, with a screenshot of a Lesson 1 exercise: four numbered prompts
(for example "1. 你好！ Nǐ hǎo! B: ______ !"), each followed by a full-width empty
text box, and one grey "Check answers" button at the bottom.

Problems:

1. **It looks like a paper worksheet.** A stack of large empty text fields is
   the most imposing thing on the platform and has none of the copybook
   language (no cells, no seals) or any game feel.
2. **Typing Chinese into a free-text box on a phone** is slow and error-prone
   for a beginner, and is the wrong input for a blank that has a known answer.
3. **Answering one question reveals every answer.** "Check answers" grades the
   whole form at once, so checking a single filled blank exposes the solutions
   to the ones not yet attempted. This is a correctness bug as well as a design
   one: the learner loses the chance to answer the rest.
4. The disabled-looking grey primary button reads as unavailable.

Where: `components/exercises/ScoredExercise.tsx` (the form, the table variant,
and scoring display), with scoring in `lib/exercises/scoring.ts` and types in
`lib/exercises/types.ts`. Also review `SelfRatedExercise.tsx` and
`SpeakingExercise.tsx` for the same worksheet pattern.

Direction for the fix:

- **One prompt per screen**, using the same pager pattern as lessons
  ("Question 2 of 4", progress as stamped cells).
- **Tap, don't type.** Where the source supplies an answer key, offer the
  answer as tappable choices or a word bank built from the exercise's own
  answers and vocabulary (no invented distractor sentences); the chosen tiles
  drop into the blank's practice cells. Keep a keyboard path for learners who
  want to type.
- **Check one answer at a time.** Feedback applies only to the current prompt:
  correct gets a seal and moves on; wrong shows that prompt's answer and lets
  the learner retry or continue. Never reveal answers to unattempted prompts.
- **End with a recap**: score, the ones missed (which feed the Review smart
  queue as a new "missed in an exercise" signal), and a clear next step.
- Keep what `PRODUCT.md` requires: exercises with no supplied key stay
  ungraded, self-rated speaking and writing stay self-rated, scores are never
  review ratings, and saved attempts (`exerciseAttempts`) keep their schema or
  get a migration.
- Tests: update `tests/components` for the exercise components, and add a case
  proving that checking one prompt does not disclose another prompt's answer.

### W2. Audit every other surface against the spirit

The same test applies beyond exercises. Known candidates:

- **Lesson reader sections** still present source material as a page to read
  (vocabulary lists, dialogue, tables). Paging fixed the scroll; the content
  itself is not yet interactive.
- **Settings and restore flows** are long forms; acceptable for settings, but
  check they are not imposing on a phone.
- **Vocabulary search** results and the detail sheet are reference-style.
- **Express Learn** (1.3) should be designed game-first from the start.
- **Writing practice**: the goal strip is gamified; the controls around the
  canvas are still tool-like.

### W3. Lesson reader: the book, paged by default

Superseded on 2026-11-15 by decision 6. The earlier instruction to leave the
Original source view untouched no longer applies. The lesson page becomes the
book: the complete canonical lesson in source order, with no gamification, and
it may be redesigned. Decision 6 gives the full specification. W4 and W5 still
do not apply to it; interactive steps belong in Express Learn.

### W4. Deep audit of Learning and all of Express Learn

Scope change (decision 6): the lesson Learning view is removed from the lesson
page and rebuilt as the "by lesson" path inside Express Learn. Read "Learning"
below as that path. The audit still walks the current Learning view, because
it is the inventory of what the new path must cover.

Owner's brief: audit the implementation of the lesson **Learning** view and the
**whole Express Learn experience**. Both should be:

- **Immersive: reduce scrolling as much as possible.** The target is one
  screenful per step on a phone. Paging by section (done) is the first cut;
  a section that is still several screens tall (a 30-word vocabulary list, a
  long dialogue, a table) should itself be stepped, card by card or line by
  line, with the controls staying in thumb reach.
- **Informative: teach in the margins.** Add small, dismissible information
  bubbles at the point of need, for example:
  - **Grammar rule bubbles** on a word or pattern where a grammar point from the
    corpus applies (the 54 points in `generated/grammar-index.json`), linking to
    the full point.
  - **Chinese fun fact of the day** on Home and at the end of a session.
  - **Tone change notes** where pronunciation shifts in context: third-tone
    sandhi (你好 said as ní hǎo), 不 before a fourth tone, 一 before different
    tones, and the neutral tone.
  - Similar aids: measure-word hints, character component or radical notes,
    usage contrasts between near-synonyms.

Audit method (deliver findings before building):

1. Walk every Learning section type and every Express screen (hub, word list,
   grammar groups and detail, HSK levels, topics, entries, flagged material,
   collection practice) at 390x844. For each, record screens of scroll, number
   of visible controls, what the learner *does* (reads, taps, types), and where
   it fails the platform spirit (Part 3).
2. Map each to an interaction pattern: stepper, flip card, tap-to-reveal, word
   bank, listen-and-pick, speak (W5).
3. Inventory the facts available for bubbles and mark their source.
4. Run `/impeccable critique` on `app/lessons` and `app/express`, then
   `/impeccable shape` for the plan.

Content rule for bubbles (this is the hard part; do not skip it):

- `DESIGN.md` and `PRODUCT.md` forbid inventing pinyin, meanings or textbook
  content, and require app-added English to be labelled as a learning aid. Tone
  sandhi notes, fun facts and usage tips are **app-authored** material, not
  textbook content.
- Owner decision, 2026-11-15: study tips, tone notes and fun facts are approved
  for implementation and shipping without further owner approval prompts.
  The implementer checks accuracy and sources or rationale, and marks entries
  reviewed; there is no separate owner review gate.
- Planned text location: `lib/express/curation/study-aids/`, with
  `study-tips.json`, `tone-notes.json` and `fun-facts.json`. Keep all authored
  learning text in these files so the owner can find and analyze it directly.
  Add a `README.md` explaining the files, entry fields and validation. Every
  entry keeps a `status` (draft / reviewed) and a source or rationale; ship
  only entries reviewed by the implementer. Show a visible "Study tip"
  attribution distinct from source text. Printed pinyin stays exactly as
  printed; a sandhi note explains the spoken change and never rewrites the
  printed pinyin.
- Tone-change bubbles should be rule-driven from the printed pinyin (two third
  tones in a row, 不 or 一 followed by a given tone) so they are consistent and
  testable, with unit tests for each rule.
- The tutor is disabled; none of this may depend on an LLM at runtime.

Implementation notes: a shared `Bubble` (popover on tap, never hover-only, 44px
trigger, dismissible, keyboard and screen-reader reachable, no shadow per the
flat rule) in `components/ui/`; fun facts keyed by date so the day's fact is
stable offline.

### W5. Speaking test with speech scoring (lessons and quiz)

Owner's brief: add a speaking test to the lessons and to the quiz, using a
speech detection algorithm that scores how correct the learner's speech is.

What exists to build on:

- `components/exercises/SpeakingExercise.tsx`: speaking exercises today are
  **self-rated**, by design.
- On-device voice input was added for the tutor (commit `d291546`,
  "on-device voice input"), with `/api/tutor/transcribe` and a downloadable
  speech model. That route is now behind the disabled tutor flag (`proxy.ts`
  returns 404 for `/api/tutor/*`), so speech recognition needs its own home
  outside the tutor (for example `lib/speech/`) before it can be reused.
- Device pronunciation (speech synthesis) and the quiz's "Listen and pick" game
  already handle the "no local Mandarin voice" case; follow that pattern for
  "no microphone / no recognition".

Approved scoring scope, owner decision 2026-11-15: implement both recognition
matching and tone scoring through pitch analysis. Validate and present them
as separate feedback signals. Recognition matching alone does not complete
this work.

1. **Recognition match.** Record the learner, transcribe with
   on-device Mandarin recognition, convert both the target and the transcript to
   toneless and toned pinyin, and score by syllable alignment (edit distance):
   which syllables were heard, which were missed or substituted. Honest label:
   "what the recognizer heard", not a pronunciation grade.
2. **Tone check.** Recognizers return characters, so a wrong tone often still
   yields the right word. Real tone scoring needs pitch tracking on the audio
   (fundamental-frequency contour per syllable compared with the expected tone
   shape, normalised to the speaker's range). This is a separate signal-
   processing piece and should be scoped and tested on its own.
3. **Phoneme-level pronunciation scoring** (goodness-of-pronunciation with
   forced alignment) is a research-grade feature; out of scope unless the owner
   asks for it explicitly.

Requirements:

- **Lessons:** a "Say it" step for dialogue lines and vocabulary in the "by
  lesson" path of Express Learn (not in the lesson reader; see decision 6),
  one item per screen: listen, record, see the
  per-syllable result, retry or continue.
- **Quiz:** a fifth game, "Say it", with the same lantern, combo and score rules
  as the other four; a miss costs a lantern. Selectable but disabled with a
  stated reason when the microphone or recognition is unavailable, like "Listen
  and pick".
- **Privacy and offline:** audio is processed on the device and never uploaded
  or stored; say so on first use. Ask for microphone permission only when the
  learner starts a speaking step. Keep the speech model out of the service
  worker precache; download on request with visible progress.
- **Accessibility:** speaking is never the only way to pass. Every speaking
  step has a visible "Skip speaking" path, and lesson progress never depends on
  a speech score. Results are stated in words, not colour alone.
- **Honesty:** `PRODUCT.md` says speaking is self-rated and ungraded; this
  changes that. Update `PRODUCT.md` and `DESIGN.md`, present the score as
  practice feedback, keep the self-rating available, and do not turn a speech
  score into a review rating automatically.
- **Tests:** unit tests for the pinyin alignment and scoring with fixed
  transcripts, and for pitch extraction and tone scoring with fixed audio or
  contour fixtures. Component tests with mocked speech processing cover
  permission denied, no speech heard, partial match, full match and no usable
  pitch signal.

Risk to state up front: recognition accuracy for beginners' accented Mandarin
on a phone browser is uneven, and on-device models are large. Prototype and
validate both recognition matching and pitch analysis on real devices before
shipping the quiz game.

## Owner decisions (2026-11-15)

1. **Ink colour: decided.** Use indigo ink `#1f2a44` for the main text,
   primary actions and cover surfaces (`foreground`, `primary`, `night`).
2. **Review pace: decided.** Raise the automatic queue target and review-round
   cap from ten to twenty cards. Keep the original priority weights: quiz
   misses 5, flags 4, handwriting mistakes 3, studied lessons 2. Other Review
   parameters retain their current values. Recorded in this handoff only;
   implementation remains pending.
3. **Speech scoring: decided.** Implement both recognition matching and tone
   scoring through pitch analysis (W5), with separate validation and feedback.
4. **Study-aid approval: decided.** The owner approves study tips, tone notes
   and fun facts without further approval prompts. The implementer checks
   accuracy and records sources or rationale. Keep the authored text clearly
   located in the planned `lib/express/curation/study-aids/` files described in
   W4 so the owner can analyze it directly.
5. **Work order: decided, revised after decisions 6 and 7.**
   1. Commit the current branch work (1.1).
   2. Colour revamp (Part 2) together with the corner and control language
      (decision 7), since both change the same token files. Run the Part 2
      acceptance checks, then update `DESIGN.md` and the artifact once.
   3. Express Learn as the single interactive page (1.3, W1, W4, decision 6).
   4. Lesson reader as the book (decision 6).
   5. Grammar cards in Review (1.4), the review pace change (decision 2),
      speech scoring (W5) and the smaller items (1.5).
6. **Learning and Express Learn: decided, merge.** See "Decision 6" below.
7. **Corners: decided, rounded by role.** See "Decision 7" below.

### Review pace explained (decision 2)

The automatic queue supplies cards from quiz misses, flagged material,
handwriting mistakes and lessons with a studied section. `QUEUE_TARGET` in
`lib/review/auto-queue.ts` controls the size of the waiting pile. It counts
every active card that has never been rated (`card.reps === 0`), including
manually added cards and writing cards; suspended cards do not count.

Approved targets: twenty cards waiting for their first review and up to
twenty due cards per round. Keep the original priority weights (5 / 4 / 3 / 2)
and the current values of other Review parameters. The current implementation
still uses ten for the queue and round limits; the owner requested
documentation only in this session.

After implementation, opening Review should add eligible cards up to the
remaining allowance:

- Fourteen cards waiting: it can add up to six.
- Twenty or more waiting: it adds none.
- Review eight of those twenty: a later visit can add up to eight more.

Refilling happens on visits, so the learner can encounter more than twenty new
cards across a day. Previously rated cards can also come due alongside this
pile. Review rounds should also contain up to twenty due cards, keeping the
queue and session caps at the approved twenty-card limits.

This choice controls the supply of new material and the size of a round; it
does not set a daily workload limit. Decision 2 is closed; the code change is
future work.

## Decision 6: one interactive page, one book (owner, 2026-11-15)

The owner raised that a gamified Learning view would duplicate the revamped
Express Learn. Resolved: merge them. There are no open questions left in this
section.

### The boundary

- **Express Learn is where the learner does things.** Anything checked,
  stamped or scored lives here: stepped vocabulary, dialogue lines, grammar
  points, topics, exercises (W1), tips and bubbles (W4), "Say it" (W5).
- **Lessons is the book.** The learner reads and looks things up. It shows
  every section of the lesson as printed, exercises included, with no scoring.

### Menu and routes

- The Learn hub keeps its two entries and their routes: **Textbook lessons**
  (`/lessons`) and **Express Learn** (`/express`). Routes and names do not
  change, so saved `studyDestinations` and existing links keep working. Update
  the two hub descriptions in `components/layout/StudyHub.tsx` to state the
  boundary above.
- Express Learn gains a third way in beside grammar and topics: **by lesson**.
  It lists the lessons in numeric order and plays one lesson's sections as
  steps. Add its routes in `lib/express/routes.ts`. Every path uses the same
  step components; build the activity engine once.

### Lesson reader

- Remove the Learning / Original source toggle
  (`components/lessons/LessonViewControls.tsx`). The reader shows the canonical
  lesson only: same content, same section order, printed pinyin and nulls
  untouched.
- Replace it with a layout toggle, saved in `lib/storage/preferences.ts`:
  - **Paged (default):** the lesson is split into slides, one section per
    slide, and a long section is split further at natural breaks (vocabulary in
    groups, dialogue by exchange) so a slide rarely needs scrolling on a phone.
    Splitting never reorders, drops or merges source content. Previous and
    Next stay in thumb reach.
  - **Full page (legacy):** the current single scrolling page.
- If a saved view mode exists from the old toggle, map `learning` to paged and
  `source` to full page.
- Both layouts are redesigned. The owner finds the current page bare and
  cluttered: improve typography, spacing and section separation in both, and
  improve the existing navigation help (`LessonMinimap.tsx`,
  `use-fragment-navigation.ts`) so the learner always sees where they are and
  can jump to any section.
- **Listening audio.** Listening sections currently offer no sound. The corpus
  holds audio metadata only (`audio_meta` in `schemas/common.schema.json`), not
  recordings, so add device pronunciation (`lib/express/speech.ts`) for the
  printed Hanzi in those sections. Playback starts only on a tap, is labelled
  as the device voice and not the textbook recording, and is hidden with a
  stated reason when no Chinese voice is available.
- Exercises appear as printed, with a "Practise this" link to the same
  exercise in Express Learn. The reader has no answer fields.

### Source links and saved progress

- Every Express Learn step keeps a "See in lesson" link built by `sourceLink`
  (`lib/express/source-link.ts`). It opens the reader at that item, on the
  right slide when paged. The reader links back with "Practise this".
- No learner record is discarded. `lessonProgress`, `exerciseAttempts`,
  `studyMarks` and `collectionPractice` keep their stores and ids. The "by
  lesson" path reads and writes `lessonProgress`, so a section studied in the
  old Learning view still shows as studied.
- Fragment links to lesson items must resolve in both layouts. Cover this, the
  view-mode mapping and the progress carry-over with tests.

### Documents

Update `PRODUCT.md` where it describes a reader of source material with forms
attached, and `DESIGN.md` for the reader layouts. This decision is the owner's
instruction to change both.

## Decision 7: corners rounded by role (owner, 2026-11-15)

The owner finds the square copybook geometry too boxy, and the earlier design
(one 14px radius on every box) too round and generic. Resolved: rounded, but
less than before, and varied by role. No visual comparison is required before
implementation; the owner declined it.

| Role | Old | Current | Decided |
| --- | --- | --- | --- |
| Copybook artefacts: practice cells, seals, ruled lines | 14px | 0px | 0px |
| Surfaces: cards, panels, sheets, dialogs | 14px | 0px | 8px |
| Pressable controls: buttons, answer choices, word-bank tiles | 14px | 2px | 12px |

- **Tokens.** In `app/styles/base.css` set `--radius: 8px` and
  `--radius-control: 12px`, and add `--radius-cell: 0px`. In
  `app/styles/tokens.css` map Tailwind's named radii onto these steps. Give
  `HanziCells`, `Seal` and the writing grid the cell radius explicitly so they
  stay square.
- **Pressable controls** get a solid 3px bottom edge in a darker tone of their
  own colour, which collapses on press. No drop shadows and no pill shapes.
  State must not rely on the edge alone; keep the existing colour, icon and
  text cues.
- **Feedback.** A checked answer shows a result band at the bottom of the
  screen with the outcome and the next action in thumb reach. A correct answer
  also stamps the seal.
- **Motion.** Press-down on tap, seal stamp and step slide only, all disabled
  under `prefers-reduced-motion`.
- **Unchanged.** Kai Hanzi, the "Ink, paper and cinnabar" palette (Part 2),
  44px targets, and the pictures that are already round.
- **Tuning.** Judge the result at 390x844 against the old and current builds.
  If surfaces look too soft beside the square cells, drop `--radius` to 6px;
  do not go above the values in the table.
- **Documents.** Rewrite the "Square geometry" rule and the two-radii section
  of `DESIGN.md`, add the pressable-control and result-band specifications,
  and update the artifact (see "Updating the artifact"). This decision is the
  owner's instruction to change `DESIGN.md`.
