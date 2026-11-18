# Express world v2, file 02: the world build spec

Date: 2026-11-17. Read `express-world-v2-00-brief.md` (decisions, §3b) first.
Everything below is specified in one go at the owner's request; the build
order is §12. The comp is approved (§11), so screen code can start.

## 1. Principles

- **A game, not a page.** Each screen is one place with one job, entered and
  left like a game screen. No long single page stacking every section.
- **Our palette** (brief §3b.1): `night-deep` / `night` grounds, `on-night`
  text, `gold` linework and scores, `cinnabar` for the boss and seals, grid
  green (`rule`, `accent`) for life and progress. No blue/purple additions, no
  gradient washes on UI surfaces, no outlined card grids: anything pressable is
  the raised 3D control (V2) and anything else is ground, not a card.
- **No tags, no eyebrows, no jargon.** Status is shown by an object's shape or
  light plus one plain line ("3 of 5 levels · Boss not beaten").
- **Two names only:** the planet and the region (from data). No "Region 1",
  "Route nodes", "Star chart · Planets", "Command Deck".
- **Same in both app themes** for world screens; Word list and Grammar follow
  the app theme (§7).
- **Accessibility holds:** every planet, region, level and boss is a real
  focusable control with a name and state; 44px targets; visible focus;
  reduced motion shows resting art; nothing relies on colour alone.

## 2. Chrome (brief §3b.7)

On every Express world screen only the main navigation remains: the bottom
bar on phones and the left rail on desktop. The app header (logo, search,
theme switch, settings), the tutor launcher, Ge-chan's floating fun-fact note
and any other floating control are hidden. Each world screen provides its own
back control where it needs one (top-left, icon plus accessible name).

## 3. Planet landing (`/express`)

The first screen answers "what do I do now".

- **Ground:** the planet's horizon fills the screen edge to edge (no panel,
  no margin frame), with a fine starfield and the planet's own art (§9).
- **Region picture (one metaphor):** the planet's 15 regions are **lantern
  stars of a constellation** drawn in the old Chinese star-chart manner
  (stars as small circles joined by fine lines, as on the Dunhuang star
  chart). A region's star is dim until its boss is beaten; beating it lights
  the lantern and draws the line to the next star. Region stars sit on a
  winding route so the learner scrolls a short way through the constellation
  on a phone; the current region is centred on arrival.
- **Continue:** one large raised button within thumb reach: "Continue: The
  Hello Gate, level 3" (or "Start: The Hello Gate").
- **Ge-chan** (file 01 sprite) stands near the Continue button and speaks one
  line in a bubble on arrival, then rests.
- **Corner controls only:** the planet chip (planet art at small size and its
  name) opens the star chart (§4); Word list and Grammar are two book icons
  (they open §7). No other cards on this screen.
- **Selecting a region** opens the region (§5).

## 4. Star chart (travel screen)

Inspired by a space game's navigation map (composition only, not its look):

- Full screen, `night-deep` ground, starfield, concentric **orbit lines** in
  fine gold, and each planet set in a frame drawn from **a Chinese armillary
  sphere (浑仪) or a luopan ring** (not a copied compass frame), with its name
  on a hairline rule beneath.
- Portrait first: planets placed along a gentle vertical orbit so all fit on
  a 390px screen without panning; landscape and desktop spread them across
  orbits.
- The published planet is lit and animated; locked planets are dormant
  silhouettes with their names and "Coming later" in words; selecting one
  explains, it does not navigate.
- Selecting a published planet travels there (a short zoom transition;
  reduced motion cuts directly) and lands on §3.

## 5. Region

- Opens over the landing as its own screen: region name, Ge-chan's one-line
  hook, and the region's nodes as a **short trail** (L1 L2 L3 A1 L4 L5 … boss)
  climbing toward the boss at the top.
- **Nodes** use `RegionNode` shapes per state (open, done with stars,
  assessment, boss); stars (§6.1) show under done levels; the boss node shows
  its readiness (§6.3).
- No list of cards, no "8 steps · 4 min" tags; one plain line per node only
  where needed.

## 6. Play

### 6.1 Level player and stars

- Bigger Hanzi, Ge-chan beside the question (not floating), Previous as an
  icon button, one primary action at the bottom, `ResultBand` feedback.
- **Stars per practice level:** 1 star for finishing, 2 for at most one miss,
  3 for a perfect run. Stored per level (new field on the world node record;
  Dexie migration, backups include it). Replaying keeps the best. The
  result shows the stars earned and Ge-chan's mood (cheer at 3, neutral at
  2, worried at 1).

### 6.2 Boss: shield and reveal

- **Intro:** the boss, its name from data, 12 questions, pass mark 75, Ge-chan
  beside it with one line.
- **During:** the boss carries a shield of N segments (one per question). Each
  **answered** question cracks one segment with **identical sound, timing and
  visuals whether the answer was right or wrong**, so nothing leaks (answers
  stay hidden until the end).
- **Reveal (the climax):** after the last answer the shield breaks and the
  answers play back one by one; each correct answer lands a hit, handwriting
  credit lands a partial hit, misses whiff. The boss's health bar falls with
  the running score; at 75% or more the boss is defeated (seal, confetti,
  Ge-chan cheer, the region's lantern star lights on the landing); below, the
  boss survives (Ge-chan worried, Retry and Back to region). The full answer
  key follows. A Skip control jumps to the end; reduced motion shows the static
  result and answer key at once.

### 6.3 Assessments: "Shadow duel"

- Framed as a duel with the boss's **shadow**: a hologram of the region's
  boss in the same art, desaturated. Same deferred-answer rules and reveal as
  the boss, shorter (one assessment per three levels, G4), **scored, not
  counted**.
- Its best score charges the **boss readiness** shown on the boss node
  ("Ready" at 75% or more in the latest shadow duel), a hint, never a gate
  (G2: no forced order).

### 6.4 Sound and motion

Existing synthesised sound effects and the Settings toggle stay; add shield
crack, hit, whiff, defeat and survive cues. All motion is off under reduced
motion and when Celebrations are off.

## 7. Word list and Grammar (brief §4)

Copybook paper pages entered from the landing's book icons, following the app
theme. First screen: one back control, the title, a sticky search with
filters behind one control, then content. Deeper pages (a chapter's words, a
grammar point) already use the paper style and stay.

## 8. Story

- **Writer:** DeepSeek v4.1 flash 1017 at low reasoning in opencode (owner
  decision). The orchestrator briefs it and reviews its output against these
  rules; the owner is the final reviewer (D4).
- **Shape:** an arrival scene per planet; a short beat per region (intro hook
  on entry, a line after the boss falls, a line after it survives); boss
  names and one-line taunts. English narrative; Ge-chan's Chinese lines use
  only words the region has taught (D6) and never cross HSK levels.
- **Where:** authored content under `content/express/` validated by
  `scripts/validate-express-content.mjs`. `books/` is never edited. Each
  region file has an optional `story` object (`schemas/express-region.schema.json`):
  `boss.name` (English, no Han, 2 to 40 characters), `boss.taunt` (one line,
  140 characters at most), `afterWin` and `afterLoss` (Ge-chan's lines, 200 at
  most), and on a planet's **first region only** an `arrival` scene of 3 to 6
  `{speaker, text}` lines (speakers from the region's `castIds`). The intro
  hook stays `hook`. Han text anywhere in `story` is scope-checked like every
  other string (words taught up to this region only). `rules.storyRequired`
  (in `lib/express/world/rules.json`) is `false` while regions are being
  written; set it to `true` once all 15 have a story.
- **No voice** for now.

## 9. Art (advisor-written SVG, one item per call)

**Technique (owner agreed, including both alternatives):**

1. **Layered vector painting:** each planet is 30 to 80 shapes (base sphere,
   bands, continents, cloud layers, atmosphere rim, day/night terminator)
   clipped to the sphere with `clipPath`, shaded with radial gradients and
   highlights. Gradients are allowed inside illustrations only.
2. **Procedural texture:** `feTurbulence` with displacement and lighting
   filters for clouds, crusts, ice and dust, seeded per planet so each surface
   is unique.
3. **Engraved linework:** hatching and stippling patterns and thin brass
   rings, matching the armillary-sphere frames.
4. **Motion:** slow cloud drift, ring turn and a glint pass via CSS on layers;
   resting picture under reduced motion.
5. **Alternative A, pre-rendering (adopted):** the SVG stays the source; a
   build script exports each planet to a small WebP for the star chart and
   thumbnails; only the focused planet renders live and animated.
6. **Alternative B, WebGL (on standby):** a small dependency-free fragment
   shader for the focused planet (a lit, rotating sphere) with the WebP as its
   static fallback, used only if a sample planet still feels flat in SVG.

**Items, in order:** the Ge-chan sprite (file 01); one sample planet (HSK 1)
to agree fidelity; the armillary frame; the region lantern star (dim, lit);
the boss shield and hit effects; the boss shadow treatment; the remaining
planets; bosses (count still open: one shared design today).

## 10. A10 card surfaces (carried)

PR #49 (merged): the coloured top accent bar is removed and the raised 3D
edge and corner grid kept on the reference screens. Rollout to the rest of the
inventory follows one rule: a surface gets the raised edge only when the whole
surface is one press target (`.search-result` in full, `.lesson-map-link` edge
only; not `HubRow`, static panels or the legacy Express hub).

## 11. Comp and approval

**Approved by the owner on 2026-11-17** ("no complaints for now"):
[Express World v2 Mock-up](https://claude.ai/artifact/6Gm92dSfm7N7inZMMaNTfE)
(a private design canvas; share it from its Share menu before others can open
it). Ten screens using the real region 2 content (The Flag Bridge, its level
names, Ge-chan's authored hook, pool item 你是＿国人？):

- Phone, 390px: landing, star chart, region, boss intro, boss mid-fight, boss
  reveal (clickable in Play).
- Desktop, 1280px: landing, star chart, region, boss mid-fight. The desktop
  boss intro and reveal follow the phone layouts.

What the comp fixes for the build:

- **Chrome:** only the main navigation, dark (`#101521` bar or rail, Learn
  active on the grid-green backing); each screen has its own back control.
- **Landing:** constellation of lantern stars on a dotted route (lit star with
  a gold line to the next; current star ringed with its name and "2 of 5
  levels done"; unvisited stars small and dim, each a named control), the
  planet's horizon filling the lower screen, the planet chip with "1 of 15
  lanterns lit", Word list and Grammar as icon buttons, Ge-chan with one line,
  and Continue (paper-white, raised) naming the region and level.
- **Star chart:** concentric gold orbits, the current planet in its frame with
  its name on a gold hairline and "You are here"; locked planets as dark
  discs with "Coming later".
- **Region:** a trail of raised square nodes climbing to the boss: finished
  levels on paper with gold stars, the next level in gold with Ge-chan beside
  it, the shadow duel as a grey copy of the boss, the boss as a cinnabar tile
  with its readiness line.
- **Boss:** a 12-segment gold shield around the boss (answered segments dim
  with a crack, identical for right and wrong), the question on quiz paper
  with Ge-chan beside it, ChoiceTiles, Previous as an icon, Next. Reveal:
  defeated boss, a seal with "Boss defeated", the score against 75%, the boss
  health bar, the played-back answers (Hit, Miss, partial hit for
  handwriting), Ge-chan cheering ("The Flag Bridge lantern is lit!"), Back to
  Lantern Haven and See the answer key.

Stand-ins in the comp (not decisions): the boss is the v1 monster recoloured
to cinnabar until the advisor draws the real one; plain gold rings stand in
for the armillary frame; the boss name and taunt are placeholders for the
story writer; Ge-chan and the planet are still images (the real ones animate);
a system Kai face stands in for the app's Hanzi font.

Done with the close-out: `DESIGN.md` (the Express world v2 section), the impeccable
sidecar and the "EZ Chinese" design-system artifact were rewritten to match what
shipped (§12).

## 12. Build order

Done: ~~1. Ge-chan sprite (file 01; #56, owner-approved)~~.
~~2a. Sample planet, Lantern Haven (#58; owner: "good enough for now", which
also confirms gradients inside illustrations)~~. ~~3. Comp and approval
(§11)~~. ~~A10 card surfaces on the reference screens (#49)~~.

Done since: ~~2b. Armillary frame (#61)~~. ~~Chrome (§2): `AppShell` marks
`<main data-world-screen>` from the path (`isWorldScreenPath`), the header and
the tutor are not rendered, `world-chrome.css` restyles the two navigations dark
and pins the light palette (base.css leaves the dark token block off while a
world screen is mounted); `WorldBackButton` and the raised world controls are in
`components/express/world/ui/controls.tsx`~~. New fixed tokens (tokens.css):
`night-hairline`, `night-control-edge`, `night-bar`, `night-accent`, `star-dim`,
`boss-ground`, `quiz-cinnabar-deep`, `cinnabar-bright`.

Done since: ~~Lantern star (#63)~~. ~~Landing (§3): `components/express/world/landing/` (`Landing`, `Constellation`), pure model in `lib/express/world/landing.ts`~~.

Done since: ~~Star chart (§4): `components/express/world/chart/StarChart.tsx`, layouts and slot assignment in `lib/express/world/chart.ts`; the zoom into the current planet is a CSS scale (a direct cut under reduced motion or Celebrations off)~~.

Done since: ~~HSK 1 boss art (#66, #67): the hollow paper-lantern spirit, idle, defeated and triumphant~~ (the owner has not seen the concept; boss names and taunts come with the story).

Done since: ~~Region (§5): `components/express/world/region/` (`RegionScreen`, `Trail`), pure model in `lib/express/world/trail.ts`. The trail is a scrolling stage of 60px raised tiles climbing to the boss: a phone zigzag and, from 1024px, the comp's diagonal, both from the same model. The gold tile is the next stop (the saved session's, else the first level not done, else the boss), with Ge-chan beside it; the route is solid gold up to it and dashed beyond. Departures from the comp: the next stop's label is its title only (the gold tile, its ring, Ge-chan and `aria-current` already mark it); a done level shows the line "Done" until stars land (§6.1). Boss readiness is the best score of any shadow duel in the region at 75% or more (the owner's task wording, "best", over the "latest" in §6.3); it is a hint, the boss link is never disabled~~.

Done since: ~~Level player and stars (§6.1): `LevelPlayer` and `WorldStepContent` restyled on the night ground (`world-player.css` re-declares the shared tokens from the copybook dark values, no gradient, no `--world-*`); Ge-chan (`GeChanSprite`) beside the question, bigger Hanzi (the `--type-chinese-large` and `--type-review` sizes are raised on this screen), Previous is an icon button, the primary action is a raised paper control, and the eyebrows, "App-written" tags and bordered note cards are gone. Stars: `lib/express/world/stars.ts` (1 finish, 2 at most one miss, 3 perfect, best kept), `stars` on the world node record, Dexie v10 gives a level finished earlier one star, backups carry the field; the result shows the stars with Ge-chan cheering at 3, neutral at 2 and worried at 1, and the region trail shows them under done levels. The assessment and boss players share `world-player.css` and get the new ground now; their own redesign is items 8 and 9~~.

Done since: ~~Boss shield art (#71)~~. ~~Boss fight and shadow duel screens (§6.2, §6.3): `PaperPlayer` is the intro (boss, taunt, rules, best score, Ge-chan), the fight and the result; `components/express/world/boss/` holds `BossStage` (shield ring, boss or shadow, hit effect), `RevealView` and `useReveal`; the pure model is `lib/express/world/reveal.ts`. The shield cracks on leaving a question forward (Next, Submit, never on answering), identically for right and wrong, one segment per paper item; questions sit on a paper card (`.world-paper` re-declares the light tokens); answers show only at the end. On submit the attempt is saved first, then the shield breaks and the answers play back: a hit for full marks, a partial hit for handwriting credit, a whiff for a miss, with the health bar falling to empty exactly at the pass mark; the boss falls (defeated pose, Seal, confetti) or survives (triumphant pose). Skip jumps to the ending; under reduced motion or Celebrations off the ending and the answer key show at once, with no effect. New sound cues behind the existing toggle: `shieldCrack`, `hitPartial`, `whiff`, `bossSurvives` (the old `bossHit` and `bossDefeated` are the hit and the defeat). A duel is framed as practice against the boss's shadow ("Start the duel", "Shadow duel complete"). Boss name and taunt show from `story` once the writer's batches merge ("Boss" until then). The region lantern lighting is the landing's existing rule (a boss at 75% or more)~~ (#72).

Done since: ~~Boss shadow art (`art/boss-shadow/`): the boss's silhouette as a dark lantern with a cinnabar edge, red smoulder and lit eyes; replaces the desaturated stand-in in the duel stage and the trail tile~~.

Departures from the comp on the boss fight (#72, kept; for the final report): the result's second button is "Back to region" and the answer key follows it directly (the comp has "See the answer key"); the playback list shows the latest three answers and is hidden once the ending shows (the answer key replaces it); the health bar sits above the result heading and drains in cinnabar; Ge-chan's line comes from the region's `story` (a generic line until the story merges); no boss name or taunt until the story merges. Verification note: light and dark differ by 188 pixels (max delta 30) outside the question card on the fight screen, none on the card.

Done since: ~~Word list and Grammar (§7): copybook paper pages that follow the app theme. One back link to the planet, the title, a sticky find bar (`components/express/PaperFind.tsx`: one search field with every filter behind one button; the Word list's popover also holds the Hide meanings switch and a Go to region select), then content on the paper ground: region and category headings, hairline-divided rows (the whole word opens the sheet, sound and flag as icons), grammar points as plain sections with the inline try-it. The notice about device voices moved below the list. No tags, panels, region chips or pills. The grammar response now carries `planetTitle` for the back link. Departures from the old page: the jump chips (R1 to R15) became the Go to select; the region and chapter links are plain links~~.

Done since: ~~Story wiring (§8): the region trail names the boss from `story.boss.name` ("Boss" until written), Ge-chan's line on the region screen is `afterWin` once the boss is beaten and `afterLoss` after a lost fight (else the hook), the fight intro shows the boss name and taunt and the result Ge-chan line (#72), and Lantern Haven's `arrival` scene plays once in place of the landing on a first visit (`landing/ArrivalScene.tsx`; seen flag in `localStorage` as `express-arrival-seen:<planet>`; Next, Begin, Skip the scene). The planet map summary now carries `arrival` (speakers named from the cast). Regions 1 to 5 have their story (#75); 6 to 15 are in progress, and `rules.storyRequired` flips to true when all 15 are written~~.

Done since: ~~Remove v1 (§12 step 10): the orbit-card map and Command Deck (`WorldMap.tsx`), `world.css` with its `--world-*` palette, the v1 planet, boss, Ge-chan, node and frame art (`art/PlanetArt`, `PlanetHsk1`, `PlanetHsk2`, `PlanetDormant`, `BossMonster`, `MonsterHsk1`, `GeChanCompanion`, `RegionNode`, `ArtFrame`, `world-art.css`) and the tests that asserted that markup. Nothing outside those files used them.~~

Done since: ~~A10 rollout (§10): `.search-result` (grammar and sentence results) takes the full raised card (1px border, 3px edge collapsing while the main link is pressed, ruled corner, Lessons-area tint); `.lesson-map-link` (the section map cells) takes the 3px edge only, green on studied cells. `HubRow`, static panels and the legacy Express hub are unchanged.~~

Done since: ~~Story, all 15 regions: batch 3 (regions 11 to 15, #80) merged and `rules.storyRequired` is now true; the afterWin and afterLoss lines are Ge-chan's voice (r12 and r14 reworded, #84)~~.

Done since: ~~Planets HSK 2 to 6 (§9), one advisor call each, Lantern Haven's pattern: Bamboo Reach (#82, recoloured red in #87), Jade Harbour (#83, recoloured blue in #87), Ink Spire (#85), Silk Meadow (#88), Moon Archive (#89, which also warms Ink Spire's atmosphere). Each planet has its own hue; violet (HSK 5) and charcoal (HSK 6) go beyond the owner's "blue or red" note and are listed for approval. `PlanetView` maps planet ids to components~~.

Done since: ~~Planet WebP export (§9 alternative A, #90): `npm run planets:export` renders each resting picture to a 360px alpha WebP in `public/planets/` with a source-hash manifest (a unit test fails when a drawing changes without a re-export); `PlanetView still` shows the WebP and the star chart makes only the focused planet live. Locked planets stay dark discs (the approved comp), so HSK 2 to 6 art shows once a planet opens~~.

Done since: ~~A search-tab fix found while closing out (#86): the shared segmented-trigger rule beat the scroll variant on specificity, so the tab labels wrapped one letter per line on a phone~~.

Done since: ~~Close-out (§11 "still owed"): `DESIGN.md` Express world v2 section, the sidecar, the "EZ Chinese" design-system artifact, the brief, this spec and the art log updated; the v2 handoffs moved to `docs/kanban/completed/express-world-v2-18-11-2026/`~~.

Left (owner): approve the HSK 1 boss concept, the boss names and taunts and the planet hues; one boss design per HSK planet beyond HSK 1 (the regions of a planet share a boss); the lifelines idea is not built; WebKit and physical-device acceptance were not run.

Design and art: the Claude worker with the advisor, or the orchestrator.
Gemini workers: mechanical work only (tests, wiring, migration, cleanup).
Merge gate: the orchestrator checks the first phone screen against the comp.
