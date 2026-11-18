# Lane S2: layout, overlap and zoom (branch `fix/ui-audit-s2-layout`)

Scripts in this folder (Playwright, port 3132, no screenshots committed; they write to `/tmp/ui-fix-s2/`):
`harness.mjs` + `seed.mjs` (seeded learner state, theme, 200% text), `probe1.mjs` (Ge-chan note vs content),
`probe2.mjs` (200% header and tab bar, vocabulary sheet at 390x667), `probe3.mjs` (writing, words sheet, reader, study-bar focus),
`probe4.mjs` (star chart labels, constellation), `probe6.mjs` (Go to select list vs the bar), `probe8.mjs`/`probe9.mjs` (checked-answer band: real attempt, then an injected band at 390, 1280 and 1440), `probe10.mjs` (in-sheet writing at 390x667, the reader's last slide, the star chart at 1280), `worstcase.mjs` and `worstcase2.mjs` (18 high-frequency words and the first 14 Express rows,
at 390x667, 390x844, 1280x800: scrollHeight against clientHeight), `rebuild.sh` (stop by listener PID, build, start on 3132).

## Measured, before then after (light; dark gave the same numbers)

| ID | Before | After |
| --- | --- | --- |
| B1 note, 390x844 | 238x142, covered Continue learning, Explore lessons, pronunciation row, first card | 192x54 at y712-766; still over the top 30px of the first lesson card at scroll top |
| B1 note, 1280x800 | 284x123 over the hero title | 181x54 in the rail foot (x12-193), no main content covered |
| B2 sheet, 390x667 | scroll 828 in 567, radius 0px | 524 in 524, radius 16px, z 51 over overlay 50; 54 sheets (18 words x 3 viewports) 0 overflow |
| B3 words sheet, 1280x800 | 1270x664 at x=0, no padding | 500x595 centred; 42 sheets (14 rows x 3 viewports) 0 overflow; phone z 50 to 51, radius 0 to 16 |
| B4 200% text, 390x844 | header 118px, wordmark under search; tab tops 708,708,708,770,770 | header 79px, wordmark right 180 < search left 192; tab tops 784 x5 |
| B5 writing end | bar 69px over a 80px pad | last control ends 16px above the bar (759 vs 775) |
| B7 star chart | Moon Archive label at x=0 | x=12 |
| B8 canvas, 390x844 | 210px | 259px |
| B7 Go to select, 390x844 | list bottom 834 over the bar (top 775) | bottom 505, z-index 60 |
| B7 band under the rail | left 0 under the 205px rail | left 205 at 1280, 265 at 1440 (centred frame); world screens 205 |
| B5 band clearance, 390 | n/a | main padding 245px, lowest control 569 above the band top 584 |
| In-sheet writing, 390x667 | Express practice view 843 in 567 | vocabulary 505 in 505, Express 530 in 530 |
| B9 pager, long slide | y3125-3271 (reachable only at the end) | sticky above the bar, y709-755 |
| C1 Express Filters | 36x36 | 44x44; search tabs 40 to 44 |
| C7 study-bar ring | 3px gold (255,210,122) | 3px focus blue (50,111,228), 3.08:1 on the light-theme night header, 6.28:1 in dark |

## Behaviour notes

- B9: the last slide asks `/api/corpus/express/lessons` whether the next lesson exists (the lesson page itself answers 200 for any number). Lesson 1 shows Next lesson to /lessons/2; lesson 15 (the last) keeps Back to lessons.
- B2/B3: sheets page when their content is taller than the sheet (measured, any viewport). 54 vocabulary sheets and 42 Express sheets show no scroll at 390x667, 390x844 and 1280x800. `mobile-study-progress.spec.ts` now opens "In your lessons" first because a phone sheet pages it.
- B7 select: only the Express "Go to" select was moved to `position="popper"`, where the list height follows the viewport and the bar. Other selects keep the registry default (`components/ui/select.tsx` is registry-locked); see needs owner.
- Select lists in other files (MaterialToolbar, settings, review, tutor) still use item-aligned placement and can reach the bottom bar; `components/ui/select.tsx` defaults to it and is registry-locked (G1).
- E5 scroll cue: no horizontal strip exists in `ExpressWorldWords.tsx`; the vertical constellation and trail scrollers fade at their edges instead.
- B7 "Ge-chan line clipped": the fun-fact note now has an explicit chevron and opens on tap. I did not find H1-12's own text in my reading, so treat this as unconfirmed against that finding.

## Needs owner (outside this lane's files)

- B1: Home's note still overlaps the top of the first lesson card on a 390px phone. Fully clearing it needs an in-flow slot (components/home/StudyHome.tsx and `FloatingFunFact`, G2).
- B5: QuizFeedback "Next question" below the fold on a long "Not quite" explanation (quiz components, quiz.css, S1/G2). The ResultBand clearance on the page side is done.
- B7: Home calligraphy over HanziCells (home.css, S1); "Unavailable: Voice setup" row spacing (components/pronunciation, G2). The ResultBand rail offset is applied from `layout.css` (`:root [data-slot="result-band"]`); S1 may move it into `ui.css` and drop the override.
- B4: DESIGN.md:777 says the tab bar wraps when text is enlarged; it now stays on one row. `tests/e2e/mobile-audit-fixes.spec.ts` was updated to match.
- C1: the search tabs use `min-height: 44px !important` in vocabulary.css, because ui.css's segmented rule outranks anything this file may write.
- Select lists in other files (MaterialToolbar, settings, review, tutor) still use item-aligned placement and can reach the bottom bar; `components/ui/select.tsx` defaults to it and is registry-locked (G1).
- E5 scroll cue: the trail and constellation fade at their scroll edges (mask). Express Grammar's hard-coded Back (ExpressWorldGrammar.tsx, G2) is unchanged.

> The one-off `probe*.mjs` scripts named above were removed after the numbers were recorded; `harness.mjs`, `seed.mjs`, `shots.mjs` and the worst-case scripts remain.
