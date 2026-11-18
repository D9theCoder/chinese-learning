# Assessment B: detector and browser evidence (EZ Chinese)

Scope: read-only on the repo. Production server at http://127.0.0.1:3112 (status 200 for all 8 routes, no redirects). Not stopped, started or rebuilt. Raw JSON: `/tmp/claude-1000/-home-kevin-coding-chinese-learning/fafa14cc-b78f-4ae1-8b23-4264c38cfe26/scratchpad/detect-src.json`.

## Stage 1: source scan

Command: `impeccable detect --json components app` (default run: applies project config, detector ignores, inline ignores and DESIGN.md). Exit code 2 (findings present). 37 findings in 7 files, 7 of them non-advisory warnings.

| Rule | Severity | Count |
|---|---|---|
| design-system-color | advisory | 12 |
| border-accent-on-rounded | warning | 7 |
| bounce-easing | advisory | 7 |
| design-system-font-size | advisory | 6 |
| codex-grid-background | advisory | 3 |
| design-system-radius | advisory | 2 |

### Verification of findings (source lines read)

| Finding | Verdict | Evidence |
|---|---|---|
| border-accent-on-rounded: `app/styles/ui.css:313, 414, 802`, `components/quiz/quiz.css:57, 204`, `components/vocabulary/vocabulary.css:92` | False positive (documented) | 3px `control-edge` bottom edge on pressable controls and clickable cards. DESIGN.md lines 272 and 582 document the "3px resting bottom edge". |
| border-accent-on-rounded: `components/exercises/exercises.css:25` | Real deviation | 4px `listening-edge` bottom border. DESIGN.md specifies 3px for this pattern and does not document a 4px listening edge. |
| bounce-easing: `components/quiz/quiz.css:315, 331, 616, 701, 755` (`--quiz-ease-spring`), `components/writing/writing.css:65, 70` (`pip-pop`, cubic-bezier 0.34/1.56) | False positive (documented) | DESIGN.md line 1255 allows spring motion in `/quiz` and `/writing` reward moments. Quiz motion is "the system's one expressive exception" (line 1002). |
| codex-grid-background: `app/styles/ui.css:320-321`, `components/quiz/quiz.css:63-64, 210-211`, `components/vocabulary/vocabulary.css:96-98` | False positive (documented) | 20px copybook corner grid, `repeating-linear-gradient` on cards, DESIGN.md line 327 ("corner copybook grids"). |
| design-system-color: `components/quiz/quiz.css:586-844` (lantern, flame, fuse, finish-burst, hex colours) | False positive (documented) | Quiz art is a documented exception: DESIGN.md lines 1002, 1014, 1255 ("lantern, seal, fuse, flame ... drawings are illustrations"). |
| design-system-color: `app/styles/theme.css:50-144` (sky window hex values) | False positive (documented) | DESIGN.md line 1114: the 58x33 sky window is "an illustration, not an interface". |
| design-system-font-size: `components/quiz/quiz.css:249-252, 295, 304` (SVG glyph sizes in the 120x72 art) | False positive (documented) | Quiz mode art is a 120x72 viewBox illustration (DESIGN.md line 1121). |
| design-system-font-size: `components/lessons/lessons.css:132` (`.phonetic-tile-letter`, 1.3rem) | True positive, minor | Off the documented type tokens (1.35rem lesson-row role at DESIGN.md line 347; typography tokens at lines 70-106). Near-miss, not documented. |
| design-system-radius: `app/styles/theme.css:19` (999px sky theme switch) | False positive (documented) | DESIGN.md line 601 keeps the sky theme switch round. |
| design-system-radius: `components/quiz/quiz.css:663` (999px listen button) | False positive (documented) | DESIGN.md line 601 keeps the quiz listen button round. |

Summary of source verification: 6 of the 7 warnings are false positives; the only real deviation is the 4px listening edge. Of the 30 advisories, the 3 easing and grid families that I checked and the colour, radius, and quiz-art groups are documented exceptions; 1 font-size near-miss (1.3rem) is a true positive. I did not open every one of the 12 colour and 6 font findings line by line.
