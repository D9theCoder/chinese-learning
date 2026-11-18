# Boss reveal effects

The hit, partial hit and whiff drawn over the boss while the reveal plays back
the answers (`docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-02-world-build.md` §6.2).
Drawn by the advisor and pasted verbatim; the art log lists the commit.

- `parts.ts`: `bossFxInner(kind)` for `hit`, `partial` and `miss`, viewBox
  `0 0 320 320` (the shield's box; the boss's 240 box sits at 40 to 280). No ids.
- `BossFx.tsx`: the `svg`. Give it a `key` per reveal step so it replays.
- `boss-fx.css`: the effect animations and the boss's reactions.

Every effect part is invisible at rest. The boss reacts through
`className="boss-react"`, `data-react` (`hit`, `partial`, `miss`) and
`data-beat` (the step index modulo 2, so the same outcome twice still
replays); keep transform utilities off that element and clear `data-react`
before the ending pose. Nothing is rendered during the fight itself, or the
outcome would leak. Everything ends by 510ms, so a 600ms step fits.
