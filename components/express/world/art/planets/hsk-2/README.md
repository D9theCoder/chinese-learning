# Bamboo Reach (HSK 2 planet, v2 art)

Follows Lantern Haven's pattern (`../hsk-1/README.md`): written by the advisor,
one item per call, pasted verbatim; the art log
(`docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-art-log.md`) lists the commit.

## Files

- `parts.ts`: the markup as constants, joined by `bambooReachInner(prefix)`.
  Every id is written `P-…` and replaced by the prefix.
- `PlanetBambooReach.tsx`: renders it (decorative, `aria-hidden`); prefix from `useId`.
- `bamboo-reach.css`: motion only, imported from `app/globals.css`.

## What differs from Lantern Haven

Same viewBox (`0 0 320 320`), sphere (centre 160,160, radius 112), light from
the upper left and layer order. A cinnabar-red sea (pale rose at the lit limb to deep red) instead of a leaf-green one, with the bamboo-green land kept so the planet still reads as bamboo;
one long grove continent, a west isle and islets (vertical bamboo-stroke
pattern, ridges, a forking river); drifting mist bands instead of clouds; nine
grove lamps (gold and one cinnabar) on the night coast; a rose-silver ring
tilted +14deg instead of the brass ring at -18deg.

| Constant | Parts |
| --- | --- |
| `RING_BACK` / `RING_FRONT` | `ring` (`data-side`), `ring-band`, `ring-ticks`, `ring-lines` |
| `ATMOSPHERE` | `atmosphere` |
| `SPHERE`, `HATCH` | `sphere`, `gloss`, `hatch`, `graticule`, `night-hatch` |
| `LAND` | `land`, `shallows`, `terrain`, `ridges`, `groves`, `river`, `coast` |
| `MIST` | `mist`, `mist-drift`, `mist-shadow`, `bands` (240-unit tile drawn twice) |
| `SHADE` | `shade`, `limb`, `terminator`, `rim-light` |
| `LAMPS` | `lamps`, `lamp` ×9 (`--i`) |

Recoloured on the owner's request (planets 2 and 3 were both green): the sea,
atmosphere, mist shading and ring were remapped from greens to reds; the
land and lamps were left as drawn (art log).

## Motion

Under `prefers-reduced-motion: no-preference` and Celebrations on: mist drift
(120s), ring ticks turning (24s) and a staggered lamp glow. 14 animations per
instance; none otherwise, and none when `data-still` is set. The markup is the
resting picture.
