# Moon Archive (HSK 6 planet, v2 art)

Follows Lantern Haven's pattern (`../hsk-1/README.md`): written by the advisor,
one item per call, pasted verbatim; the art log
(`docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-art-log.md`) lists the commit.

## Files

- `parts.ts`: the markup as constants, joined by `moonArchiveInner(prefix)`.
  Every id is written `P-…` and replaced by the prefix.
- `PlanetMoonArchive.tsx`: renders it (decorative, `aria-hidden`); prefix from `useId`.
- `moon-archive.css`: motion only, imported from `app/globals.css`.

## What differs from the others

Same viewBox (`0 0 320 320`), sphere (centre 160,160, radius 112), light from
the upper left and layer order. A dark charcoal sea (the greys are literal
neutrals between `--control-edge`'s light and dark values, `#68635a` to
`#0a0908`) so the planet reads as the inverse of Ink Spire; a cratered silver
plateau holding the archive, a terraced bowl with aisles and a gold core, shelf
arcs fanning to the night side, a west isle and islets; thin silver dust and
motes instead of clouds; twelve shelf lamps; a silver ring with gold fine ticks
tilted +22deg. The green greys of the shared layers were remapped to neutrals.

| Constant | Parts |
| --- | --- |
| `RING_BACK` / `RING_FRONT` | `ring` (`data-side`), `ring-band`, `ring-ticks`, `ring-lines` |
| `ATMOSPHERE` | `atmosphere` |
| `SPHERE`, `HATCH` | `sphere`, `gloss`, `hatch`, `graticule`, `night-hatch` |
| `LAND` | `land`, `shallows`, `terrain`, `regolith`, `shelves`, `craters`, `archive` (`bowl`, `aisles`, terraces, `sweep` ×3 with `--i`), `coast` |
| `DUST` | `dust`, `dust-drift`, `mote-shadow`, `motes` (240-unit tile drawn twice) |
| `SHADE` | `shade`, `limb`, `terminator`, `rim-light` |
| `LAMPS` | `lamps`, `core`, `lamp` ×12 (`--i`) |

## Motion

Under `prefers-reduced-motion: no-preference` and Celebrations on: dust drift
(160s), ring ticks turning (33s), a staggered lamp glow, a gold dash sweeping
round each of three terraces (`stroke-dashoffset` over `pathLength="100"`,
22s to 40s) and a slow core pulse. 21 animations per instance; none otherwise,
and none when `data-still` is set.
