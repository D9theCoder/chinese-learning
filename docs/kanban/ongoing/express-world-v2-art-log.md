# Express world v2: art log

One line per advisor-written item: date, item, commit. Rules in
`express-world-v2-01-ge-chan-sprite.md` §4 and `express-world-v2-02-world-build.md` §9.

| Date | Item | Commit |
| --- | --- | --- |
| 2026-11-17 | Ge-chan sprite, neutral full body (head, body 2a, arms 2b; head lowered 9 units at the owner's request) | a1f16aa |
| 2026-11-17 | Ge-chan idle animation (float, shadow, blink, ears, brush, charm); 60 fps at 4x CPU throttle in headless Chromium on both grounds | f6f66f5 |
| 2026-11-17 | Ge-chan cheer mood (face parts, raised brush arm, ears up, hop, sparkles); pose CSS split out and embedded in the static exports. Known defect: shoulder cap of the raised sleeve visible when zoomed (advisor timed out three times on the fix) | 922b040 |
| 2026-11-17 | Ge-chan worried mood (face parts, sweat drop, hands together, drooped ears, flinch) and the cheer shoulder fix (sleeve stroke matches the jacket when raised) | c9a75be |
| 2026-11-17 | Ge-chan wiring checks: component test, handoff §2 and §6 brought up to date (no art change) | this commit |
