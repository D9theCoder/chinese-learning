# Stage C2: Express world design

Date: 2026-11-17. Read `express-revamp-00-overview.md` and
`express-revamp-03-world-architecture.md` first.

Status: requirements and open questions. The owner wants a **design
discussion before this stage's UI is built** ("that we would discuss after
this"). Do not start screens until the questions in §6 are answered. Planet art
can be prototyped earlier only if the owner agrees.

## 1. Design-system revision (V5)

`DESIGN.md` describes a *practice copybook* world: paper sheets, Kai type,
grid-green practice cells, cinnabar seals, indigo primary, flat surfaces,
pressable controls with a 3px bottom edge, restrained motion (Decision 7). A
planet/space game theme changes that system. The owner asked to revise it.

Rules for the revision:

- Run it through **Impeccable** (`AGENTS.md`: broad design work and any
  `DESIGN.md` change go through Impeccable or explicit owner instruction; the
  owner has given it for this revision).
- Decide the scope first: (a) the world theme applies to **Express only** and
  the rest of the app stays copybook, or (b) the whole app shifts. Default
  recommendation: (a), with shared tokens (type, radii, pressable edge,
  seal) so Express still feels like the same product.
- Keep what the owner likes: the raised 3D pressable (V2), the seal stamp as
  the "region cleared" mark, Kai Hanzi, Ge-chan.
- Keep accessibility: contrast in both themes, 44px targets, focus-visible,
  reduced motion stops all animation and shows resting art.
- Motion: the world is a documented expressive exception (like the quiz art),
  still disabled by `prefers-reduced-motion`.
- Update `DESIGN.md` (and its sidecar if any) with the revised world section.

## 2. Screens

### 2.1 World page (`/express`)

- Planets as the top-level choice: HSK 1 (published) and locked HSK 2+ (D2).
  Each planet is an animated SVG (§3). Locked planets look dormant (desaturated,
  ringed, a lock), are focusable, announce "HSK 2, locked, coming later", and
  do nothing on activate except an explanation.
- The selected planet's regions as a path/map with 15 region nodes, each
  showing: name, lesson number, levels done (e.g. 3/5), assessment best score,
  boss state (not attempted / not defeated / cleared with seal).
- **Supplementary cards** (D8): Word list and Grammar, plainly visible on the
  page (not in a hamburger), each with a new icon, opening its own page.
- Resume affordance: "Continue: Region 4, Level 2" when there is an
  in-progress node.
- Mobile first: one viewport shows the planet and the next actionable node
  before any scroll (`DESIGN.md` "a screen fits its job in one viewport").

### 2.2 Region path (`/express/hsk-1/r04`)

- Nodes in order (L1 L2 L3 A1 L4 L5 BOSS). All open (G2), but the visual path
  suggests the order. Done nodes stamped; assessments show best score; boss
  node is visually distinct (larger, its own art) and shows pass mark 75.
- Region intro: authored region name and a one-line Ge-chan hook.

### 2.3 Level player (replaces the current runner)

Requirements from the owner's pain points with the current
`ExpressLessonRunner` (screenshot: Lesson 9 "Step 1 of 18"):

- **Compact.** The current step puts title, minimap grid, Previous/Next row,
  card, "Flag for later", "Say it" disclosure and "Practice writing"
  disclosure far apart; one step needs several scrolls. A step must fit one
  phone viewport.
- **No disclosures (V4).** Remove `<details>` toggles ("Say it", "Practice
  writing these characters"). Content that matters is a step of its own;
  secondary actions go behind one control.
- **One button language (V2).** The current screen mixes flat secondary
  buttons (Previous), solid primary (Next, Record) and bordered 3D tiles (每,
  天). Everything pressable uses the 3D edge.
- **Not boring.** The owner finds the current runner too plain for the theme.
  Bring the world's look into the player: Ge-chan presence, region colour,
  progress as a travel line rather than a grid of ruled cells.
- Navigation: progress line at top, close (back to region) at top-left, one
  primary action at the bottom within thumb reach; Previous as a secondary
  control, not a full-width row.
- Feedback: `ResultBand` at the bottom (exists), seal on correct.
- No Record button (speaking removed, G7).

### 2.4 Assessment and boss

- Intro card: number of items, pass mark (boss only: 75), "scored, not counted"
  (assessment only).
- During: one item per screen, progress line, no answer reveal until the end
  for the boss (decide for assessments: reveal per item or at the end; default
  at the end, both).
- Result: score large, pass/fail state, item-by-item answer key with the
  learner's answer and the correct answer, Retry and Back to region. Boss pass
  triggers the existing confetti and the seal; fail states encouragement and
  the retry, never a dead end.
- Handwriting item: the existing writing surface (no CSS transforms on it, per
  `DESIGN.md`), showing the per-character score after submit.

### 2.5 Word list and Grammar pages

The owner wants these "fun, interactive and informative", scrolling allowed,
not heavily paged. Proposal to discuss:

- **Word list:** grouped by region (lesson), each group a grid of word tiles
  (Hanzi, pinyin, meaning, tap to hear, flag), a sticky region index, a filter
  by "words I flagged / words in regions I cleared", and a quick self-check
  toggle (hide meanings, tap to reveal). Keep main / supplementary / proper
  name groups in source order (`PRODUCT.md`).
- **Grammar:** grouped by Word / Phrase / Sentence grammar (existing
  categories), each point a compact card: pattern formula, one or two
  examples with audio, a "try it" mini item (scramble or fill) inline, link to
  the region that teaches it. Authored explanations allowed (D4).
- Both drop the pill badges and dropdowns.

## 3. Art (advisor writes it; `CLAUDE.md` rules)

**Owner decision (2026-11-17): every gamification asset is written by the
advisor.** This covers stage/level icons, region and boss nodes, planets,
sprites, Ge-chan and cast poses, seals, badges, map decorations and any other
game art. The advisor writes it as plain-text SVG (inline SVG animation, CSS
keyframes or SMIL are allowed). The implementer pastes it in unchanged and
changes it only when a render shows a defect, saying what changed. No raster
images, no generated bitmaps, no third-party icon or sprite packs, and no
art drawn by the implementer. One asset per advisor call (two at most if
both are simple), one commit per asset.

One item per advisor call; one commit per item; render at rest and mid-loop;
light, dark, small size, reduced motion. Rest state must not show
animation-only elements.

| Item | Notes |
| --- | --- |
| HSK 1 planet | published state; idle loop (slow rotation, drifting clouds or ring); hover/focus/press reaction |
| HSK 2 … HSK n planets | one distinct design each; locked state (dormant) plus the unlocked state for later |
| Region node(s) | small, repeatable; states: open, done, cleared (seal) |
| Boss node | distinct per planet or one shared design |
| Word list icon | 24-unit grid, 2px round strokes, `currentColor`, accent rule in `DESIGN.md` |
| Grammar icon | same constraints |
| Ge-chan poses | only if the design discussion asks for them; reuse `GeChan.tsx` |

Constraints to give the advisor each time: viewBox (decide a planet viewBox,
e.g. 160 × 160), CSS variables instead of literal colours, class/data-part
names the CSS depends on, the trigger (hover/focus/press on the planet
button), and the rest-state rule.

How many HSK planets to draw depends on D3 (6 or 9). Draw HSK 1 and HSK 2
first; the rest after D3 is decided, unless the owner says draw all.

## 4. Fixes already scheduled elsewhere

- Pills, settings nav, row hover, icon alignment, search alignment, initials
  grid, Lessons button audit: stage A (file 01).
- Speaking removal and listening item: stage B (file 02).

## 5. Acceptance

- Screenshots of every screen in §2, light and dark, 390px and 1280px, reduced
  motion; planet art frozen at three points of its loop.
- A step of the level player fits a 390 × 844 viewport without scrolling for
  every step type in HSK 1 region 1.
- Keyboard: every node, planet, item and result action reachable and
  operable; locked planets announce their state.
- No pills, no disclosures in the player, one pressable style.

## 6a. Owner answers (2026-11-17) — these override §1–§5 where they differ

1. **Theme scope: Express only.** The rest of the app stays copybook and gets
   the A10 card revision now (file 01 A10). Express world cards are designed
   here, in the world's own style.
2. **Visual direction: space fiction**, in the spirit of a space-travel RPG
   where every planet has its own distinct theme (landscape, palette,
   atmosphere, motifs). Use the genre feel only: never copy any existing
   game's characters, names, art, UI or music.
3. **Map layout: free creative choice, but it must be novel.** Avoid the
   default vertical "lesson path with circles" pattern. Run the design
   through Impeccable and `/frontend-design` and show the owner a comp first.
4. **Names: placeholders for now.** The owner will name planets and regions
   later; keep names in data, never hard-coded in components.
5. **Ge-chan is the main mascot and guide**: a floating companion who
   introduces planets and regions, gives hints, reacts to answers and
   narrates levels (genre reference: an RPG companion guide). Ge-chan's
   look stays original and is drawn by the advisor (V7).
6. **Bosses are evil monsters** that are defeated only when
   the learner scores at or above the pass mark (75). Below 75 the monster
   survives and the learner retries. Each monster is advisor-drawn SVG (V7),
   themed to its planet. How many distinct monsters (one per region, per
   planet, or a few reused) is still open: draw one for region 1 first and
   ask the owner when showing the comp.
7. **Answer reveal:** in assessments and bosses, never reveal per question.
   Show the score and the full answer key only after every item is done.
8. **Sound effects: create our own.** Original sounds synthesised in code
   (for example Web Audio) for correct, wrong, level clear, boss hit and boss
   defeated. No third-party audio files. Respect reduced motion where sound
   accompanies motion, and add a Settings toggle.
9. **Light and dark: the Express world looks the same in both themes.** Only
   shared general components that the world reuses (Button, sheets, dialogs)
   follow the app theme. Contrast must pass in the world's own palette.
10. **Card revision timing:** follows from 1. A10 is done now for the rest of
    the app; the world's cards are designed in this stage.

Also decided: PR #41's game choices stand (rounded score, so 74.5 passes;
handwriting hints cost no points), and the AI tutor's voice input is removed.

## 6. Questions for the design discussion (owner)

1. Theme scope: Express only, or the whole app? (Default: Express only with
   shared tokens.)
2. Visual direction for space: illustrated/storybook, flat geometric, or
   ink-wash (Chinese brush) planets? Does the copybook paper stay as the page
   ground in Express?
3. Map layout: vertical scrolling path (one planet at a time, regions as
   stops), or a planet carousel with a region list? Desktop layout?
4. Fictional names: who names planets and regions (owner or authored by the
   implementer for review)? Any naming theme (e.g. each region named after the
   lesson's topic)?
5. Ge-chan's role on screen: guide on the map, narrator in levels, boss
   introducer?
6. Boss presentation: a character/monster per region, or a "trial" framing?
7. Assessment answer reveal: per item or at the end?
8. Sound effects for correct/incorrect/boss clear: wanted? (Default: none, or
   off by default in Settings.)
9. Dark mode treatment for space (space is naturally dark; light theme needs a
   deliberate look).
10. Card surfaces: does the card revision in stage A (file 01, A10) happen
    app-wide in stage A, or inside this world redesign? Depends on question 1.
