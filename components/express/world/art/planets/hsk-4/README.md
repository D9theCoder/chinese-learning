# Ink Spire (HSK 4 planet, v2 art)

Follows Lantern Haven's pattern (`../hsk-1/README.md`): written by the advisor,
one item per call, pasted verbatim; the art log
(`docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-art-log.md`) lists the commit.

## Files

- `parts.ts`: the markup as constants, joined by `inkSpireInner(prefix)`.
  Every id is written `P-…` and replaced by the prefix.
- `PlanetInkSpire.tsx`: renders it (decorative, `aria-hidden`); prefix from `useId`.
- `ink-spire.css`: motion only, imported from `app/globals.css`.

## What differs from the others

Same viewBox (`0 0 320 320`), sphere (centre 160,160, radius 112), light from
the upper left and layer order. A warm parchment sea; a grey ink-wash massif
with two cross-hatched hills, one tall paper-and-ink spire with a gold-banded
face and a long cast shadow, a night-side town isle, a west isle and ink-fleck
islets; dark brush-stroke wash instead of clouds; a cinnabar beacon on the
spire tip, three spire windows and shore lamps; a grey ink ring tilted +38deg
with paper ticks and ends. The greys `#68635a` and `#25231f` are the literal
values of `--control-edge` (light) and `--vocabulary-hover` (dark).

| Constant | Parts |
| --- | --- |
| `RING_BACK` / `RING_FRONT` | `ring` (`data-side`), `ring-band`, `ring-ticks`, `ring-lines` |
| `ATMOSPHERE` | `atmosphere` |
| `SPHERE`, `HATCH` | `sphere`, `gloss`, `hatch`, `graticule`, `night-hatch` |
| `LAND` | `land`, `bleed`, `terrain`, `hills`, `ridges`, `coast`, `spire`, `spire-shadow` |
| `WASH` | `wash`, `wash-drift`, `wash-light`, `strokes` (240-unit tile drawn twice) |
| `SHADE` | `shade`, `limb`, `terminator`, `rim-light` |
| `LAMPS` | `lamps`, `beacon`, `lamp` ×11 (`--i`) |

## Motion

Under `prefers-reduced-motion: no-preference` and Celebrations on: wash drift
(135s), ring ticks turning (21s), a staggered lamp glow and the beacon pulse
(3.2s, scaled about its own centre with `transform-box: fill-box`). 17
animations per instance; none otherwise, and none when `data-still` is set.
