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

Note for the orchestrator: Ge-chan's loops stop under `data-celebrations="off"`; the planets do not check it yet.
| `components/express/world/art/MonsterHsk1.tsx` (via `BossMonster.tsx`) | 160×160 | `idle`, `hit`, `defeated`, `triumphant` via `data-state` | Tide lurker: violet brine blob in a tide pool, kelp horns, amber slit eyes, fanged grin, two tentacle arms. Idle: breath and arm sway. Hit: one-shot flinch, white flash and two stars (animation only); replay by remounting with a `key` or by leaving `hit` and returning. Defeated: sinks into the pool and fades. Triumphant: puffed up, bouncing, bright aura. Any `hsk-1…` monster id draws it until the owner decides the monster count. Loops and one-shots stop under reduced motion and `data-celebrations="off"`. |
| `components/express/world/art/RegionNode.tsx` | 48×48 | `open`, `done`, `cleared`, `boss`, `assessment` (only the active state is drawn, so `data-state` cannot swap the picture; remount with a new `state`) | Open: dark pad, light ring, lit core. Done: jade disc with a check. Assessment: apricot diamond with paper lines. Boss: violet horned head with amber eyes (one shared design). Cleared: the boss head gone grey under a cinnabar 完 seal drawn as strokes (hide `.region-node-horns` for a plain cleared node). No loop; the seal stamps once on mount; the host reaction is a small lift and a halo disc. No locked or assessment-done variant in this API. Shapes differ per state, so they stay distinct in greyscale. |
