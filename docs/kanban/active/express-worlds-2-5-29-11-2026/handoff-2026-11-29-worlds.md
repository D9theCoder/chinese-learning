# Express: distinct chapters, then worlds 2 to 5 (owner direction, 2026-11-29)

## Decided

- Art model: `MiniMaxAI/MiniMax-H3-Image` on Colab (G4), made as a new notebook
  with the same flow as the owner's Qwen one. Its community licence excludes the
  EU, UK, South Korea and the US for the model and its outputs. The owner was told,
  said they are in Southeast Asia, and chose to use it. Raise it again before
  publishing or public hosting.
- World themes agreed: Bamboo Reach, Jade Harbour, Ink Spire, Silk Meadow.
- Every chapter, in worlds 1 to 5, gets its own distinct style within its world,
  including its own boss. One shared look per world is not wanted.
- Painted art everywhere: it replaces the 3D chapter maps and stage backdrops.
- Worlds 2 to 5: 15 chapters each, 6 stages, a shadow duel and a boss. Opening a
  stage shows its scene with "lessons coming later". Build everything except course
  content and dialogue.
- Order: world 1 first. Worlds 2 to 5 follow (owner changed this later on 2026-11-29).
- "i agree with everything, for now": the chapter table below is the agreed look.

## Within a world, and per chapter

Kept per world: colour family, path, level pads and progress marker (lanterns in
Lantern Haven). Changed per chapter: light and weather, ground, landmark, props and
boss. No writing is painted into the art (name tags blank, flags made-up pennants).

## World 1 · Lantern Haven

| # | Chapter | Look | Boss |
|---|---|---|---|
| 1 | The Hello Gate | Dusk, great red town gate, drum tower | Gate Lantern, as now |
| 2 | The Flag Bridge | Golden afternoon, arched bridge, coloured pennants | Banner Warden, pennant armour |
| 3 | Name Lantern Lane | Blue hour, narrow alley, hanging name tags | Name Collector, draped in tags |
| 4 | The Language Garden | Bright morning, flower beds, book pavilion | Word Gardener, flowerpot with shears |
| 5 | The Family Courtyard | Warm evening, courtyard, persimmon tree, round table | Courtyard Keeper, stone lion |
| 6 | The Lantern Market | Busy night, awnings, fruit stalls, wet stones | Haggling Stallkeeper, abacus body |
| 7 | Signpost Square | Sunny noon, compass paving, signposts, bank | Signpost Sentinel, walking signpost |
| 8 | The Calendar Lanterns | Festival night, seven giant lanterns, confetti | Sunday Lantern, party lantern |
| 9 | Clocktower Cove | Sunset water, clocktower, sundial | Hour Bell |
| 10 | Westwind Meadow | Breezy afternoon, hills, stream, picnic | Meadow Breeze, kite sprite |
| 11 | Lamplight Quarter | Early evening, dorms, steaming canteen, workshops | Lamplight Herald, crier lamp |
| 12 | Teahouse Terrace | Twilight terrace, club tables, easels, instruments | Hobby Recruiter, many-armed teapot |
| 13 | Moonbridge Lane | Moonlit canal, moon bridge, moving crates | Moonbridge Landlord, toad with keys |
| 14 | Frostlantern Bazaar | Snowy night, knitwear stalls, braziers | Frost Peddler, snowman with a pack |
| 15 | Harvest Gate | Autumn dawn, wheat-wrapped gate, granary | Golden Sheaf, wheat giant |

## Worlds 2 to 5 (later)

Looks and bosses by chapter, in order:

- **Bamboo Reach:** Bamboo Gate (misty sunrise; Bundle Guardian), Water Wheel Gorge
  (Wheel Golem), Stilt Village (Thatch Rooster), Tea Terraces (Teapot Elder), Panda
  Hollow (Napping Panda King), Rain Bridge (Umbrella Spirit), Firefly Marsh (Marsh
  Heron), Monkey Cliffs (Peach Thief), Flute Grove (Hollow Flute), Waterfall Shrine
  (Shrine Turtle), Mushroom Glen (Mushroom Matron), Weavers' Yard (Basket Golem),
  Kite Ridge (Centipede Kite), Amber Grove (Straw Scarecrow), Cloud Summit
  (Wind-Chime Spirit).
- **Jade Harbour:** Arrival Quay (Anchor Brute), Fish Market (Gull Baron),
  Lighthouse Point (Beacon Keeper), Shipwright's Yard (Wooden Figurehead), Pearl
  Cove (Pearl Clam), Canal Quarter (Ferry-Pole Spirit), Salt Pans (Salt Golem),
  Spice Pier (Spice Merchant), Mangrove Walk (Mangrove Crab), Storm Breakwater
  (Storm Drum), Fog Anchorage (Fog Siren), Dragon Boat Course (Dragon-Boat Head),
  Tide Pools (Octopus Scholar), Moonlit Harbour (Moon Jelly), Tide Bell Arch (Tide
  Bell). Marker: furled sails that open.
- **Ink Spire:** Inkstone Landing (Inkstone Sage), Brush Grove (Brush Sprite),
  Rice-Paper Terraces (Paper Crane), Ink Waterfall (Ink Carp), Cliff Library
  (Scroll Serpent), Seal Carver's Steps (Seal Giant), Plum Ridge (Plum Spirit),
  Pine Pass (Pine Hermit), Orchid Valley (Orchid Mantis), Chrysanthemum Hermitage
  (Chrysanthemum Recluse), Chess Cliff (Go-Stone Twins), Zither Lake (Zither
  Ghost), Poem Cave (Echo Stone), Night Ink (Ink Shadow), The Brush Peak (Runaway
  Brush). Marker: stone tablets that gain a red seal.
- **Silk Meadow:** Blossom Gate (Petal Warden), Mulberry Orchard (Greedy Silkworm),
  Cocoon Barns (Giant Cocoon), Reeling Brook (Spindle Spider), Dye Yards (Dye
  Frog), Drying Fields (Silk Wraith), Loom Pavilion (Shuttle Imp), Embroidery
  Garden (Needle Hedgehog), Peony Terraces (Peony Peacock), Lavender Hills (Bee
  Queen), Petal Storm (Whirlwind Fox), Tailors' Street (Mannequin Tailor), Caravan
  Camp (Camel Trader), Magpie Bridge (Magpie King), Weaver's Sky (Great Silk
  Moth). Marker: blossom lanterns that open.

## Status

2026-11-29, late evening: done on `feat/express-chapter-worlds`, not pushed. All five
worlds are painted, packed, committed one chapter per commit, and checked in a
production build: all 75 trails, boss screens and shadow duels rendered without
errors; maps on phone and desktop; world 1 also reduced motion, dark theme and a
cleared chapter. The owner has not reviewed it. See "What is left".

## Work plan (updated 2026-11-29, owner away 3+ hours)

Owner, in order: "complete all tasks until all chapter 1 is completed, i wont be
able to answer", then "since i would be afk for a long time (possibly 3 or more
hours), you can also do chapter 2-5". Read as: all of world 1, then worlds 2 to 5
(chapter = world, as in "world 2-5 can wait"). World 1 first and end to end; then
one world at a time, each complete before the next.

Branch `feat/express-chapter-worlds` (from `feat/express-painted-world`, PR #125;
rebase onto `master` after its squash merge: `git rebase --onto origin/master 9e7a245`).
Do not push the new branch: Vercel would deploy MiniMax outputs.
Lifted 2026-11-30: the owner asked to merge. The repository is private and the
deployed site asks for a Vercel login.

Steps (tick when done):
- [x] PR #125 merged to master, new branch rebased (squash commit 3f214de)
- [x] MiniMax notebook and `scripts/art/h3_colab/` (2bdce21)
- [x] Prompts for all 75 chapters and the shared sets: `chapters.py`, `jobs.py`
      (828da81); `generate.py` runs detached, `matte.py` cuts on the VM
- [x] Painted renderer: map, per-chapter trail, backdrop, boss, stills (55ff96f);
      `pack_chapters.py` turns the VM output into `public/world/painted/`
- [x] Preview worlds 2 to 5 (status "preview", `chapters.json`, preview screens) (9320675)
- [x] Art on Colab: all worlds in one A100 session (G4 stayed "Service Unavailable"),
      481 pictures, no failed jobs, stopped at 22:06; about 18 compute units
- [x] Pack art, commit, verify each world
- [x] Rules files (AGENTS.md, CLAUDE.md, DESIGN.md) updated to painted art

## The art

- Pipeline and how to repaint: `scripts/art/h3_colab/README.md`.
- Source pictures, cut-outs and notes (outside git):
  `/home/kevin/coding/express-art-inbox/express-chapters/{raw,cut,notes}/`.
- Provenance: `provenance/<world>.json` holds the prompt and seed each picture was
  really made from. `chapters.py` and `jobs.py` have since changed for some pictures
  that were kept, so running them again would not repaint those exactly.
- World 1 chapter 1 and its shared sprites are still the earlier painted set; only
  its backdrop and water are new.
- Hand repairs after matting: `rekey.py` on `hsk-3__r05__landmark`,
  `hsk-4__r08__props:3` and `hsk-4__r14__props:3`.

## What is left

- Owner review of the look. Worth a glance: Ink Spire's unlit trail markers (the
  agreed blank stone tablets) read like gravestones in rows; Bamboo Reach's path
  planks read as flat stripes; some chapter floors (Lamplight Quarter, Moonlit
  Harbour, Night Ink) are much darker than their neighbours.
- A few reflections and glows were trimmed by matting (Moonbridge Lane's bridge,
  Zither Lake's pavilion); the markers lost their painted glow, which the stage
  draws itself.
- No real device was tried and frame rates were not measured; the co-worker has not
  reviewed the renders.
- Check the MiniMax licence territories before the site or repository is made
  public (the Vercel login removed, or access given to others).
- Cast repaint: the owner picked anime cel over painted and soft-render looks
  (2026-11-30). A-zhu and Xiao Deng's stills are in. Ge-chan is not: she waits on
  blink, happy, surprised and worried edits (brief in
  `express-art-inbox/cast-cel/edits-brief.md`), then
  `scripts/art/pack_cel_cast.py ge-chan`, checked on the trail and on the live
  figure of the level-clear and practice screens.
  2026-11-30: the four edits exist, made with Qwen-Image 2.1 on Colab (Qwen
  Research License; the owner allowed it while the app is unpublished). They are
  in `express-art-inbox/cast-cel/` with `notes-expressions.json`, previews are in
  its `preview/` folder, and they await the owner's approval before installing.
  Nothing in `public/world/` has changed.
- Lessons and dialogue for worlds 2 to 5.
