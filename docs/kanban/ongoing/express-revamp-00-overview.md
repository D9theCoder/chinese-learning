# Express world revamp: overview and decision log

Date: 2026-11-17. Planning baseline: `master` at `ee33ee1` (PR #36,
`ui/icon-illustration-revamp`, squash-merged).

Status: plan only. Nothing in this folder has been implemented. These handoffs
record the owner's decisions from the 2026-11-17 planning discussion and split
the work into stages that can each ship as their own pull request (or several).

## Files in this handoff

| File | Stage | Scope |
| --- | --- | --- |
| `express-revamp-00-overview.md` | all | Decisions, sequencing, constraints (this file) |
| `express-revamp-01-design-fixes.md` | A | Visual fixes on screens that survive the revamp (Lessons, Search, Settings, Quiz art at rest, card surfaces) |
| `express-revamp-02-removals.md` | B | Tone drills, pair/group work, class-activity labels, speaking, Specialized HSK topics |
| `express-revamp-03-world-architecture.md` | C | Planet/region/level model, content format, scoring, storage, routes, HSK templating |
| `express-revamp-04-world-design.md` | C | Design-system revision, planet art, map and level screens |

Work the stages in order: **A → B → C**. A and B do not depend on any open
question. C depends on the design discussion in file 04, which the owner wants
to hold before C's UI is built (the architecture in file 03 can start first).

## Start here (every stage)

1. Read `AGENTS.md`, `CLAUDE.md`, `PRODUCT.md`, `DESIGN.md`.
2. Read the relevant guide under `node_modules/next/dist/docs/` before touching
   routing, `searchParams`, redirects or server/client boundaries. This
   repository's Next.js differs from older releases.
3. Follow the advisor rules in `CLAUDE.md`: call it before committing to an
   approach and before calling a stage done; all SVG art (planet art, new
   icons) is written by the advisor, one item per call, rendered and checked
   before reporting, one commit per item.
4. Branch from up-to-date `master`; squash-merge through a PR; never push to
   `master`. Delete the worktree (not the branch) after merge if one was used.

## Owner decisions (2026-11-17)

These override older text in `PRODUCT.md`/`DESIGN.md`. Each stage that acts on
a decision updates those documents in the same PR.

### Product and content

- **D1. The loaded book is HSK 1.** *Developing Chinese (2nd Ed.) Elementary
  Comprehensive Course 1* is the HSK 1 planet. Its 15 lessons are the planet's
  15 regions. Words in the book that sit outside an official HSK 1 list stay
  where the book teaches them; no filtering for now.
- **D2. HSK 2+ is a template, not content.** Build the code abstraction so a
  later, official and legally obtained HSK book can be mounted (manifest + book
  JSON + planet config + authored Express content) without frontend changes.
  In the UI, HSK 2 and later planets are drawn (animated SVG) but **locked**.
- **D3. Syllabus is undecided.** HSK 3.0 (9 levels) vs the older 6-level HSK is
  TBD. Level boundaries must be config, not code, so either can be chosen later.
- **D4. Express may diverge from the book; Lessons may not.** The owner is the
  author and changes the "never invent / never manufacture" rule **for Express
  Learn only**. In Express, these may be newly authored: example sentences,
  tone practice, the main characters' names, fun facts, grammar explanations,
  and exercises. The **vocabulary** taught must stay the book's, and nothing may
  cross HSK planets (an HSK 1 region may not teach or test HSK 2 material). The
  Lessons reader stays source-faithful exactly as today. No external reviewer
  for authored Chinese for now (indie project); authored content is still
  labelled as app-authored, never as textbook text.
- **D5. Cast.** Ge-chan is the protagonist of the Express world. The book's
  characters (阿明, 马丁, …) may be replaced by an app cast in Express only.
- **D6. Vocabulary scope rule.** A region's exercises may use only words taught
  in that region and earlier regions of the same planet. The owner confirmed
  this is strict enough. Enforce it with a validator (file 03).
- **D7. Remove Specialized HSK topics entirely** (including the 40 essential
  sentences collection) and every dependency on them (file 02).
- **D8. Word list and Grammar** stay as supplementary material but no longer as
  peer "paths". They appear on the Express world page as two plainly visible
  entry cards (new icons) — not inside a hamburger menu — each opening its own
  page. Those pages may scroll and should be fun, interactive and informative
  rather than heavily paged.
- **D9. Lessons page grouped by HSK level** too: HSK 1 (the book) and locked
  HSK 2+ entries.
- **D10. Learner records may be wiped.** There are no real users yet; no
  migration of old Express/lesson progress into the new world is required.
  Prefer a clean new store over a migration.

### Game rules

- **G1. Hierarchy.** Planet (HSK level) → Region (book lesson) → Level (a short
  paged learning session) plus assessments and one boss per region.
- **G2. No forced order.** Every region and level of an unlocked planet is open.
  Learners may skip and replay anything. No placement test for now.
- **G3. Level size.** 3–5 minutes, about 6–8 steps. A region has 4–6 levels.
- **G4. Assessment every 3 levels.** Scored, shows the answer key afterwards,
  does **not** count toward progress. Store only the best score so the map can
  show it.
- **G5. Boss at the end of each region.** Graded. Pass mark **75%**. Scoring
  ≥75 clears the region and stamps it with a seal; below 75 the region shows
  "Boss not defeated" and the learner may retry without limit. A planet is
  complete when every region's boss is cleared. Lifelines: deferred, decide
  later.
- **G6. Everything in an assessment or boss is scored.** No unscored item types
  are allowed there.
- **G7. Speaking is removed platform-wide** and replaced by listening items
  (file 02). Speaking is therefore never part of scoring.
- **G8. Handwriting is scored** with the existing writing-practice stroke
  checker, per character, by stroke mistakes:
  `0 → 100%`, `1 → 80%`, `2 → 70%`, `3 → 60%`, `4+ → 0%`.
- **G9. Score** = points earned / points possible, as a percentage. Each item is
  worth 1 point unless file 03 states otherwise; a handwriting item is worth 1
  point scaled by G8.

### Design

- **V1. Pills are banned** everywhere (already a `DESIGN.md` rule; enforce it).
- **V2. One pressable language.** Every button uses the raised 3D style (3px
  darker bottom edge, press-down). The owner's reference is the bordered
  syllable tile ("fa") in the phonetic contrasts.
- **V3. Remove hover tints on rows** (vocabulary rows); keep `:focus-visible`.
- **V3b. Lessons reader is too spread out**; tighten vertical rhythm (file 01 A7).
- **V4. Fewer disclosures.** Avoid `<details>`/dropdowns that hide primary
  content; make screens compact.
- **V7. All gamification art is advisor-written SVG** (stage icons, nodes,
  planets, sprites, Ge-chan poses, bosses, seals, decorations), plain-text
  SVG with optional SVG/CSS animation, one asset per advisor call (file 04 §3).
- **V6. Card surfaces** (file 01 A10): clickable cards get the raised 3D
  pressable treatment, each area gets a small accent, and cards carry a faint
  copybook detail (all three, owner decision). Done once: in stage A if the
  world theme stays Express-only, otherwise in stage C.
- **V5. The copybook design system is revised** for the planet theme (file 04).
  `DESIGN.md` may be changed for this through Impeccable, as the owner
  explicitly requested.

## Sequencing and PR plan

1. **Stage A** (file 01): one PR, several commits (one per fix area).
2. **Stage B** (file 02): one PR per removal group is fine; at minimum separate
   "speaking → listening" from "topics removal" so either can be reverted.
3. **Stage C** (files 03 and 04): architecture and data first (behind the
   existing `/express` until the map is ready), then the design revision, then
   art (one commit per planet/icon), then the screens. Several PRs.

The Express lesson runner (`components/express/ExpressLessonRunner.tsx`,
`StepEngine.tsx`) is replaced in stage C. Do not polish it in stage A; the
owner's pain points about it (owner item 8: mixed flat and 3D buttons, a
design that is "too boring" for the theme, too many dropdowns, not compact)
are requirements for the new level player (file 04 §2.3).

## Design answers (2026-11-17)

The owner answered file 04 §6. They are recorded in file 04 §6a: an
Express-only space-fiction theme with a distinct theme per planet, a novel map,
Ge-chan as the floating companion guide, evil-monster bosses beaten at 75 or
more, answers revealed only at the end, original synthesised sound effects,
one look in both themes, placeholder names, A10 done now for the rest of the
app, PR #41's scoring choices confirmed, and the tutor's voice input removed.

## Status (2026-11-17)

Work is merged into the integration branch `revamp/gamified-express-learn`;
nothing is on `master` yet (PR #37 targets `master`).

| Stage | PR | State |
| --- | --- | --- |
| A1–A5, A9 (+ toolbar icon buttons) | #38 | merged |
| A6–A8 | #42 | merged |
| A10 card surfaces (3 reference screens) | #49 | CI green; waiting on owner review before merge and rollout |
| B1, B2, B5 | #40 | merged |
| B3, B4 | #39 | merged |
| C1 data layer, scoring, storage, routes, region 1 | #41 | merged |
| C content regions 2–8 / 9–15 | #44 / #43 | merged |
| C2 world player, deferred answers, sound effects | #45 | merged |
| C2 world map, region path, word list, grammar | #46 | merged |
| C2 world art (planets, Ge-chan, boss, nodes, icons) | #47 | merged |
| C2 art wired into screens and players | #50 | merged |
| Tutor voice input removed; Lessons grouped by HSK | #48 | merged |
| `config.yaml` (`express.version`), `/express` serves the world, lesson redirects | this branch | done; the classic runner stays for `legacy` and reader Practise links |

Departures to note: the 14 printed speaking exercises became written,
self-rated prompts (they have no playable target), so `ListeningItem` is not
used outside the world yet; A8 exchange cards and display-only tiles shipped
on the handoff's written direction without a separate owner yes.

## Open items (do not block A or B)

- HSK syllabus choice (D3).
- Lifeline mechanics (G5).
- Whether the authored Express content needs Indonesian translations at launch
  (`lib/i18n/messages.id.json` exists for UI strings). Default: UI strings yes,
  authored learning content English-only until the owner decides.
- Boss monster count (one shared design today) and real HSK 3–6 planet
  designs (dormant stand-ins today).
- The world screens use boxed tags (`HSK 1`, `Open`, `Locked`, `0 of 15
  cleared`, `Ge-chan`, `Regions 1–5`); confirm whether they count as pills.

## Validation expectations (all stages)

`npm run lint`, `npm run typecheck`, `npm test`, `python3 tests/test_lookup.py`,
`npm run build`, then `npm run test:e2e` against a production server on a spare
port (e.g. `PLAYWRIGHT_PORT=3112`; stop it by PID). UI changes need screenshots
in light and dark, at phone (390px) and desktop widths, and with reduced
motion. Report only checks actually run. Rebuilding `.next` breaks a running
user server's styles: tell the owner to restart theirs.
