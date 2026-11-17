# World art log

One line per asset. The advisor writes every drawing; the implementer pastes it in. All world art
needs an `.express-world` ancestor (it defines the `--world-*` palette) and is decorative
(`aria-hidden`). A host control marked `data-world-host` drives reactions through `--world-on` and
`--world-press`, set only when motion is allowed. Evidence images are in
`docs/kanban/ongoing/evidence/stage-c2-art/`.

| File | viewBox | States | What the advisor chose |
| --- | --- | --- | --- |
| `components/express/world/art/PlanetHsk1.tsx` | 160×160 | `published`; `data-state` is the seam for `locked` | Tidal garden world: teal sea, jade land, apricot ring, one moon. Idle: land drifts 48 s, clouds 26 s, halo breathes, moon floats. Reaction: planet lifts, ring rocks, moon hops, three glints twinkle (hidden at rest); press shrinks it. |
| `components/express/world/art/PlanetHsk2.tsx` | 160×160 | `locked`; `published` is a seam (vivid `--p-*` palette, lock layer removed, no dune drift or reaction art yet) | Crystal dune world: banded dunes, four crystal spires breaking the limb, no ring or moon (distinct from HSK 1). Locked: dormant grey-violet palette, veil, dotted ward circle turning in 120 s, padlock. Reaction: lock shakes once, ward brightens, no lift. Spires only just clear the limb at small sizes. |
| `components/express/world/art/GeChanCompanion.tsx` | −8 −6 80 88 (BrandMark coordinates kept) | moods `neutral`, `cheer`, `worried` via `data-mood` | The BrandMark character with the night-ground sticker rim; the practice cell is a hover pod with twin gold jets. Idle: 3.6 s float (the `fun-fact-bob` timing), blink, jet flicker. Cheer: hop, ears up, hands up, four sparkles (animation only). Worried: sink and shiver, ears droop, sweat drop. Loops stop under reduced motion and `data-celebrations="off"`. |
| `components/express/world/art/MonsterHsk1.tsx` (via `BossMonster.tsx`) | 160×160 | `idle`, `hit`, `defeated`, `triumphant` via `data-state` | Tide lurker: violet brine blob in a tide pool, kelp horns, amber slit eyes, fanged grin, two tentacle arms. Idle: breath and arm sway. Hit: one-shot flinch, white flash and two stars (animation only); replay by remounting with a `key` or by leaving `hit` and returning. Defeated: sinks into the pool and fades. Triumphant: puffed up, bouncing, bright aura. Any `hsk-1…` monster id draws it until the owner decides the monster count. Loops and one-shots stop under reduced motion and `data-celebrations="off"`. |
| `components/express/world/art/RegionNode.tsx` | 48×48 | `open`, `done`, `cleared`, `boss`, `assessment`, `assessment-done` (only the active state is drawn, so `data-state` cannot swap the picture; remount with a new `state`) | Open: dark pad, light ring, lit core. Done: jade disc with a check. Assessment: apricot diamond with paper lines. Assessment-done: the same diamond, one tone deeper, with a check in place of the lines (no seal, so it never reads as a cleared boss). Boss: violet horned head with amber eyes (one shared design). Cleared: the boss head gone grey under a cinnabar 完 seal drawn as strokes (hide `.region-node-horns` for a plain cleared node). No loop; the seal stamps once on mount; the host reaction is a small lift and a halo disc. No locked variant: the region path has no locked node. Shapes differ per state, so they stay distinct in greyscale. |
| `components/icons/WordListIcon.tsx` | 24 grid | `data-icon="word-list"`, `IconName` `wordlist` | Two-character word in joined copybook cells (accent fill) with two tone marks above; the marks nudge up on hover. |
| `components/icons/GrammarIcon.tsx` | 24 grid | `data-icon="grammar"`, `IconName` `grammar` | Pattern line with an open slot and a cell tile above it (accent fill); the tile drops toward the slot on hover. Abstract at 16px; revisit if the owner finds it unclear. |
| `components/express/world/art/PlanetDormant.tsx` | 160×160 | `locked` (and a `published` seam), used by `PlanetArt` for every planet without its own design | Stand-in for HSK 3–6 only: dormant planets with craters and moonlets (3), bands and a hairline ring (4), ice caps and arcs (5), rifts and shards (6); the same lock layer as HSK 2. Real per-planet designs are still owed. |

## Evidence provenance

The per-asset sheets were rendered from the development server (webpack) on port 3128 during each item.
`production-rest.png` is a production build (`next build --webpack`, `next start` on 3128) of every asset on a dark
and a light ground under reduced motion; `production-hover-planet.png` and `production-hover-node.png` show the
host reactions in production. They matched the development renders. The HSK 1 land drift loop was checked against
its seam in production (0 ms against 47900 ms of the 48 s loop differ only by the 100 ms step). Chromium only; the
e2e suite and WebKit were not run.

## Notes for the orchestrator

- Art needs an `.express-world` ancestor or an `ArtFrame` (which carries the palette; inside a `Button` the frame also overrides the forced svg size); a `data-world-host` control drives hover, focus and press reactions.
- `app/globals.css` gains one `@import` for `world-art.css`; `lib/ui/icon-name.ts`, `components/layout/Icon.tsx`
  and `tests/components/icons.test.tsx` gain the `wordlist` and `grammar` names. These may conflict with the screens worker.
- Any `hsk-1…` monster id draws the one monster until the owner decides the monster count.
- `cleared` keeps the boss horns; hide `.region-node-horns` for a plain cleared node.
- The planets ignore `data-celebrations="off"`; Ge-chan, monsters and the node seal respect it.
- `RegionNode` draws only the active state: remount (or change `state`) to swap; there is no locked variant (the region path has no locked node).
- `hit` on `BossMonster` is a one-shot: replay it with a new `key` or by leaving `hit` and returning.
