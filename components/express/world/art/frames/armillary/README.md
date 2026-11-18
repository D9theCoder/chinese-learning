# Armillary frame (浑仪)

The planet frame for the star chart
(`docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-02-world-build.md` §4, §9). Drawn by the
advisor in one item and pasted verbatim; the art log lists the commit.

## Files

- `parts.ts`: the markup (`ARMILLARY_FRAME`) and the 400 by 400 viewBox. No ids,
  gradients or filters, so instances never collide.
- `ArmillaryFrame.tsx`: renders it (decorative, `aria-hidden`).
- `armillary-frame.css`: motion only, imported from `app/globals.css`.

## Parts

`meridian` (outer ring, 72 fine and 12 bold ticks), `equator` (ellipse rotated
30deg, 36 ticks), `ecliptic` (ellipse rotated -38deg, beads), `pivots` (two
brass studs on the tilted axis), `glint` (hidden at rest). Colours: `#e3b54f`,
`#b4872a`, `#ffd27a`, keylines `#141c2e`.

## Use

One layer behind the planet. Stack in a square wrapper: the frame at
`absolute inset-0`, the planet SVG centred at `w-[64%]` (the planet's 320 box
at 0.8; Lantern Haven's brass ring tips reach 118 of the 400 box, the window is
130). Never put a CSS transform on `equator`, `ecliptic`, `pivots` or `glint`;
it would replace their rotation.

## Motion

Under `prefers-reduced-motion: no-preference` and Celebrations on: the equator
ticks turn (6s) and a glint passes along the meridian (9s). Nothing otherwise.
