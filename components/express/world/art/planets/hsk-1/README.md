# Lantern Haven (HSK 1 planet, v2 art)

The v2 sample planet that sets the fidelity for the rest
(`docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-02-world-build.md` §9). Drawn by the
advisor one item per call and pasted verbatim; the art log
(`docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-art-log.md`) lists each item's commit.

## Files

- `parts.ts`: the markup as constants, joined by `lanternHavenInner(prefix)`.
  Every id is written `P-…` and replaced by the prefix, so several planets can
  share a page.
- `PlanetLanternHaven.tsx`: renders it (decorative, `aria-hidden`); the prefix
  comes from `useId`.
- `lantern-haven.css`: motion only, imported from `app/globals.css`.

## Layers (paint order)

| Constant | Parts | Notes |
| --- | --- | --- |
| `RING_BACK` | `ring` (`data-side="back"`), `ring-band`, `ring-ticks`, `ring-lines` | Far half of the brass ring, tilted -18deg. |
| `ATMOSPHERE` | `atmosphere` | Glow offset toward the light, fine grid-green outline. |
| `SPHERE` | `sphere`, `gloss` | Leaf-green sea. |
| `HATCH` | `hatch`, `graticule`, `night-hatch` | Latitude arcs (equator, ±40°) and penumbra hatching. |
| `LAND` | `land`, `shallows`, `terrain`, `relief`, `coast` | One `P-landmass` outline reused three times. |
| `CLOUDS` | `clouds`, `cloud-drift`, `cloud-shadow`, `wisps` | 240-unit tile drawn twice; seeded static turbulence. |
| `SHADE` | `shade`, `limb`, `terminator`, `rim-light` | Night side and limb darkening over land and clouds. |
| `LIGHTS` | `lights`, `lantern` ×13 (`--i`) | Gold and cinnabar lanterns on the night coasts. |
| `RING_FRONT` | `ring` (`data-side="front"`), `ring-keyline`, … | Near half, with a dark keyline over land. |

viewBox `0 0 320 320`; sphere centre (160,160), radius 112. Light comes from
the upper left. Colours are literals; Lantern Haven is green and gold (the other five planets
each have their own hue, see their READMEs); gradients are used inside the
illustration only.

## Motion

Under `prefers-reduced-motion: no-preference` and Celebrations on: the cloud
drift (`translateX(240px)`, 90s), the ring ticks turning (`stroke-dashoffset`
0 to -20, 18s) and a staggered lantern flicker. 18 animations per instance;
none otherwise. The markup is the resting picture. Never animate filter
parameters or put a CSS transform on a `ring` group (it would replace the
tilt).

## Status

Live: `PlanetView` renders it on the landing and the star chart (the v1 planet
art was removed). The WebP export (§9 alternative A) is in place for all six
planets: `npm run planets:export` renders each resting picture in headless
Chromium to `public/planets/hsk-N.webp` (360px, alpha) and records the source
hash in `public/planets/planets.json`; `--check` (and
`tests/unit/planet-webp.test.ts`) fail when a drawing changed without a
re-export. `PlanetView still` shows the WebP; only the focused planet on the
star chart is the live SVG. Locked planets are dark discs by design (the approved comp),
so HSK 2 to 6 art shows once a planet opens.
