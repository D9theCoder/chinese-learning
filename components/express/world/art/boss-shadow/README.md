# HSK 1 boss shadow: the opponent of a shadow duel

The boss's own silhouette burnt down to a dark lantern: a cinnabar edge, a red
smoulder inside, the eyes and mouth-fire still lit. Geometry is copied from
`../bosses/hsk-1/parts.ts`, so the poses and pivots match the boss. Drawn by the
advisor in one item and pasted verbatim; the art log lists the commit.

## Files

- `parts.ts`: the markup (`bossShadowInner(prefix, state)`), viewBox `0 0 240 240`.
  Ids `<prefix>-smoke`, `-ember`, `-body`.
- `BossShadow.tsx`: renders it (decorative, `aria-hidden`, `data-boss-shadow`).
  Not `data-boss-art`, so tests tell the shadow from the boss.
- `boss-shadow.css`: poses (static) and the glow and smoulder (motion-gated),
  imported from `app/globals.css`.

## Parts

`sway`, `rim` (the cinnabar edge pass), `dark` (the dark fill pass), `arm-left`,
`arm-right` and `tassel` (each appears once in the rim pass and once in the dark
pass, on purpose; one CSS rule moves both), `ember`, `ribs`, `caps`,
`talisman`, `face`, `eyes`, `brows`, `mouth`, `mouth-fire`.

## States

`idle`, `defeated` (crooked, cold slate edge, no smoulder, ash X eyes, never
moves) and `triumphant` (arms up). Reduced motion and Celebrations off leave
the resting picture.

## Used by

`BossStage` (the duel) and the region trail's shadow duel tile.
