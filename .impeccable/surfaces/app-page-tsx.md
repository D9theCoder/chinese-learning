---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: ["components/home","components/lessons","components/review","components/layout"]
---

# Red to ink (whole app shell, Home, Lessons, Practice, Review, reader)

Scope: every screen outside the Express world. Mode: Operate (Read inside the lesson reader). Audience: one self-studying learner, phone first, desktop second. Job: see what is fading, bring it back, continue the lesson. Constraints: printed source text, pinyin and order never change; ink states read saved review cards only; the Express world keeps its painted look. Reference: the owner's artifact "EZ Chinese, the whole app in the new look" plus the review of it the owner accepted on 2026-12-30.

## Direction contract

THESIS: Learners trace red characters in black ink. Every word is red until it is learned, turns black as memory lengthens, and fades when a review is due, so progress is the design. Refuses the default dashboard of tiles and counters.

OWN-WORLD: White practice paper, near-black ink, one printing red. Red is spent on characters being learned, on lesson art and on hairline ruling; actions, headings and menus are ink. Square corners, flat fields, no shadows. Kai Hanzi at display size; Andika, a literacy face with full tone marks, for everything Latin. Lesson props (receipt, ticket, menu, calendar, letter, sign) carry market yellow and gingham.

STORY: The learner sees which word is fading, inks it, reviews, and watches one page of characters turn black over months.

FIRST VIEWPORT: Home. One fading character fills a crop-marked square, red strokes turning black on each tap, beside a red field that gives the reading once inked. Then two rows, Review and Continue (black field, primary, thumb reach), then the current book as one unbroken page of characters.

FORM: seed: none (pinned) "start a new branch to implement design" and "major design revamp", said of the artifact and the accepted review. Signature interaction: tap to ink the next stroke. Motion grammar: ink colour changes in place; nothing slides for decoration.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Decisions

- Darkness follows how long the memory lasts (FSRS stability): under 7 days one third, under 21 days two thirds, 21 days or more full ink. A due word drops one step until it is reviewed. A bar under the word repeats the step, so colour is never the only cue.
- A character takes the ink of its best-remembered word. Lessons not yet opened are grey, not red.
- Game wins stamp the lesson. They never darken a word.
- Review keeps its factual ratings ("I could not recall it"); the four inks only illustrate them.
- Dark theme is night paper: learned characters are light, words to trace stay red.
