# Brush ring (笔圈)

The frame for the current planet on the star chart. The owner asked on
27 Nov 2026 for a ring less like Honkai: Star Rail's map rings. The old
armillary frame, a gold astrolabe with ticks, gave way to this hand-made one.

It is one stroke of gold ink, laid by a brush that lands near eleven o'clock,
sweeps clockwise and lifts off in a split, dry tail (飞白), leaving a gap. A
cinnabar seal carries the planet's HSK level (一级) at half past four.

## Files

- `geometry.ts`: every shape, computed in a 400 by 400 box from a centreline and
  a width profile rather than drawn by hand: `BODY`, the four `TAIL` strands,
  `SHADE` and `SHINE` bands, the seal's worn outline and its characters.
- `BrushRing.tsx`: renders it (decorative, `aria-hidden`). The draw-on mask's
  id comes from `useId`, so instances never collide.
- `brush-ring.css`: motion only, imported from `app/globals.css`.

## Parts

`frame` (masked by `reveal`), `stroke` (body, shade, shine), `tail`, `glint`
(hidden at rest), `seal` and `seal-mark`. Colours: `#e3b54f`, `#b4872a`,
`#ffd27a`, cinnabar `#c8423b`, and `#f4f4f0` for the seal's characters and the glint.

## Use

Stack it over the planet in a square wrapper: the ring at `absolute inset-0`, the
planet centred at `w-[46%]` (radius 92 of the box). Lantern Haven's own ribbon
reaches 164, and the ink stays outside 168. Never put a CSS transform on the
seal's outer group, because it holds the seal's place and tilt.

## Motion

Motion runs under `prefers-reduced-motion: no-preference` with Celebrations on.
- The brush lays the stroke down once (1.1s).
- The seal is stamped at 1s.
- A glint runs along the stroke every 9s.

Otherwise the ring rests whole, with its seal and no glint.
