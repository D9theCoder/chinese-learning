# Silk Meadow (HSK 5 planet, v2 art)

Follows Lantern Haven's pattern (`../hsk-1/README.md`): written by the advisor,
one item per call, pasted verbatim; the art log
(`docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-art-log.md`) lists the commit.

## Files

- `parts.ts`: the markup as constants, joined by `silkMeadowInner(prefix)`.
  Every id is written `P-…` and replaced by the prefix.
- `PlanetSilkMeadow.tsx`: renders it (decorative, `aria-hidden`); prefix from `useId`.
- `silk-meadow.css`: motion only, imported from `app/globals.css`.

## What differs from the others

Same viewBox (`0 0 320 320`), sphere (centre 160,160, radius 112), light from
the upper left and layer order. A plum-violet sea (the owner named blue or red
for planets 2 and 3; violet extends that and is listed as a decision in the
final report); one broad blush meadow continent with stipple, soft folds and
three lilac silk ribbons, a north isle and islets; long gauze drapes instead of
clouds; ten loom lamps between the ribbons; a silver-lilac ring tilted -8deg.
The green greys of the shared layers (air, gloss, rim light, graticule) were
remapped to lilac and plum so no green shows.

| Constant | Parts |
| --- | --- |
| `RING_BACK` / `RING_FRONT` | `ring` (`data-side`), `ring-band`, `ring-ticks`, `ring-lines` |
| `ATMOSPHERE` | `atmosphere` |
| `SPHERE`, `HATCH` | `sphere`, `gloss`, `hatch`, `graticule`, `night-hatch` |
| `LAND` | `land`, `shallows`, `terrain`, `folds`, `stipple`, `ribbons`, `sheen` ×3 (`--i`), `coast` |
| `VEIL` | `veil`, `veil-drift`, `drape-shadow`, `drapes` (240-unit tile drawn twice) |
| `SHADE` | `shade`, `limb`, `terminator`, `rim-light` |
| `LAMPS` | `lamps`, `lamp` ×10 (`--i`) |

## Motion

Under `prefers-reduced-motion: no-preference` and Celebrations on: gauze drift
(140s), ring ticks turning (27s), a staggered lamp glow and a sheen travelling
along each ribbon (`stroke-dashoffset` over `pathLength="100"`, 9s, offset per
ribbon). 18 animations per instance; none otherwise, and none when
`data-still` is set.
