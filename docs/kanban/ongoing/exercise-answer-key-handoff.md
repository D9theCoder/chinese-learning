# Exercise answer-key authoring handoff

Research and import date: 2026-10-18. Status: 22 source-backed exercises imported;
the remaining records retain their ungraded, self-rated, or unavailable behavior.
This document also defines extraction rules for future supplied material.

Related documents:

- [Exercise scoring and speaking handoff](exercise-feature-handoff.md) — original
  investigation and 0–100 design.
- [Importing HSK content](../reference/importing-hsk-content.md) — canonical corpus rules and
  the scoring field contract.
- [Implementation status](../reference/implementation-status.md) — what shipped and what was
  verified.

## 1. TL;DR

The supplied private `answer_key.pdf` unlocks **22 of 94 exercise-section
records** across chapters 1–15. Chapter 16 is excluded. The existing client-side
pipeline now consumes 140 stable item records and 166 scoring units: 100 exact
items, 58 blanks, and eight table cells. Fourteen exercises use `exact_items`,
seven use `multi_blank`, and one uses `table`.

The 72 unkeyed exercise-section records and all 31 phonetics records are
unchanged. Missing source audio/images, incomplete or unreadable pinyin, absent
ordering tokens and original statements, open-ended examples, and source
conflicts remain explicit blockers. In particular, `l09-ex04` stays wholly
unkeyed because its second reference answer is struck through without a
replacement.

Numbered frames with visibly marked answer spans were transcribed from the
answer key itself. Unprinted word banks and other missing exercise structure
were not invented. Lesson 5's unnumbered Hanzi cloze uses stable positional IDs;
its UI sequence is editorial, not claimed printed numbering.

Every exercise and phonetics record has a disposition in the
[lesson evidence ledgers](../../evidence/answer-keys/README.md). They record the
PDF hash, key-page locations, references retained for unkeyed exercises, and
remaining blockers. Review is AI visual transcription, not owner/human sign-off;
the key lacks a title page independently establishing its exact edition.

Further imports require the missing source material and review described below.
The source-key batch does not authorize derived answers, missing audio/images,
or correctness grading of open personal responses.

## 2. What the code expects

Source of truth: `lib/exercises/types.ts`, `lib/exercises/scoring.ts`,
`scripts/validate_corpus.py`, and the scoring contract in
[importing-hsk-content.md](../reference/importing-hsk-content.md#other-section-types-assets-and-english-aids).

Exercise level:

| Field | Values | Notes |
| --- | --- | --- |
| `scoring.mode` | `exact_items`, `multi_blank`, `matching`, `ordering`, `table`, `transcript_match`, `self_rated`, `none` | Required for scoring |
| `scoring.pinyin` | `strict`, `toneless` | Only for typed pinyin answers; omit for Hanzi |
| `answer_provenance` | `source`, `owner_authored`, `derived` | Required whenever `scoring` exists |
| `answer_status` | `provided`, `not_provided` | `provided` requires non-empty answers |

Item level:

| Field | Shape | Used by |
| --- | --- | --- |
| `id` | Stable `...-iNN` | All itemized modes |
| `number` | Printed item number | Display and ordering |
| `prompt_zh`, `prompt_pinyin`, `prompt_en` | Printed text only | Item UI |
| `answers` | `["accepted", "alternatives"]` | `exact_items`, `matching`, `transcript_match` |
| `blanks` | `[["blank 1 accepted"], ["blank 2 accepted"]]` | `multi_blank` |
| `tokens` | `["我", "学习", "汉语"]` displayed order | `ordering` |
| `answer_orders` | `[["我", "学习", "汉语"]]` accepted orders | `ordering` |
| `explanation_en` | Editorial or printed explanation | Shown only after checking |

Table level: keep existing `table_columns` and `rows`. Add `answers` to each row,
keyed by the row's cell key (`country`, `person`, `language`, …). Only blank
cells may carry answers.

Rules enforced by the validator:

- A scorable exercise with no non-empty answers is rejected.
- A non-table scorable exercise with no `items` is rejected.
- Duplicate item IDs are rejected.
- `scoring` without `answer_provenance` is rejected.
- `answer_status: "provided"` without answers is rejected.
- Table answers on prefilled or nonexistent cells are rejected.
- `writing` and `other` cannot use a correctness score.
- Ordering items need both `tokens` and `answer_orders`.
- Every item in `exact_items`, `matching`, `multi_blank`, or
  `transcript_match` needs its own answers/blanks.

Scoring is deterministic and client-side. Accepted strings are shipped to the
browser; the corpus is private, and offline practice must not depend on a
server round trip.

## 3. Owner decisions before extraction

Record these in the PR or an evidence note:

1. **Key source.** Is there a printed answer-key section, an instructor key, or
   only owner knowledge?
2. **Provenance mapping.**
   - `source` — transcribed from a printed/issued key. Keep page evidence.
   - `owner_authored` — supplied by the owner or a teacher.
   - `derived` — computed from grammar or the exercise prompt. Requires review
     and must never be presented as a textbook key.
3. **Scorable scope.** Which types are in scope for the first batch? Recommended
   first batch: `fill_in_the_blank`, `matching`, `table_completion`,
   `sentence_rearrangement`, and written pinyin drills.
4. **Review owner.** Who signs off `derived` and `owner_authored` keys?
5. **Speaking.** `transcript_match` scores words only; it never scores tones or
   pronunciation.
6. **Audio/images.** Keys do not unlock listening without licensed audio or
   image-dependent tasks without images.
7. **Retain or hide.** Scores are personal practice; they do not complete
   sections, enroll review cards, or change handwriting progress.

## 4. Scope matrix

| Exercise state | Key can unlock scoring? | Remaining blocker |
| --- | --- | --- |
| Itemized, prompts transcribed | Yes | Keys only |
| Prompt-only, key lists answers by number | Only after transcription | Item prompts and blank positions |
| Listening (`听…`) | No | Mounted source audio; curation withholds them |
| Image-dependent (`看图…`) | No | Supplied images |
| Writing / `other` | Never a correctness score | Stays self-rated |
| Open rewriting / sentence completion | Only with an exhaustive accepted set | Every acceptable variant |
| Speaking | Content match only | Optional on-device recognition; self-rating fallback |

## 5. Authoring workflow

### Phase A — inventory and decisions

- List every exercise with `id`, `number`, `exercise_type`, current `items`, and
  whether a key exists.
- Split records into: ready to key, needs transcription, needs audio/images,
  self-rated only.
- Record provenance and review ownership.

### Phase B — transcribe structure

For prompt-only records, add the printed question content before adding keys:

- `items[].id` — `dc2-ec1-lNN-exMM-iNN`, stable forever.
- `items[].number` — printed numbering.
- `items[].prompt_zh` — printed prompt only.
- `items[].prompt_pinyin` — only when printed.
- Table records keep `table_columns` and `rows` exactly as printed.

Do not invent missing content. If the PDF is unreadable at a position, leave the
record `not_provided` and flag it.

### Phase C — attach keys

Add `scoring`, `answer_provenance`, `answer_status: "provided"`, and the
mode-specific fields. Use accepted alternatives only when they are genuinely
equivalent for the exercise.

### Phase D — validate

```bash
npm run corpus:check
python3 tests/test_lookup.py
npm test
npm run typecheck
npm run lint
npm run build
```

`corpus:check` is the gate. Fix every reported error; do not relax the validator
to admit incomplete keys.

### Phase E — spot-check in the browser

For one lesson per exercise type:

- Learning view shows the exercise as core or optional as intended.
- Per-item inputs match the printed numbering.
- Check answers returns the expected points and reveals accepted answers only
  after checking.
- Save attempt, reload, export, and restore preserve per-item results.
- Source view still shows canonical text and order with no keys visible before
  checking.

### Phase F — evidence and status

Record per-exercise evidence (PDF page/crop, provenance, reviewer, unresolved
items) under `docs/evidence/answer-keys/`. Update
[implementation-status.md](../reference/implementation-status.md) with what was authored and
what remains unkeyed.

## 6. AI-agent extraction guide

This section is written for an AI agent working under owner supervision. The
agent extracts and structures keys; it does not decide policy.

### 6.1 Preconditions and file handling

- The owner supplies the PDF at a private path outside the repository, for
  example `<private-path>/dc2-ec1.pdf`. Never commit the PDF, page images, or
  extracted answer-key scans unless the owner explicitly authorizes it.
- Confirm the source: title, book ID (`dc2-ec1`), edition, and the printed page
  range containing the key. Record these in the evidence note.
- If the PDF is absent, stop and report the missing prerequisite. Do not
  reconstruct keys from memory or from the prompts alone.
- Reading tools:
  - Text PDFs: extract a page range as text first (the harness `read` tool accepts
    `file.pdf:<page>`; `pdftotext -layout -f N -l N` is equivalent).
  - Scans, tables, and tone marks: render pages at 300 DPI
    (`pdftoppm -r 300 -png -f N -l N`) and read the images. Never transcribe
    pinyin from a low-resolution render.
- Work page by page and keep the PDF open only as long as needed. Do not upload
  it to external services.

### 6.2 Source precedence

1. **Printed answer key** from the owner's PDF or instructor material.
2. **Printed exercise prompt** (determines blanks, numbering, options, tokens).
3. **Grammar-derived answer** — allowed only with `answer_provenance:
   "derived"`, a reviewer, and an explicit note. Never label it `source`.
4. **Owner instruction** — `owner_authored`.

If two sources disagree, stop and record the conflict. Do not pick silently.

### 6.3 Extraction procedure

For each exercise:

1. **Locate the exercise.** Match the canonical ID and printed exercise number.
   Confirm the prompt text matches the corpus record.
2. **Read the prompt structure.** Count blanks, items, table cells, matching
   pairs, or ordering tokens from the printed exercise, not from the key.
3. **Read the key.** Transcribe answers in the order the exercise expects. Keep
   printed Hanzi and printed pinyin exactly (NFC; simplified/traditional as
   printed).
4. **Align.** For fill-in items, align answers to blanks by printed number or
   blank order. For tables, align by row and column header. For matching, align
   each left item to its right pair. For ordering, capture both the displayed
   tokens and the correct order.
5. **Normalize only as documented.** Do not rewrite Hanzi, convert script,
   translate, or add explanations. Pinyin normalization happens at scoring time;
   store the printed form plus genuinely equivalent alternatives.
6. **Record evidence.** For each exercise note the PDF page, printed page, crop
   or region description, provenance, confidence, and any unresolved item.
7. **Emit a patch.** Produce the exercise JSON fragment, not a whole-book rewrite.
   Never rename existing IDs or reorder sections.

### 6.4 Mode templates

Exact items (options, short answers, written pinyin):

```json
{
  "id": "dc2-ec1-l04-ex02",
  "exercise_type": "fill_in_the_blank",
  "answer_status": "provided",
  "answer_provenance": "source",
  "scoring": { "mode": "exact_items", "pinyin": "toneless" },
  "items": [
    {
      "id": "dc2-ec1-l04-ex02-i01",
      "number": 1,
      "prompt_zh": "我学习汉语，你（ ）？",
      "prompt_pinyin": "Wǒ xuéxí Hànyǔ, nǐ ( )?",
      "answers": ["呢"]
    }
  ]
}
```

Multiple blanks in one item:

```json
{
  "scoring": { "mode": "multi_blank", "pinyin": "strict" },
  "items": [
    {
      "id": "dc2-ec1-l09-ex04-i01",
      "number": 1,
      "prompt_zh": "我（ ）汉语，你（ ）？",
      "blanks": [["学"], ["呢"]]
    }
  ]
}
```

Matching (accepted answers must match one of the option strings):

```json
{
  "scoring": { "mode": "matching" },
  "options": ["吗 ma", "呢 ne", "什么 shénme"],
  "items": [
    { "id": "dc2-ec1-lNN-exMM-i01", "number": 1, "prompt_zh": "…", "answers": ["呢 ne"] }
  ]
}
```

Ordering:

```json
{
  "scoring": { "mode": "ordering" },
  "items": [
    {
      "id": "dc2-ec1-l09-ex06-i01",
      "number": 1,
      "tokens": ["汉语", "我", "学习"],
      "answer_orders": [["我", "学习", "汉语"]]
    }
  ]
}
```

Table:

```json
{
  "scoring": { "mode": "table" },
  "table_columns": ["国家 Country", "人 Person", "语言 Language"],
  "rows": [
    { "country": null, "person": "中国人", "language": null,
      "answers": { "country": ["中国"], "language": ["汉语"] } }
  ]
}
```

Speaking (content match only):

```json
{
  "exercise_type": "speaking",
  "scoring": { "mode": "transcript_match" },
  "items": [
    { "id": "dc2-ec1-lNN-exMM-i01", "number": 1, "answers": ["我学习汉语"] }
  ]
}
```

Never add a correctness score to `writing` or `other`.

### 6.5 OCR and transcription pitfalls

- **Blank markers.** Parentheses, underscores, table cells, and underlined
  spaces all mean "blank"; capture their count and order.
- **Pinyin tone marks.** Re-render at higher DPI rather than guessing. Distinguish
  `ā á ǎ à`, `ē é ě è`, `ī í ǐ ì`, `ō ó ǒ ò`, `ū ú ǔ ù`, `ǖ ǘ ǚ ǜ`. The
  scoring engine accepts numeric tones as equivalents, but the stored prompt
  should keep the printed form.
- **Common character confusions.** 吗/妈/马, 呢/泥, 那/哪, 他/她/它, 的/得/地,
  在/再, 做/作. Verify against the prompt context; never auto-correct silently.
- **`ü` versus `u`.** They are different syllables and are not interchangeable
  in toneless mode either.
- **Simplified/traditional.** Keep as printed. Do not convert.
- **Multiple answers.** Only add alternatives that the key genuinely lists or
  that are identical after documented normalization. Never invent variants.
- **Explanations.** `explanation_en` is displayed after checking. Add it only
  when printed or when clearly marked as an editorial aid in the evidence note.
- **Numbering drift.** If the corpus `number` and the printed number disagree,
  stop; report both and let the owner decide.

### 6.6 Uncertainty and provenance

Use a review ledger per lesson, for example
`docs/evidence/answer-keys/l04.md`, with one row per exercise:

| Field | Meaning |
| --- | --- |
| `exerciseId` | Canonical ID |
| `pdfPage`, `printedPage` | Evidence location |
| `provenance` | `source`, `owner_authored`, `derived` |
| `confidence` | `high`, `needs_review`, `unreadable` |
| `reviewer` | Owner/teacher sign-off |
| `notes` | Conflicts, missing prompts, ambiguous blanks |

Rules:

- `unreadable` means leave the exercise `not_provided`.
- `derived` keys require reviewer sign-off before they ship.
- Never upgrade `derived` or `owner_authored` to `source` without documentary
  evidence.

### 6.7 What agents must never do

- Invent, extrapolate, or "best guess" a key. Leave it unkeyed and flag it.
- Transcribe from memory, other editions, or a different textbook.
- Rename exercise/item IDs, reorder sections, or edit unrelated source text.
- Convert simplified/traditional, translate, or add pinyin that is not printed.
- Mark a derived answer as `source`.
- Add correctness scoring to writing, `other`, or open composition.
- Score listening without mounted audio or image tasks without images.
- Use an LLM to judge free rewriting/sentence completion at runtime; the engine
  is exact-match only.
- Commit the private PDF or its page images without explicit owner approval.
- Relax the validator or delete a failing check to make content pass.

### 6.8 Output artifacts

For each lesson, hand back:

1. A JSON patch or edited `books/dc2-ec1/lessons/lNN.json` containing only the
   intended exercise changes.
2. The review ledger with evidence and unresolved items.
3. A short report: exercises keyed, exercises deferred, conflicts, and commands
   run with results.

## 7. Acceptance gates

- Every scorable exercise has non-empty answers for every scored item.
- Every item and table answer maps to a real blank/cell.
- `answer_provenance` is present and truthful.
- Item IDs are stable and unique; existing IDs unchanged.
- `npm run corpus:check` passes with zero errors.
- `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build` pass.
- Browser spot-check confirms per-item inputs, check/score, save, reload, and
  export/restore.
- Source view shows no key before submission.
- Unkeyed, listening-without-audio, image-dependent, and writing/other records
  keep their ungraded or self-rated behavior.

## 8. Definition of done

Answer-key authoring is done when the owner-approved scorable scope validates
cleanly, every key has provenance and evidence, derived keys are reviewed, and
the remaining records are explicitly documented as unkeyed, self-rated,
audio-dependent, image-dependent, or awaiting transcription.

## 9. Open decisions

1. Which answer-key pages exist in the PDF, and are they authoritative?
2. Is `derived` allowed for any exercise, and who reviews it?
3. Are multiple accepted strings exhaustive enough for rewriting/completion,
   or should those stay self-rated?
4. Are source explanations translated by the app, or kept as printed?
5. Which listening/image assets are licensed for mounting?
6. Should scores ever be visible outside the exercise? (Current policy: no.)

## 10. References

- `lib/exercises/types.ts` — reader and normalization of the scoring contract.
- `lib/exercises/scoring.ts` — deterministic evaluators and score bounds.
- `components/exercises/ExerciseRunner.tsx` — per-type dispatch and fallback.
- `components/exercises/ScoredExercise.tsx` — item controls, feedback, save.
- `components/exercises/SpeakingExercise.tsx` — transcript match and self-rating.
- `lib/storage/db.client.ts`, `lib/storage/export-import.ts` — attempt and
  backup contracts.
- `scripts/validate_corpus.py` — authoring gate.
- `tests/unit/exercise-scoring.test.ts`, `tests/components/exercise-runner.test.tsx`,
  `tests/test_lookup.py` — behavior and validator coverage.
