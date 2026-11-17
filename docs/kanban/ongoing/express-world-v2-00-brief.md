# Express world v2: brief

Date: 2026-11-17. Status: **design discussion. No app code until the owner
approves a comp** (§7). The first revamp's handoffs, decision log and evidence
are in `docs/kanban/completed/express-revamp-17-11-2026/`.

## 1. Why a v2

The first world (PRs #45 to #52) shipped and `/express` serves it
(`config.yaml`, `express.version: world`). The owner's review found that it is
a web page with game colouring, not a game:

- The world is a dark rounded panel inside the copybook page, so it reads as
  an embedded widget.
- The first phone screen shows no region and no Continue; the planet appears
  three times; locked planets take a third of the screen.
- The "map" is a grid of cards (3 orbits of 5) and the region path is a list of
  full-width cards.
- Tag soup (`HSK 1`, `Open`, `Locked`, `0 of 15 cleared`, `Ge-chan`,
  `Region 1 · L1`, `8 steps · 4 min`) and jargon ("Route nodes", "Star chart ·
  Planets", "Command Deck"). The owner: not pills, but disliked.
- Uppercase eyebrows ("NEW WORD", "THE HELLO GATE").
- Word list and Grammar open with two back buttons, a description, a notice and
  a filter card before any content.
- **Breaks `DESIGN.md` and the design-system artifact:** gradient backgrounds;
  a blue/purple palette the owner dislikes; too many card borders where the
  owner prefers the raised 3D edge; the region cards (orbit grid) "look
  horrible"; planets too minimal (the owner wants complex, unique planets).

The screens were built by a Gemini worker and passed orchestrator review on
green CI without a design check. §7 changes the process.

## 2. What still binds

From the completed decision log (`express-revamp-00-overview.md`):

- **Content and rules:** D1 to D10 (HSK 1 is the loaded book; HSK 2+ is a
  template; Express may diverge from the book, Lessons may not; the cast;
  the vocabulary scope rule; no topics; Word list and Grammar stay; Lessons
  grouped by HSK; learner records may be wiped).
- **Game rules:** G1 to G9 (planet, region, level hierarchy; no forced order;
  level size; an assessment after every third level; a boss per region at a
  pass mark of 75 with retry; everything scored; no speaking; handwriting
  scored 0 → 100%, 1 → 80%, 2 → 70%, 3 → 60%, 4+ → 0; score as a percentage).
- **Answers revealed only at the end** of assessments and bosses.
- **Visual rules:** V1 no pills, V2 one raised 3D pressable, V3 no row hover
  tint, V4 no disclosures, V7 all gamification art is advisor-written SVG.
- **Kept code:** the data layer, scoring, storage (Dexie v9 world stores), the
  world API, the authored content for all 15 regions, the player engine, sound
  effects and `config.yaml`. v2 redesigns the screens, not the data.

**Superseded:** V5 (the design revision as built), the Express world section of
`DESIGN.md`, `components/express/world/world.css` palette and layouts, and the
Express world section, 28 `world-*` tokens and WorldCard in the "EZ Chinese"
design-system artifact. Leave them in place until a comp is approved, then
rewrite them in the same change.

## 3. Owner answers (2026-11-17, round 2)

1. **A world, not a container.** Immersive and fun like a game, still in the
   browser.
2. **Game-like, not a single page.** Like Duolingo or Super Chinese, not a web
   page with game colours. No single overcluttered page.
3. **Planet switcher like a star-chart navigation screen** (owner reference: a
   space game's navigation map with planets in ornate orbit frames on fine orbit
   lines, labelled on hairline rules). Inspiration, not a copy.
4. **Novel and simple.** The owner liked both proposals: (a) lantern sites
   that light up per cleared region and (b) a constellation that draws a line
   per cleared region, combined with the reference in 3.
5. **First screen:** planet + one big Continue + the map; locked planets out of
   the way. Agreed.
6. **Eyebrows removed** in Express too.
7. **Ge-chan as a character**, not a box: speaks only at moments that matter,
   anchored near the action. In the story, a full character drawn in SVG by
   the advisor, with animations, saved as a sprite.
8. **Stars on practice levels** (1 to 3). Agreed.
9. **Boss shield and dramatic reveal.** Agreed.
10. **Assessments framed as something fun**, not "scored, not counted".
11. **Word list and Grammar:** owner asked for the advisor's recommendation
    (see §4).
12. **Level player:** bigger Hanzi, Ge-chan beside the question, Previous as an
    icon. Agreed.

Also: **A10 card surfaces (PR #49):** keep the 3D look, remove the coloured top
bar ("upper eyebrow"). **Art was deferred** in the previous answer; this round
asks for a Ge-chan character and complex planets, see §5 question 2.

## 4. Recommendation for answer 11

Word list and Grammar become **copybook paper pages entered from the world**:
the game screens are the world; these two are the book Ge-chan carries. Reasons:

- They are reading surfaces; the copybook is the app's reading system.
- Today only their first screen is dark; tapping into a chapter or a grammar
  point already lands on the classic paper pages, so the world styling stops
  one tap in.
- The world had to invent its own pinyin and tone colours just to restyle
  reading text.

These two pages would follow the app theme (light and dark), unlike the world
screens. First screen: one back control, title, sticky search with filters
behind one control, then content. **Needs an owner yes.**

## 5. Open questions (each blocks the comp)

1. **Colour.** The reference is deep blue with gold and a nebula, but the owner
   rejects blue/purple and gradients. Proposed direction: take the
   **composition** of the reference (dark ground, fine orbit lines, framed
   planets, hairline labels), not its colour. Palette from the product's own
   vocabulary: ink-black night (neutral or warm, not blue), brass/gold
   linework, cinnabar for the boss and seals, paper-white text. Flat ground with
   a starfield texture, no gradient washes on surfaces. Owner to pick from two
   or three flat swatch sets in the comp.
2. **Art now or later?** Proposal: a layout comp with the current art first;
   draw one sample planet in the new style to agree fidelity; the Ge-chan
   character and the rest after approval.
3. **Ge-chan.** She already has a drawn sprite with neutral, cheer and worried
   moods. What is missing: full body, more poses, talking? And **what is the
   "main story"**? None is authored yet (only region hooks).
4. **Landing.** Only HSK 1 is playable, so opening on the star chart fails "what
   do I do now" again. Proposal: `/express` lands on the current planet (its
   regions and Continue); the star chart is the travel screen, one tap away.
5. **Portrait.** The reference is a landscape screen with four objects; the
   app is portrait at 390px. Planet count is still 6 or 9 (D3). Fifteen regions
   at 44px targets fight "simple". Proposal: **one metaphor per level of
   zoom**: star chart for planets, one region picture (lantern sites *or*
   constellation, pick one) for the planet's 15 regions, a short trail for a
   region's levels. Every planet and node stays a real focusable control.
6. **Not a copy.** The reference's planets are 3D renders SVG cannot match, and
   its gilded compass frames are that game's signature. Proposal: ornament from
   this product's world, for example a Chinese armillary sphere (浑仪) or
   luopan ring for the planet frames, and the old Chinese star-chart style
   (stars as circles joined by lines, as in the Dunhuang chart) for the region
   constellation. Fidelity agreed on one sample planet. Reference screenshots
   stay out of the repository.
7. **App chrome.** Do the app header and the bottom navigation stay on the map
   and in the player, go dark, or hide in the player?

## 6. Pinned details (not blocking)

- **Boss shield:** cracks once per answered question with identical sound,
  timing and visuals for right and wrong answers, so nothing leaks.
- **Reveal:** answers play back one by one; correct ones land hits;
  handwriting credit lands partial hits; the boss falls at 75% or survives.
  Reduced motion shows the static result and answer key at once.
- **Stars:** need a stored field and thresholds (proposal: 1 done, 2 at most
  one miss, 3 perfect).
- **Assessments:** need a concrete fun framing from the orchestrator (proposal
  to come with the comp), keeping "scored, not counted".
- **No uppercase eyebrows, no tags** in the world; status by node shape plus
  one plain line.

## 7. Process

1. Settle §5 with the owner; record answers here.
2. **Comp first:** first screen (planet landing), star chart, a region, the
   boss, at 390px and 1280px, approved by the owner before code.
3. **Builders:** design and art by the Claude worker with the advisor (art by
   the advisor, one item per call) or the orchestrator; Gemini workers only for
   mechanical work (tests, wiring, cleanup).
4. **Merge gate:** the orchestrator checks the first phone screen and the comp
   against this brief, not only CI.
5. Update `DESIGN.md`, the impeccable sidecar and the "EZ Chinese"
   design-system artifact in the same change as the approved build.

## 8. Carried items

- **A10 (PR #49, `revamp/stage-a10-card-surfaces`):** remove the top accent bar,
  keep the 3D edge, then roll out to the remaining inventoried screens.
- **Express-world e2e evidence** now writes to `test-results/evidence/` so test
  runs no longer rewrite committed docs.
- HSK syllabus (D3), lifelines (G5): open.
- `tests/e2e/mobile-study-progress.spec.ts:76` (synthetic touch strokes) is
  flaky: it fails 2 of 5 runs on the commit before #52 and still needs a fix.
- The build reports a known Next.js security advisory; the owner has not
  answered whether to run the security upgrade.
- Art owed when the owner asks: bosses (one shared design today), HSK 3 to 6
  planets (dormant stand-ins today).
