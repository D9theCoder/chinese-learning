# Region lantern star

One star of the landing's constellation
(`docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-02-world-build.md` §3). Drawn by the
advisor in one item and pasted verbatim; the art log lists the commit.

## Files

- `parts.ts`: the markup per state (`lanternStarInner(state, prefix)`). Only `lit`
  has an id (the halo gradient, `P-halo` prefixed per instance); no filters.
- `LanternStar.tsx`: renders it (decorative, `aria-hidden`, `overflow-visible`).
- `lantern-star.css`: motion only, imported from `app/globals.css`.

## States

| State | Meaning | Parts |
| --- | --- | --- |
| `dim` | Region not started | `core` (9px `#4a5470` dot, 1px `#b8b4ab` ring) |
| `current` | The region to continue | `outer-ring`, `core`, `ring` (18px paper disc, 3px gold ring) |
| `lit` | Boss beaten | `halo`, `fittings`, `core`, `flame`, `ribs`, `ring` (a small paper lantern) |

viewBox `0 0 44 44`, centred at (22, 22). The caller sizes it at 44px (the
control's touch target) and sets `--i` to the region's index. Never put a CSS
transform on `star`.

## Motion

Under `prefers-reduced-motion: no-preference` and Celebrations on: the lit
star's halo and flame flicker (staggered by `--i`) and the current star's
outer ring breathes. Nothing otherwise.

## Departures from the approved comp

The comp draws the lit star as a plain disc with two flat halo discs (r=22 at
16%, r=13 at 28%). The build adds a small paper lantern (cap, foot, tassel,
ribs) and draws the halo as one radial gradient, because the flat discs render
as grey plates on night-deep and DESIGN.md asks for a "soft glow halo".
