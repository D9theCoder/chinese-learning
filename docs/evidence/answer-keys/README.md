# Source answer-key import — 2026-10-18

## Source and review limits

- Owner-supplied private `answer_key.pdf`: 16 physical pages, SHA-256
  `9f2aff1bb992c24045d04f399e2a9263e6a72e4d4d9e224f5a5750c62aa6f9f6`.
- Physical and printed key-page numbers agree, 1–16. Lesson 15 continues on
  page 16; content below the lesson 16 heading is excluded.
- The running header identifies *Elementary Comprehensive Course I*. The key
  has no title page independently establishing the edition. The owner supplied
  it for `dc2-ec1`; lesson headings and exercise numbering were compared with
  the canonical corpus. Existing source discrepancies remain recorded.
- Review is **AI visual transcription**, checked against local 300-DPI renders;
  no owner, teacher, or human sign-off is claimed. Corrupt text-layer pinyin was
  not reconstructed from dictionaries or grammar rules.
- The private PDF and page renders are not part of this implementation commit.

## Imported coverage

| Lesson | Keyed / exercise records | Scoring units | Evidence |
| --- | ---: | ---: | --- |
| 1 | 1 / 1 | 4 | [Lesson 1](l01.md) |
| 2 | 1 / 4 | 4 | [Lesson 2](l02.md) |
| 3 | 1 / 4 | 5 | [Lesson 3](l03.md) |
| 4 | 3 / 8 | 24 | [Lesson 4](l04.md) |
| 5 | 1 / 5 | 5 | [Lesson 5](l05.md) |
| 6 | 0 / 6 | 0 | [Lesson 6](l06.md) |
| 7 | 3 / 7 | 14 | [Lesson 7](l07.md) |
| 8 | 2 / 7 | 19 | [Lesson 8](l08.md) |
| 9 | 1 / 7 | 8 | [Lesson 9](l09.md) |
| 10 | 1 / 8 | 5 | [Lesson 10](l10.md) |
| 11 | 1 / 8 | 8 | [Lesson 11](l11.md) |
| 12 | 2 / 7 | 20 | [Lesson 12](l12.md) |
| 13 | 1 / 7 | 10 | [Lesson 13](l13.md) |
| 14 | 1 / 8 | 7 | [Lesson 14](l14.md) |
| 15 | 3 / 7 | 33 | [Lesson 15](l15.md) |
| **Total** | **22 / 94** | **166** | All lesson records inventoried |

The batch has 140 explicit, stable item records. Fourteen exercises use
`exact_items` (100 items), seven use `multi_blank` (58 blanks), and one uses
`table` (eight blank cells). All imported keys have `answer_provenance: "source"`.
The 72 unkeyed exercise records and all 31 phonetics records remain unchanged.
The ledgers retain supplied reference answers even when they cannot enable scoring.

## Source-preservation decisions

- Existing exercise IDs, section order, source text, printed pinyin, nulls, and
  source metadata stay intact. Dialogue items gain composed display text and
  pinyin from their existing lines/turns; the original nested records remain.
- Where the key itself supplies a complete numbered sentence and explicitly
  parenthesized or underlined answer spans, those spans become typed blanks.
  This is key-page transcription, not a claim to have recovered the missing
  student exercise pages or word banks.
- Lesson 5's unnumbered Hanzi cloze keeps printed reading order with stable
  positional item IDs. Its UI numbering is editorial sequence, not printed numbering.
- Lesson 4's choice keys map bare printed Hanzi to the exact existing
  Hanzi/pinyin option label emitted by the select. No pinyin was generated.
- The prefilled table example remains visible and unscored. Every real blank
  requires accepted answers; keys on prefilled or nonexistent cells are rejected.
- Source-underlined spans determine multi-blank boundaries: lesson 8 dialogue
  item 3 has two blanks; lesson 15 cloze item 5 has four separate place blanks,
  not one blank with three alternatives.
- The printed `不` remains outside lesson 15 auxiliary-verb blanks. Item 5
  accepts the literal printed span alternatives `可以` and `能`; no missing
  negative prefix is inferred. Lesson 9's printed hour remains `八点`.

## Explicit remaining blockers

- Listening has no supplied source audio; image/map tasks lack the required
  assets. Keys do not make either task independently usable.
- Matching/pinyin keys are absent, incomplete, or unreadable. Phonetics remain
  read-only; anonymous exercise records receive no invented canonical IDs.
- Ordering answers do not establish missing scrambled tokens. Transformed
  questions do not establish missing original statements. Those prompts remain absent.
- Open collocations, actual-situation answers, sentence creation, personal
  speaking/writing, and non-exhaustive rewriting/dialogue examples stay
  ungraded or self-rated. No derived keys were authorized.
- Lesson 9 dialogue `dc2-ec1-l09-ex04` stays wholly unkeyed: item 2's
  `九点开门。` is visibly struck through without a replacement. Valid-looking
  neighboring items were not isolated to bypass that conflict.
- Lesson 6 phonetics item 6 has identical canonical A/B options despite the
  key selecting B. Lesson 3 has a recorded prompt/glyph discrepancy. Neither
  source was silently corrected.

## Consumer behavior

Saved scored attempts restore their stored score, responses, and per-item
results on reload, rather than silently rescoring. A different corpus/evaluator
revision retains the historical score without attaching old correctness to
current inputs. Editing or retaking starts a new draft and preserves the
submitted row. Source item numbers appear beside the input labels.

Scoring never marks a section studied, enrolls review cards, or changes writing
progress. Keys are intentionally shipped to the private client for deterministic
scoring, but accepted-answer feedback is not rendered before submission.

## Verification

| Gate | Observed result |
| --- | --- |
| `npm run express:build` | Passed; catalog regenerated from the imported source |
| `npm run corpus:check` | Passed, zero errors/warnings; all three search indexes match |
| `python3 tests/test_lookup.py` | 16 passed |
| `npm test` | 251 passed across 34 files |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed after browser artifacts finished writing |
| `npm run build` | Production webpack build passed |
| `PLAYWRIGHT_PORT=3101 npm run test:e2e` | All 46 API/mobile-Chromium checks passed |

A throwaway smoke ran the actual parser and evaluator against every imported
definition: complete accepted responses scored 100, empty responses scored zero,
and one incorrect response prevented 100. Choice answers were selectable, and
source-display projections omitted answer fields. Comparison with the original
JSON confirmed existing scalar values, arrays, IDs, source text/pinyin/nulls,
unkeyed exercises, and phonetics were preserved; only keyed status transitions
and additive key/display fields changed.

Production Chromium exercised dropdown fill-ins and the table/dialogue tasks
in lesson 4, plus the typed Hanzi cloze in lesson 5. Checks covered hidden
pre-submission feedback, partial/full scores, submission, reload, item numbering,
and retained printed pinyin. The Settings button produced a real JSON download.
After removing only the managed smoke browser's exercise attempts, its restore
preview reported five additions; restoring reproduced all five exported rows
exactly, including three completed scored attempts and their per-item results.
All three scores reappeared after navigation/reload. The Hanzi cloze was also
saved and reloaded successfully.

Phone (390×844) and desktop (1440×1000) inspection retained the established
controls and showed no horizontal page overflow. The scored lesson-4 section
remained unstudied until its explicit study action; scores did not enroll review.
Original source retained unkeyed records and did not expose feedback before an
attempt was checked.

The initial browser run exposed an ambiguous optional-writing selector and the
existing synthetic handwriting failures. The selector now targets its actual
exercise. Touch helpers wait for real voice discovery before capturing canvas
coordinates: its delayed unavailable notice can shift the surface mid-stroke.
No handwritten geometry, scoring tolerance, or production writing code changed.
Speculative frame-pacing/transform experiments were removed. The complete final
browser run passed, including interruption and touch-quiz cases.

LSP diagnostics were unavailable: no Python server was configured, and the
TypeScript diagnostic requests aborted. Compiler, lint, Python, corpus, build,
and browser gates above did run. Physical-device handwriting, microphone/local
recognition, WebKit, deployment, and installed-PWA acceptance were not exercised.
Temporary PDF renders, extraction ledgers, diagnostic scripts/bundles, and smoke
backups were removed; the durable evidence is the per-lesson ledger set.

