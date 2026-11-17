# HSK 1 boss: the hollow paper-lantern spirit

The boss of every HSK 1 region (regions share their planet's boss until the
owner says otherwise). A new design in the copybook palette (cinnabar paper,
gold fittings, paper-white talisman, night-deep outlines; no purple). Drawn by
the advisor in one item and pasted verbatim; the art log lists the commit.
**The owner has not seen this concept yet; it is listed in the final report.**

## Files

- `parts.ts`: the markup (`bossHsk1Inner(prefix)`), viewBox `0 0 240 240`. Ids
  `<prefix>-paper`, `-ember`, `-body`, so several bosses can share a page.
- `BossHsk1.tsx`: renders it (decorative, `aria-hidden`).
- `boss-hsk1.css`: idle motion only, imported from `app/globals.css`.

## Parts

`sway`, `arm-left`, `arm-right` (pivots at (46, 104) and (194, 104)), `horns`,
`loop`, `body`, `ember`, `ribs`, `rim-light`, `talisman`, `tassel`, `caps`,
`face` (`data-face="idle"`), `eyes`, `brows`, `mouth`, `mouth-fire`.

## Motion

Under `prefers-reduced-motion: no-preference` and Celebrations on: slow sway,
arms swing, the ember breathes and the eyes blink. Reduced motion and
Celebrations off leave the resting picture (0 animations, checked).

## States

`BossHsk1` takes `state` (`idle`, `defeated`, `triumphant`) and sets
`data-state`; `bossHsk1Inner(prefix, state)` swaps only the face group
(`mouth-fire` is absent when defeated, `shade` exists only when defeated).
Poses are static CSS outside the motion gate, so each state is a complete
still picture: defeated is knocked crooked (9deg), light out, never moves;
triumphant throws both arms up and waves them (0.9s) under motion.

## Still to draw

The shield and hit effects (task 7).
