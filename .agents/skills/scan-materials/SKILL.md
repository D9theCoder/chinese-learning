---
name: scan-materials
description: Read the PDF of a Chinese textbook (scanned or digital) and transcribe it, source-faithfully, into this repository's corpus JSON (books/<book-id>/book.json, lessons/lNN.json, appendices). Use when the user supplies a book or course PDF, or page images, and asks to scan, extract, import, transcribe or convert its lessons, vocabulary, texts, grammar notes, exercises or writing sections into the app's JSON format. Not for editing learner records, app-added English aids, or Express story content.
---

# scan-materials

Turn a textbook PDF into the corpus JSON this app already reads. The format,
schemas, IDs and validators exist; this skill is the procedure for filling them
from a PDF without inventing anything.

Everything here is **transcription, not authorship**. The corpus is a
source-faithful record. A missing pinyin, translation or answer stays `null`
(or absent) and is flagged; it is never filled in from memory or "common
sense".

## Hard rules

1. **Faithful to the page.** Copy printed Hanzi, printed pinyin (tone marks as
   printed), punctuation, numbering, section order and repeated sections.
   Never convert simplified/traditional, translate, re-segment, or "correct" a
   typo. Record suspected printing errors in `verification.issues` and leave the
   text as printed; corrections are a separate, explicit task.
2. **Never invent content.** No generated pinyin, translations, answers, audio
   paths, page numbers or IDs-for-existing-things. If you cannot read it, set
   `verification.status` to `needs_review` and say why in `issues`.
3. **Private source.** The PDF and every rendered page image stay outside the
   repository (use a temp or private directory). Never commit them, upload them
   to external services, or paste long source passages into reports. Corpus JSON
   lives outside `public/`.
4. **Rights.** Ask the user to confirm they may use and host this book before
   writing files. Record what they say in `copyright_licensing`; do not assert
   rights yourself. Default `commercial_use_permitted` to `false`.
5. **Partial coverage stays partial.** Register only lessons and appendices that
   are actually in the supplied PDF; describe what is missing in
   `coverage_status.notes`.
6. **Never weaken a check** (schemas, validators, tests) to make content pass.
   Fix the content, or stop and report the schema limit.
7. **Do not touch** `books/dc2-ec1/**` (the existing source), learner-record
   code, or generated files by hand. `generated/*` and `reports/validation-report.json`
   are outputs of scripts.

## What to ask the user first

Collect these before extracting; ask once, together:

- Absolute path to the PDF (outside the repo) and, if known, its edition.
- A **book id**: lowercase letters, digits, hyphens (e.g. `hsk2-course`). It
  prefixes every ID and is permanent.
- Which lessons/pages to cover now (a first lesson is a good pilot).
- Rights confirmation and the intended hosting (private or public).
- Whether answer keys exist in the book (usually at the back) and may be used.

Check that `books/<book-id>/` does not already exist. If it does, you are
**adding or fixing lessons**, not creating a book: read what is there first.

## Workflow

Work in phases and report after each. Keep a **review ledger** (a markdown
note outside the repo, or in the user's chosen evidence folder) listing every
doubt, with PDF page, printed page and what you saw.

### Phase 0: Preflight

```bash
python3 .agents/skills/scan-materials/scripts/probe_pdf.py /abs/path/book.pdf
```

It reports the SHA-256, physical page count, per-page text-layer coverage and
which tools are available. Decide the reading mode:

- **Text layer present** (most pages have text): extract text per page with
  `pdftotext -layout -f N -l N`, but still look at a rendered image for pinyin
  tone marks, tables, blanks and layout. Text layers often mangle these.
- **Scan / no text layer**: render pages and read the images.

Render pages (300 DPI minimum; never read tone marks from a small render):

```bash
python3 .agents/skills/scan-materials/scripts/probe_pdf.py /abs/path/book.pdf \
  --render 4-11 --dpi 300 --out /tmp/book-pages
```

Then view the PNGs with your image-reading ability, one page at a time. See
[references/extraction-playbook.md](references/extraction-playbook.md).

Page numbers are the book's own: each `pdf_page` must lie within that book's
`physical_page_count`. Lesson numbers run 1 to 99 (ids and files use two digits).
If a book needs more than that, **stop and tell the user**; never renumber or
split a book to fit.

### Phase 1: Inventory (no content yet)

From the contents pages and a skim of every page, work out and show the user:

- front matter pages, and the **printed-page mapping** (`printed = pdf - offset`;
  verify it on several pages, and note where it breaks, e.g. a plate or an
  unnumbered page);
- every lesson: number, Chinese and English title, first and last PDF page;
- appendices, answer keys, indexes, missing pages, audio track markers, images;
- what is *planned* in the table of contents versus *present* in the PDF.

Get the user's confirmation of the lesson/page table before writing files.

### Phase 2: Scaffold the book

Write a small plan JSON (template in
[references/corpus-format.md](references/corpus-format.md#scaffold-plan)) and run:

```bash
python3 .agents/skills/scan-materials/scripts/scaffold_book.py plan.json --pdf /abs/path/book.pdf
```

It creates `books/<book-id>/book.json`, empty `lessons/lNN.json` envelopes and
appendix stubs, filling the hash and page count from the PDF. It does **not**
register the book in `manifest.json` (that makes Express discover it); do that
last, and only with the user's go-ahead.

### Phase 3: Transcribe lesson by lesson

For each lesson, read its pages in order and add `sections` to
`books/<book-id>/lessons/lNN.json` in printed order. One printed block is one
section; repeated section types are normal. For every section, choose the type
and content shape from
[references/corpus-format.md](references/corpus-format.md): `phonetics`,
`vocabulary`, `text`, `grammar`, `exercise`, `character_writing`,
`classroom_activity`, `summary`, `other`.

Per record:

- Stable IDs, written once and never reused: section `…-l04-s03`, word
  `…-l04-v001`, text line `…-l04-t001`, comprehension question `…-q01`, grammar
  point `…-g01`, example `…-ge01`, exercise `…-ex01`, item `…-ex01-i01`,
  expression `…-exp01`.
- `source` = `{source_id: "<book-id>-pdf", pdf_page, printed_page}` for the page
  the record is on (records may override the section page).
- `verification`: `status` `machine_checked` when you read it carefully but a
  human has not; `needs_review` for anything uncertain; **never** `human_verified`
  (only the owner sets that). `source_origin: "textbook"`.
- Pinyin absent in the source: `null`. English absent: `null` or omit. Do not
  use empty strings to dodge tooling.
- Answer keys: only attach when the key is printed and the user allowed it;
  otherwise `answer: null`, `answer_status: "not_provided"`. See the answer-key
  rules in [references/extraction-playbook.md](references/extraction-playbook.md#exercises-and-answer-keys).

Validate **after each lesson**, not at the end:

```bash
python3 .agents/skills/scan-materials/scripts/check_book.py --book <book-id>
```

Fix errors; read warnings. Then set the lesson's `extraction.status` to
`in_progress` while working and `completed` when the whole lesson is transcribed
(`verified` is for the owner), with `method` (for example
`ai_transcription_from_rendered_pages`) and `extracted_date`.

### Phase 4: Appendices

For each appendix file `books/<book-id>/appendices/<slug>.json`, follow the
appendix envelope in `references/corpus-format.md`. Mark `completeness`
`partial` when the PDF cuts it off.

### Phase 5: Register and build (needs the user's go-ahead)

Only after every extracted lesson validates and the user agrees to expose the
book:

1. Add the book reference to `manifest.json` (`books[]`: `id`, `title`,
   `path`, `lesson_count`, `coverage`).
2. Follow [references/after-extraction.md](references/after-extraction.md):
   the repo's index builder and validator discover every manifest book, so
   register first, then run `python3 scripts/build_indexes.py .`,
   `python3 scripts/validate_corpus.py .` and `npm run express:build`. The last
   one is required: the Express catalog is pinned to a hash of the manifest,
   books, schemas and indexes, so any corpus change fails the app until it is
   rebuilt. The app's reader, progress IDs,
   backups and writing pages are still `dc2-ec1`-only
   (`docs/kanban/reference/importing-hsk-content.md` §8); say so in the report.
3. Planets and grammar categories (`lib/express/world/planets.json`,
   `grammar.json`) are curation, not extraction; do not change them without the
   user asking.

### Phase 6: Report

Give the user: files written, lessons/sections/words/points counted, what was
skipped and why, every `needs_review` item with page references, the
`check_book.py` output, and the open app compatibility work. State plainly that
structural validation does not prove transcription accuracy, and that a person
must review the pages.

## Reference files

- [references/corpus-format.md](references/corpus-format.md): book, lesson,
  section and appendix shapes with copy-ready templates, ID conventions, nulls.
- [references/extraction-playbook.md](references/extraction-playbook.md):
  reading pages, OCR pitfalls, uncertainty, exercises and answer keys, the
  review ledger.
- [references/after-extraction.md](references/after-extraction.md): registering
  the book, regenerating outputs, compatibility caveats, review checklist.

Repo documents this skill builds on (read when the references are not enough):
`docs/kanban/reference/importing-hsk-content.md`,
`docs/kanban/completed/exercise-answer-key-handoff.md` (§5 to §6),
`schemas/*.schema.json`, and `books/dc2-ec1/lessons/l04.json` as the model of a
complete lesson.

## Scripts

All use only the Python standard library, plus `jsonschema` (already required by
this repo) in `check_book.py`. Run them from the repository root.

| Script | Purpose |
| --- | --- |
| `scripts/probe_pdf.py` | Hash, page count, text-layer coverage, render pages to PNG |
| `scripts/scaffold_book.py` | Create `book.json`, lesson envelopes, appendix stubs from a plan |
| `scripts/check_book.py` | Validate one book: schemas, IDs, ordering, page bounds, content shapes, exercise scoring |
