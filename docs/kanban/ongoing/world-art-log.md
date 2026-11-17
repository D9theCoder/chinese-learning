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
