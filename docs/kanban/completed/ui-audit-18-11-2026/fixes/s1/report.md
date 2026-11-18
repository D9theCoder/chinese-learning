# Lane S1: dark tokens and contrast

Branch `fix/ui-audit-s1-dark-tokens`. Scripts: `lib.py` (WCAG helpers), `probe.py` (candidate values), `tables.py` (the table below), `shots.mjs` (before/after renders at 390x844 and 1280x800, both themes, animations frozen), `fit.mjs` (quiz stage fit at six viewports). Screenshots are not committed (`/tmp/ui-fix-s1/{before,after}`).

## Fixed
A1, A2, A3 (with the badge part of D2), A4 (with D3 toast), A5, A6, A7, A8, A9, C1 (segmented tabs and quiz chips), C7 (settings back link), B8 (minimap focus ring).

## Not changed
- **B6**: not reproducible. At 1280x800 the quiz stage is 688px tall (88 to 776) and the page does not scroll at 1280x800, 1280x720, 1440x900, 1024x700 or 1920x1080 (`fit.mjs`). At 800x600 the document is 668px because of the side rail, not the stage.
- **Light theme**: no light token changed. Light renders differ only where the issues ask for a change that is not scoped to dark: the world night, accent, success and danger edges (A1, world screens look the same in both themes), the world item borders (A9), the boss start button (A5), the quiz tile, rate button and idle chip edges, key badge ink and radius (A3), the toast shadow (A4), the settings focus ring (C7) and the minimap focus ring (B8).
- **B6 fit**: `fit.mjs` measures document height only. The stage itself scrolls inside (`overflow-y: auto`), and at 1280x800 the feedback panel's "Next question" sits at the stage's bottom edge; that stage scroll predates this lane (the before render shows the same stage height, 688px).

## Not read in full
PRODUCT.md and DESIGN.md lines 807 to 972 (device pronunciation, recorded examples, saved status and Express classic compositions) and 1131 to 1164 (AI tutor) were skimmed by search, not read in full.

## Still unverified by render
The failed settings toast (A4), a ResultBand on an incorrect answer in the app theme (A7; the world ResultBand was rendered, and light and dark match), BackupStatus (A8), the settings back-link focus ring (C7) and the minimap focus ring clipping (B8). Their ratios are computed and their rules are tested against the source, but they were not screenshotted.

## Needs owner (files outside lane S1)
- `components/quiz/quiz-classes.ts`, `QuizArt.tsx`: the seal glyph and `quizBestMarkClass` read `--quiz-paper` as ink on cinnabar. With the lifted paper they measure 3.04:1 in dark (large text, passes 3:1; was 4.50). Moving them to a fixed ink would restore 4.5:1.
- `DESIGN.md`: frontmatter pins `night-control-edge: #0b1120` and the "Express world v2" text says the edge is `#0b1120`. The code now uses `#425078` (1.8:1 against the night face) per the A1 owner decision; the doc should be updated. The Selection Rule text could also name the dark lift (30% primary mixed into surface). The doc rule asks 1.5:1 in light as well; the light thumb on the muted track is 1.2:1 and was left unchanged.
- `components/express/world/ui/controls.tsx`: the boss label is white (`#fff`, 4.89:1) because DESIGN.md's on-night text on cinnabar measures 4.43:1 even on the light cinnabar; DESIGN.md should say so. The cinnabar tone is overridden from `world-player.css` (components layer, because utilities' `!important` beats unlayered `!important`). Changing the tone's classes there would be cleaner.
- Player item markup (`world-player` paper treatment for A9) is G2's; A9 took the token route (3:1 boundaries).

## Before and after (WCAG contrast)
| Check | Before | After |
|---|---|---|
| A1 dark control-edge on surface | 1.17 | 2.33 |
| A1 dark accent-edge on accent | 1.36 | 2.37 |
| A1 dark danger-edge on danger bg | 1.23 | 2.30 |
| A1 dark success-edge on success bg | 1.29 | 2.57 |
| A1 dark area-lessons-edge on surface | 1.04 | 3.37 |
| A1 world night edge on night face | 1.32 | 1.80 |
| A1 world accent-edge on accent | 1.36 | 2.37 |
| A1 world danger-edge on danger bg | 1.23 | 2.30 |
| A2 segmented thumb vs muted track | 1.10 | 2.18 |
| A2 segmented thumb vs night-panel track | 1.42 | 1.69 |
| A2 selected quiz chip vs idle chip | 1.42 | 1.69 |
| A2 selected label on thumb | 13.55 | 5.65 |
| A3 dark quiz paper vs night | 1.02 | 1.50 |
| A3 muted text on dark paper | 6.32 | 4.91 |
| A3 seal glyph on dark cinnabar | 4.50 | 3.04 |
| A3 tile edge (night-deep) vs dark paper | n/a | 1.80 |
| A3 key badge light (correct) | 4.14 | 7.24 |
| A3 key badge light (idle) | 5.86 | 11.81 |
| A3 key badge dark (correct) | 2.64 | 6.44 |
| A3 key badge dark (wrong) | 3.34 | 5.10 |
| A4 toast dark | 2.48 | 7.50 |
| A4 toast light | 6.85 | 6.85 |
| A5 boss CTA label | 3.02 | 4.89 |
| A6 glyph on gold tile (dark) | 1.52 | 8.90 |
| A7 night panel rim vs ground | 1.66 | 3.05 |
| A7 band button face vs danger band | 1.13 | 2.12 |
| A8 dark border vs surface (minimap) | 1.33 | 4.52 |
| A8 dark border vs surface (backup) | 1.33 | 2.33 |
| A9 item border vs night face | 1.90 | 3.13 |
| A9 item border vs ground | 2.43 | 4.01 |
