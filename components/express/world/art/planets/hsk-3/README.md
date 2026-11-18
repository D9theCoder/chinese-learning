# Jade Harbour (HSK 3 planet, v2 art)

Follows Lantern Haven's pattern (`../hsk-1/README.md`): written by the advisor,
one item per call, pasted verbatim; the art log
(`docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-art-log.md`) lists the commit.

## Files

- `parts.ts`: the markup as constants, joined by `jadeHarbourInner(prefix)`.
  Every id is written `P-…` and replaced by the prefix.
- `PlanetJadeHarbour.tsx`: renders it (decorative, `aria-hidden`); prefix from `useId`.
- `jade-harbour.css`: motion only, imported from `app/globals.css`.

## What differs from the others

Same viewBox (`0 0 320 320`), sphere (centre 160,160, radius 112), light from
the upper left and layer order. A deep blue sea; a pale stone continent curled
round a harbour bay (mouth to the west) with terrace rings and cinnabar and
gold roof marks, an isle and two breakwater islets; wave ticks on the sea;
thin high cirrus instead of clouds; a lighthouse with a sweeping beam and ten
harbour lamps; a cinnabar-bronze ring tilted -30deg.

| Constant | Parts |
| --- | --- |
| `RING_BACK` / `RING_FRONT` | `ring` (`data-side`), `ring-band`, `ring-ticks`, `ring-lines` |
| `ATMOSPHERE` | `atmosphere` |
| `SPHERE`, `HATCH` | `sphere`, `gloss`, `hatch`, `graticule`, `night-hatch` |
| `LAND` | `land`, `bay`, `waves`, `shallows`, `terrain`, `terraces`, `roofs`, `coast` |
| `CIRRUS` | `cirrus`, `cirrus-drift`, `streak-shadow`, `streaks` (240-unit tile drawn twice) |
| `SHADE` | `shade`, `limb`, `terminator`, `rim-light` |
| `LAMPS` | `lamps`, `lighthouse`, `beam`, `lamp` ×10 (`--i`) |

Recoloured on the owner's request (planets 2 and 3 were both green): every
jade green, including the bay, shallows, waves, terraces and coast, was
remapped to blues; the stone continent, roofs, lamps and the cinnabar-bronze
ring were left as drawn (art log).

## Motion

Under `prefers-reduced-motion: no-preference` and Celebrations on: cirrus drift
(150s), ring ticks turning (30s), a staggered lamp glow and the lighthouse beam
turning once in 16s about the lamp (`transform-origin: 0 0` inside the
`lighthouse` group). 16 animations per instance; none otherwise, and none when
`data-still` is set (the beam then rests at its drawn angle).
