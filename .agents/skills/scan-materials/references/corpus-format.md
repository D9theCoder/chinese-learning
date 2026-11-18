# Corpus format

Authoritative sources, in order: `schemas/*.schema.json`, the validator
`scripts/validate_corpus.py`, then the existing book `books/dc2-ec1/`. When this
note and the schemas disagree, the schemas win. Copy shapes from real records in
`books/dc2-ec1/lessons/l04.json` (a complete lesson) rather than from memory.

## Layout

```
books/<book-id>/
  book.json
  lessons/l01.json … l30.json      (two-digit lesson number)
  appendices/<slug>.json
manifest.json                      books[] registry (edit last, with approval)
generated/*.json                   derived indexes; never edit by hand
```

Lesson numbers run 1 to 99 (two-digit `lNN`); each `pdf_page` must be within the
book's own `physical_page_count`. Text is
Unicode NFC. Files are UTF-8 JSON, two-space indent, `ensure_ascii=False`.

## Scaffold plan

Input for `scripts/scaffold_book.py`:

```json
{
  "book_id": "hsk2-course",
  "title": { "zh": "汉语教程 2", "en": "Chinese Course 2", "pinyin": "Hànyǔ Jiàochéng 2" },
  "edition": "1st Edition",
  "course_name": "Elementary Course 2",
  "pdf_offset": 3,
  "front_matter_pages": [1, 2, 3],
  "planned_lessons_in_toc": 20,
  "coverage_notes": "PDF contains Lessons 1-3 only.",
  "lessons": [
    { "number": 1, "title": { "zh": "你好", "en": "Hello" }, "pdf_start": 4, "pdf_end": 11 }
  ],
  "appendices": [
    { "slug": "word-list", "title": { "zh": "词汇表", "en": "Word list" },
      "pdf_start": 170, "pdf_end": 172, "appendix_type": "vocabulary_list", "completeness": "complete" }
  ],
  "copyright": {
    "status": "unverified",
    "notice": "Who owns the book, as the owner stated it.",
    "commercial_use_permitted": false,
    "distribution_policy": "Private use only."
  }
}
```

`pdf_offset` means `printed_page = pdf_page - pdf_offset`. Add `printed_start` or
`printed_end` to a lesson when the printed numbers do not follow the offset.
`title.en` may be an empty string only when the book has no English; `zh` is
required. Ask the owner for anything you cannot read off the title page.

## Envelopes

### book.json

Required: `schema_version` ("1.0.0"), `id`, `title{zh,en}`, `edition`,
`course_name`, `source_pdf{filename, physical_page_count, sha256}`,
`physical_page_count`, `languages`, `printed_page_mapping{formula,
first_printed_page_pdf, last_printed_page_pdf, front_matter_pages}`,
`coverage_status{total_planned_lessons_in_toc, present_lessons_count,
present_lesson_ids, notes}`, `lessons[]`, `appendices[]`,
`copyright_licensing{status, notice, commercial_use_permitted,
distribution_policy}`.

Every lesson entry: `lesson_number`, `id`, `file`, `title{zh,en}`,
`pdf_page_start/end`, `printed_page_start/end`. Appendix entries add
`completeness` (`complete` or `partial`).

### lessons/lNN.json

```json
{
  "schema_version": "1.0.0",
  "id": "<book>-l04",
  "book_id": "<book>",
  "lesson_number": 4,
  "title": { "zh": "你学习法语吗", "en": "Do You Study French", "pinyin": "Nǐ xuéxí Fǎyǔ ma" },
  "source": { "source_id": "<book>-pdf", "pdf_page_start": 30, "pdf_page_end": 41,
              "printed_page_start": 27, "printed_page_end": 38 },
  "extraction": { "status": "in_progress", "method": "ai_transcription_from_rendered_pages",
                  "extracted_date": "YYYY-MM-DD" },
  "sections": []
}
```

`extraction.status`: `in_progress`, `completed`, or `verified` (owner only).

### A section

```json
{
  "id": "<book>-l04-s03",
  "type": "vocabulary",
  "order": 3,
  "title": { "zh": "生词", "en": "New Words" },
  "source": { "source_id": "<book>-pdf", "pdf_page": 31, "printed_page": 28 },
  "verification": { "status": "machine_checked", "source_origin": "textbook", "issues": [] },
  "content": { }
}
```

`order` is strictly ascending across the lesson, the `pdf_page` must lie inside
the lesson range, and extra keys are rejected (`additionalProperties: false`).
`verification.status`: `unreviewed`, `machine_checked`, `needs_review`,
`human_verified` (owner only). `source_origin`: `textbook`, `editorial`,
`generated`; transcribed text is `textbook`.

## Section content by type

Print the printed heading into `title`. Type is chosen by what the block is, not
by its heading text.

### vocabulary

```json
{ "track_indicator": "4-4",
  "entries": [{
    "id": "<book>-l04-v001", "item_number": 1,
    "hanzi": "留学生", "pinyin": "liúxuéshēng", "part_of_speech": ["n."],
    "definitions": { "en": "student studying abroad" },
    "group": "main",
    "source": { "source_id": "<book>-pdf", "pdf_page": 31, "printed_page": 28 },
    "verification": { "status": "machine_checked", "source_origin": "textbook", "issues": [] }
  }] }
```

`group`: `main`, `supplementary`, `proper_name` (the book's own groupings:
带 * 的词语, 专名). Keep `part_of_speech` abbreviations as printed. Measure
words print as `measure_words`; check an existing entry that has them first.
`track_indicator` only when the book prints an audio mark.

### text

```json
{ "subtype": "dialogue", "track_indicator": "4-5",
  "lines": [{ "id": "<book>-l04-t001", "speaker": "林娜", "hanzi": "你好！",
              "pinyin": "Nǐ hǎo!", "translation": null,
              "source": { "source_id": "<book>-pdf", "pdf_page": 32, "printed_page": 29 } }],
  "comprehension_questions": [{ "id": "<book>-l04-q01", "number": 1,
              "question_zh": "林娜是哪国人？", "question_pinyin": "Línnà shì nǎ guó rén?",
              "source": { "source_id": "<book>-pdf", "pdf_page": 32, "printed_page": 29 } }] }
```

`subtype`: `dialogue` or `passage`. `speaker` is `null` in passages. Each printed
line (or sentence in a passage) is one line record. English is `null` when the
book prints none; never add your own translation.

### grammar

```json
{ "points": [{
    "id": "<book>-l04-g01",
    "topic_zh": "动词谓语句的一般语序", "topic_en": "Word order of a verbal-predicate sentence",
    "explanation_zh": "…", "explanation_en": "…",
    "examples": [{ "id": "<book>-l04-ge01", "hanzi": "林娜是法国留学生。",
                   "pinyin": null, "translation": null }],
    "table": null }] }
```

Reproduce what the page prints, including formulae like `S+V+O`. Use `null` for a
missing explanation language. Tables go in `table` with printed rows and columns.

### exercise

```json
{ "exercises": [{
    "id": "<book>-l04-ex01", "number": 1,
    "prompt_zh": "选择适当的词语填空", "prompt_en": null,
    "exercise_type": "fill_in_the_blank",
    "answer_status": "not_provided", "answer": null,
    "items": [{ "id": "<book>-l04-ex01-i01", "number": 1, "prompt_zh": "我家离这儿很（ ）。" }] }] }
```

Common `exercise_type` values in the corpus: `fill_in_the_blank`,
`dialogue_completion`, `sentence_completion`, `sentence_rearrangement`,
`rewriting`, `table_completion`, `drills`, `speaking`, `writing`, `other`.
Keep the printed numbering. Scoring and answers: see
[extraction-playbook.md](extraction-playbook.md#exercises-and-answer-keys).

### phonetics

Initials, finals, tone drills and pronunciation tables. Shapes seen in the
corpus: `{audio, exercises}` (listen-and-read groups with
`groups[].contrast` and `pairs`), `{notes}` and `{rules}`. Always add
`audio: {track_indicator, available: false, note}` when a track mark prints;
the app does not bundle audio. Exercise ids are `<lesson>-peNN`.

### character_writing

Stroke tables, stroke-order rules, radicals, structures, practice characters:
`strokes[]`, `stroke_order_rules[]`, `practice_characters[]`, `radicals[]`,
`character_structures[]`. Do not draw or reference stroke diagrams you did not
export; `order_diagram_asset` is for images the owner supplies.

### classroom_activity

Pair work, role play, drills: `instructions_zh/en`, `example`, `activities`,
`drills[]` (numbered, with `model_a`/`model_b` pattern objects holding `zh` and
`pinyin`). Keep the printed pattern marks (……).

### summary

End-of-lesson summaries and recaps, as printed.

### other

Anything that fits nowhere else. Common here: `expressions[]` of
`{id, number, hanzi, pinyin, english}` (daily expressions) with
`track_indicator`. Prefer a specific type when one fits.

## Appendices

```json
{ "schema_version": "1.0.0", "id": "<book>-app-<slug>", "book_id": "<book>",
  "appendix_type": "summary_of_language_points",
  "title": { "zh": "…", "en": "…" },
  "source": { "source_id": "<book>-pdf", "pdf_page_start": 174, "pdf_page_end": 174,
              "printed_page_start": 171, "printed_page_end": 171 },
  "completeness": "partial",
  "verification": { "status": "machine_checked", "source_origin": "textbook", "issues": [] },
  "content": { } }
```

`appendix_type` is free text; the existing value is
`summary_of_language_points`. Content follows the nearest section shape
(`topic_zh`, `topic_en`, `points[]` for language points; `entries[]` for word
lists). Look at the existing appendix before inventing a shape, and give appendix
records their own ids (never reuse lesson vocabulary ids).

## IDs

All ids are global, unique and permanent. They are built from the lesson id.

| Record | Pattern |
| --- | --- |
| lesson | `<book>-l04` |
| section | `<lesson>-s03` |
| vocabulary | `<lesson>-v001` |
| text line | `<lesson>-t001` |
| comprehension question | `<lesson>-q01` |
| grammar point / example | `<lesson>-g01` / `<lesson>-ge01` |
| exercise / item | `<lesson>-ex01` / `<lesson>-ex01-i01` |
| phonetics exercise | `<lesson>-pe01` |
| expression | `<lesson>-exp01` |
| appendix | `<book>-app-<slug>` |

Numbering follows document order within the lesson, not the printed item
number, except `item_number`/`number`, which store the printed number. Never
renumber an id after it exists; learner records reference it.

## Nulls and absence

- Missing printed pinyin: `null`. Missing translation: `null`.
- Never use `""`, `"N/A"`, or a guess.
- Printed blanks in exercises keep the printed marker `（ ）` or `____` in the
  prompt.
- A field with no printed counterpart can be omitted when the schema does not
  require it.
