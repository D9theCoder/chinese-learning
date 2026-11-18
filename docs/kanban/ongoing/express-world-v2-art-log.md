# Express world v2: art log

One line per advisor-written item: date, item, commit. Rules in
`express-world-v2-01-ge-chan-sprite.md` §4 and `express-world-v2-02-world-build.md` §9.

| Date | Item | Commit |
| --- | --- | --- |
| 2026-11-17 | Ge-chan sprite, neutral full body (head, body 2a, arms 2b; head lowered 9 units at the owner's request) | a1f16aa |
| 2026-11-17 | Ge-chan idle animation (float, shadow, blink, ears, brush, charm); 60 fps at 4x CPU throttle in headless Chromium on both grounds | f6f66f5 |
| 2026-11-17 | Ge-chan cheer mood (face parts, raised brush arm, ears up, hop, sparkles); pose CSS split out and embedded in the static exports. Known defect: shoulder cap of the raised sleeve visible when zoomed (advisor timed out three times on the fix) | 922b040 |
| 2026-11-17 | Ge-chan worried mood (face parts, sweat drop, hands together, drooped ears, flinch) and the cheer shoulder fix (sleeve stroke matches the jacket when raised) | c9a75be |
| 2026-11-17 | Ge-chan wiring checks: component test, handoff §2 and §6 brought up to date (no art change) | e0e3426 |
| 2026-11-17 | Lantern Haven (HSK 1 sample planet) item 1: sphere, light, night side, atmosphere | d9cb234 |
| 2026-11-17 | Lantern Haven item 2: paper-gold continents, island chain, 13 lantern lights | 56afe51 |
| 2026-11-17 | Lantern Haven item 3: cloud wisps, 240-unit seamless drift tile (seam pixel-identical) | 5a53ba9 |
| 2026-11-17 | Lantern Haven item 2b: coastlines redrawn (the scalloped outlines read as clouds) | b46398e |
| 2026-11-17 | Lantern Haven item 4: engraved brass ring in two halves, latitude arcs, penumbra hatching; clouds tilted -18deg | 1c49811 |
| 2026-11-17 | Lantern Haven item 5: cloud drift, ring tick turn, lantern flicker; 60 fps at 4x CPU throttle, DPR 3, 320 and 390px in headless Chromium | d08ef9b |
| 2026-11-17 | Armillary frame (浑仪): meridian, equator, ecliptic, pivots, glint; one layer behind the planet, no ids | d227f5e |
| 2026-11-17 | Region lantern star (dim, current, lit): flat comp halo redrawn as a radial gradient after a render showed grey plates; lit adds a small paper lantern (departure from the comp, listed in the README) | dbf7c7d |
| 2026-11-18 | HSK 1 boss idle (hollow paper-lantern spirit, cinnabar and gold): sway, arms, ember, blink; checked at 78px in a 96px tile, 260px and 120px on night-deep, frozen at 0s, 2.6s and 6.14s, reduced motion has 0 animations | #66 |
| 2026-11-18 | HSK 1 boss states: defeated (crooked, light out, shaded) and triumphant (arms up) as face swap plus static CSS poses; talisman mark replaced by a diamond seal because the first mark read as a real character; 0 animations under reduced motion and when defeated, 7 otherwise; checked at 260px and 120px, triumphant frozen at 400ms and 850ms | #67 |
| 2026-11-18 | Boss shield: ring of brass segments cracking clockwise (one per question, count from the paper), fresh-crack flash and break; checked at 210/160/320px with the idle boss inside, 0 animations under reduced motion, frozen at 90ms and 260ms | #71 |
| 2026-11-18 | Boss reveal effects: hit (slash, ring, burst, sparks), partial hit and whiff (swish) over the boss in the shield box, plus the boss recoil and dodge reactions with a replay beat; 0 animations at rest and under reduced motion, hit 4 / partial 3 / miss 2 (+8 on the boss), checked at 160, 210 and 320px, replay restarts the reaction | #71 |
| 2026-11-18 | HSK 1 boss shadow (dark lantern silhouette with a cinnabar edge, red smoulder, lit eyes and mouth-fire; idle, defeated, triumphant): replaces the desaturated boss stand-in | #73 |
| 2026-11-18 | HSK 2 planet Bamboo Reach (pale celadon sea, grove continent, river, mist drift, jade-silver ring, nine lamps): seen beside Lantern Haven at 300px, 800px and 36px; 14 animations live, 0 under reduced motion | #82 |
| 2026-11-18 | HSK 3 planet Jade Harbour (deep jade sea, stone continent round a harbour bay, cirrus, lighthouse beam, ten lamps, cinnabar-bronze ring): seen beside the other two at 300px, 800px and 36px; beam frozen at 0s and 8s stays rooted on the lighthouse; 16 animations live, 0 under reduced motion | #83 |
| 2026-11-18 | HSK 4 planet Ink Spire (warm parchment sea, grey ink-wash massif, paper-and-ink spire with cast shadow, brush wash drift, cinnabar beacon, eleven lamps, grey ink ring): seen beside the other three at 300px, 800px and 36px; beacon frozen at 1.6s stays centred on the tip; 17 animations live, 0 under reduced motion | #85 |
| 2026-11-18 | Planets 2 and 3 recoloured on the owner's request (all of 1 to 3 were green): Bamboo Reach to a cinnabar-red sea with its bamboo land kept, Jade Harbour to a blue sea, bay and shallows; colour values changed by the implementer (not advisor-drawn) with no geometry change; seen beside Lantern Haven at 300px, 800px and 36px, 0 animations under reduced motion | #87 |
| 2026-11-18 | HSK 5 planet Silk Meadow (plum-violet sea, blush meadow with three silk ribbons and travelling sheen, gauze drift, ten loom lamps, silver-lilac ring): seen beside the other four at 300px, 800px and 36px; sheen frozen at 2s and 6s sits at different points on each ribbon; 18 animations live, 0 under reduced motion | #88 |
| 2026-11-18 | HSK 6 planet Moon Archive (charcoal sea, cratered silver plateau with a terraced archive bowl, gold sweeps, dust drift, twelve shelf lamps, silver ring): seen beside the other five at 300px, 800px and 36px; sweeps frozen at 5s and 15s sit at different points on each terrace; 21 animations live, 0 under reduced motion; PlanetView now maps ids to components | #89 |
| 2026-11-18 | Ink Spire atmosphere warmed (celadon glow and outline to parchment gold), colour values only, implementer change | #89 |
| 2026-11-18 | Planet WebP export (spec §9 alternative A): `npm run planets:export` renders all six planets in headless Chromium to 360px alpha WebPs (31 to 35 KB each) with a source-hash manifest; `PlanetView still` shows them, the chart's focused planet stays live; landing thumbnail loads hsk-1.webp (200) | #90 |
