# Importing HSK 2, HSK 3, HSK 4, and later content

This guide describes the repository as checked on **2026-10-15**. It covers
preparing source JSON, registering books, generating indexes, and publishing
app-curated HSK collections in Express Learn.

**There is no PDF/CSV upload or general-purpose HSK importer today.** Importing
means preparing source-faithful corpus files and app-owned curation metadata.
Express can discover multiple books, but several other parts of the application
still assume the original book. A new book needs the compatibility work described
below before the import can be accepted across the application.

## 1. Choose the kind of import

| Goal | Files to change | Current support |
| --- | --- | --- |
| Organize records already in the corpus under HSK 2 or another level | `lib/express/curation/courses.json`, `topics.json`, and optionally `grammar.json`; regenerate the Express catalog | Supported with reviewed references; no new source JSON needed |
| Add another textbook or volume with new words, grammar, and sentences | New `books/<book-id>/` files, manifest registration, source evidence, generated outputs, and curation | Express discovery exists; indexing, validation, and other application paths need changes |
| Claim verified alignment with a particular HSK syllabus | A reviewed syllabus-to-record mapping and a separately designed metadata contract | Not supported by the current curation contract, which requires `alignment: "unverified"` |

The mounted source is *Developing Chinese (2nd Edition) Elementary Comprehensive
Course 1*, ID `dc2-ec1`. It contains 15 lessons and a partial appendix, with 501
vocabulary, 54 grammar, and 334 sentence index records. It is not *HSK Standard
Course 1*, and its metadata does not declare an HSK level or syllabus version.

HSK 1 is currently an app-curated published collection. HSK 2 and HSK 3 are
configured as `upcoming`; HSK 4 and later require new course entries. A level
label does not establish official alignment. Record the intended syllabus or
textbook edition in the import's review notes, and keep uncertainty explicit.

## 2. Understand the file layout

Paths below are relative to the repository root unless stated otherwise.

```text
manifest.json                          # Registers books, schemas, index paths
books/
  dc2-ec1/                             # Existing source; retain it
    book.json
    lessons/l01.json ... l15.json
    appendices/language-points-01-partial.json
  hsk2-course/                         # Illustrative NEW book namespace
    book.json
    lessons/l01.json
    appendices/                       # Only add records actually supplied
schemas/
  manifest.schema.json
  book.schema.json
  lesson.schema.json
  appendix.schema.json
  common.schema.json
generated/
  vocabulary-index.json               # Derived, never an import destination
  grammar-index.json
  sentence-index.json
  express-catalog.json
reports/                              # Source inventory and extraction evidence
lib/express/curation/
  schema.json
  courses.json                        # HSK level -> covered source books
  grammar.json                        # Grammar ID -> reviewed category
  topics.json                         # Course/topic -> canonical item IDs
```

The corpus root defaults to this checkout. A separate private corpus can be
selected with an absolute `CHINESE_CORPUS_ROOT` in `.env.local`. It must contain
the full expected corpus layout, including schemas, reports, indexes, and the
scripts used by `corpus:check`. This variable selects a root; it does not merge
several roots or switch the default reader to another book.

Source JSON stays outside `public/`. Learner progress, flags, attempts, and review
cards belong to IndexedDB, not corpus files. The Settings backup importer imports
learner records; it does not import textbooks.

## 3. Prepare and review the source

Before transcribing a new volume:

1. Identify the exact book, edition, source filename, physical page count, and
   SHA-256 of the supplied source file. Keep each volume's identity distinct.
2. Record the mapping between physical PDF pages and printed pages. Do not reuse
   the existing book's three-page offset without checking the new source.
3. Inventory the actual lessons, appendices, missing pages, audio, diagrams, and
   answer keys. Partial coverage stays partial; do not register absent lessons.
4. Confirm rights for the new material and the intended private hosting. Existing
   authorization for the current textbook does not establish rights for another.
   Public distribution needs publishing rights and access-control review.
5. Transcribe the supplied Chinese, printed pinyin, translations, section order,
   and repeated sections. Preserve recorded anomalies for separate correction.

Preserve missing values as supplied. Do not generate textbook pinyin,
translations, answers, or verification claims to complete an import. Use
`unreviewed` or `needs_review` until the corresponding review actually happens.
Structural validation does not prove transcription accuracy.

A PDF hash can be obtained locally with:

```bash
sha256sum /absolute/path/to/the-supplied-book.pdf
```

The current schemas are designed around paginated textbook sources. A bare word
list without PDF/page provenance cannot be faithfully fitted by inventing page
numbers. Supporting that source requires an intentional schema and consumer
update first.

## 4. Register a book in `manifest.json`

The manifest has required top-level fields `schema_version`, `corpus_id`,
`title`, `books`, `schemas`, `generated_indexes`, and `reports`. Optional fields
include `description`, `created_at`, and `last_updated`. Unknown top-level
properties are rejected.

Append a book reference to the existing `books` array. This example describes a
one-lesson preparation fixture, **not a real HSK textbook**. Replace its labels
and counts with reviewed source facts; preserve existing book references.

```json
{
  "id": "hsk2-course",
  "title": "REPLACE WITH THE ACTUAL SOURCE TITLE",
  "path": "books/hsk2-course/book.json",
  "lesson_count": 1,
  "coverage": "REPLACE WITH THE ACTUAL SUPPLIED COVERAGE AND LIMITATIONS"
}
```

Each reference requires all five fields; `lesson_count` must be at least 1.
`path` is relative to the corpus root. The referenced book's `id` must match.
Keep `schema_version: "1.0.0"` for files following the present contract. If a
schema change requires a version change, update consumers and generated types
together; changing the version alone does not add compatibility.

Do not add an `hsk_level` field to manifest book references or book metadata:
their schemas reject undeclared properties. HSK organization belongs in the
app's course curation layer.

## 5. Create `books/<book-id>/book.json`

The following is a complete **schema-shaped preparation template**. Every
`REPLACE...` string and every numeric `1` is a placeholder. The empty Chinese
titles must be replaced with supplied source titles. It is not publishable
source content and must not be treated as a completed extraction.

```json
{
  "schema_version": "1.0.0",
  "id": "hsk2-course",
  "title": {
    "zh": "",
    "en": "REPLACE WITH SUPPLIED ENGLISH TITLE"
  },
  "edition": "REPLACE WITH ACTUAL EDITION",
  "course_name": "REPLACE WITH ACTUAL COURSE NAME",
  "source_pdf": {
    "filename": "REPLACE-WITH-SOURCE.pdf",
    "physical_page_count": 1,
    "sha256": "REPLACE_WITH_ACTUAL_SHA256"
  },
  "physical_page_count": 1,
  "languages": ["zh-Hans", "en"],
  "printed_page_mapping": {
    "formula": "REPLACE WITH VERIFIED PAGE MAPPING",
    "first_printed_page_pdf": 1,
    "last_printed_page_pdf": 1,
    "front_matter_pages": []
  },
  "coverage_status": {
    "total_planned_lessons_in_toc": 1,
    "present_lessons_count": 1,
    "present_lesson_ids": ["hsk2-course-l01"],
    "notes": "REPLACE WITH ACTUAL COVERAGE AND MISSING MATERIAL"
  },
  "lessons": [
    {
      "lesson_number": 1,
      "id": "hsk2-course-l01",
      "file": "lessons/l01.json",
      "title": {
        "zh": "",
        "en": "REPLACE WITH SUPPLIED LESSON TITLE"
      },
      "pdf_page_start": 1,
      "pdf_page_end": 1,
      "printed_page_start": 1,
      "printed_page_end": 1
    }
  ],
  "appendices": [],
  "copyright_licensing": {
    "status": "REPLACE WITH REVIEWED RIGHTS STATUS",
    "notice": "REPLACE WITH ACTUAL NOTICE AND PERMISSIONS",
    "commercial_use_permitted": false,
    "distribution_policy": "REPLACE WITH ACTUAL DISTRIBUTION CONDITIONS"
  }
}
```

Important rules from [book.schema.json](../../../schemas/book.schema.json):

- Every top-level field shown is required. `title.pinyin` and
  `source_pdf.has_embedded_text_layer` are optional; supply them only when known.
- Set `languages` to the actual supplied languages; the template's language list
  is illustrative too. Missing source English is not supplied content.
- `title` and lesson-reference titles require both `zh` and `en` strings. These
  fields do not accept `null`. If English is absent, do not invent a translation:
  an empty string is schema-valid, and the absence should be recorded in review
  notes. Adjust the contract deliberately if a stronger absence model is needed.
- `lessons[].file` and `appendices[].file` are relative to the directory holding
  `book.json`, rather than the corpus root. Keep paths within the corpus root.
- Keep manifest counts, lesson references, coverage counts, IDs, titles, and page
  ranges consistent. Not every consistency condition is checked automatically.
- `appendices: []` is valid. For an actual appendix, provide its ID, relative file,
  string title, PDF/printed ranges, and `completeness: "complete"` or `"partial"`.
  The appendix file follows [appendix.schema.json](../../../schemas/appendix.schema.json),
  including its own source, verification, and content objects.

## 6. Create lesson files and stable IDs

This empty preparation template shows the complete lesson envelope and one
vocabulary section. Populate it with actual reviewed records before publishing;
empty arrays are not evidence of imported learning content.

```json
{
  "schema_version": "1.0.0",
  "id": "hsk2-course-l01",
  "book_id": "hsk2-course",
  "lesson_number": 1,
  "title": {"zh": ""},
  "source": {
    "source_id": "hsk2-course-pdf",
    "pdf_page_start": 1,
    "pdf_page_end": 1,
    "printed_page_start": 1,
    "printed_page_end": 1
  },
  "extraction": {"status": "in_progress"},
  "sections": [
    {
      "id": "hsk2-course-l01-s01",
      "type": "vocabulary",
      "order": 1,
      "source": {
        "source_id": "hsk2-course-pdf",
        "pdf_page": 1,
        "printed_page": 1
      },
      "verification": {
        "status": "unreviewed",
        "source_origin": "textbook",
        "issues": []
      },
      "content": {"entries": []}
    }
  ]
}
```

Rules from [lesson.schema.json](../../../schemas/lesson.schema.json):

| Field | Contract |
| --- | --- |
| `id` | Matches `^[a-z0-9-]+-l[0-9]{2}$`; use `<book-id>-l01`, etc. |
| `book_id`, `lesson_number`, `schema_version` | Must match the book reference and manifest |
| `lesson_number` | Integer 1–30 under the present schema |
| `title` | Requires `zh`; `en` and `pinyin` are optional strings |
| `source` | Requires source ID and PDF/printed start/end pages; lesson printed ranges cannot be `null` |
| `extraction.status` | `completed`, `in_progress`, or `verified`; optional `method` and `extracted_date` strings |
| `sections` | Source-ordered array; repeated section types are allowed |
| Section envelope | Requires `id`, `type`, `order`, `source`, `verification`, `content`; bilingual `title` is optional |
| Section `order` | Positive integer, strictly ascending in array order |
| Section `source` | Requires `source_id` and `pdf_page`; optional `printed_page` may be `null`; optional `bbox` array |
| `verification.status` | `unreviewed`, `machine_checked`, `needs_review`, or `human_verified` |
| `verification.source_origin` | `textbook`, `editorial`, or `generated`; optional string-array `issues` |

The shared source-reference definition describes optional `bbox` as four
normalized coordinates `[ymin, xmin, ymax, xmax]`. The lesson section schema is
looser about array length, so review coordinates against that intended convention
instead of relying on schema acceptance alone.

**Current limits:** lesson PDF ranges and section PDF pages are capped at 174;
the common source-reference definition also caps PDF pages at 174. A longer
source needs schema and validator changes. Do not reset genuine page numbers to
fit. Sources with unnumbered lesson pages also need deliberate treatment because
the lesson-level printed ranges require positive integers.

Use IDs as permanent source identities. Existing conventions include:

| Record | Illustrative new ID |
| --- | --- |
| Book | `hsk2-course` |
| Lesson | `hsk2-course-l01` |
| Section | `hsk2-course-l01-s01` |
| Vocabulary occurrence | `hsk2-course-l01-v001` |
| Text line | `hsk2-course-l01-t001` |
| Grammar point / example | `hsk2-course-l01-g01` / `hsk2-course-l01-ge01` |
| Exercise | `hsk2-course-l01-ex01` |

Choose globally unique IDs for new records; preserve all existing IDs. Repeated
occurrences of the same word keep separate source IDs. Do not renumber old
records when adding another book: learner records refer to those IDs. A source
ID such as `hsk2-course-pdf` identifies the source document, not an item.

## 7. Populate section `content` using the consumed JSON formats

The lesson schema accepts `content` as an unconstrained object. It does **not**
validate the nested word, grammar, or sentence fields. Passing the schema alone
does not mean search or Express can read an arbitrary structure. Follow the
shapes consumed by [build_indexes.py](../../../scripts/build_indexes.py),
[build_express_catalog.py](../../../scripts/build_express_catalog.py), and the reader.

### Vocabulary: `type: "vocabulary"`

Store words in `content.entries`. This is an existing record from
`books/dc2-ec1/lessons/l04.json`, section `dc2-ec1-l04-s03`. It illustrates the
format only; it is not new HSK 2 content.

```json
{
  "entries": [
    {
      "id": "dc2-ec1-l04-v001",
      "item_number": 1,
      "hanzi": "留学生",
      "pinyin": "liúxuéshēng",
      "part_of_speech": ["n."],
      "definitions": {"en": "student studying abroad"},
      "group": "main",
      "source": {
        "source_id": "dc2-ec1-pdf",
        "pdf_page": 31,
        "printed_page": 28
      },
      "verification": {
        "status": "human_verified",
        "source_origin": "textbook",
        "issues": []
      }
    }
  ]
}
```

The current index builder directly accesses `id`, `hanzi`, and `pinyin`.
`definitions` is an object keyed by language, not an array of English meanings.
Keep printed part-of-speech labels and vocabulary group information such as
main, supplementary, or proper-name groups. Record-level source overrides the
section source where supplied.

Retain genuine missing pinyin as `null` if that is the source representation.
The old index sort compares pinyin values for equal Hanzi, so a mixture of null
and string pinyin can require a null-safe builder fix. Do not manufacture pinyin
or replace nulls with empty strings to work around tooling.

### Text and sentences: `type: "text"`

Use `content.lines`, optionally with a source-appropriate `subtype` such as
`dialogue`. This existing line comes from section `dc2-ec1-l04-s04`:

```json
{
  "lines": [
    {
      "id": "dc2-ec1-l04-t001",
      "hanzi": "林娜是法国留学生，她学习汉语。",
      "pinyin": "Línnà shì Fǎguó liúxuéshēng, tā xuéxí Hànyǔ.",
      "translation": null,
      "speaker": null,
      "source": {
        "source_id": "dc2-ec1-pdf",
        "pdf_page": 32,
        "printed_page": 29
      }
    }
  ]
}
```

The builder expects line `id` and `hanzi`; pinyin, translation, and speaker may
be absent or null. Comprehension questions use `content.comprehension_questions`
with `id`, `question_zh`, and optional `question_pinyin` and `source`. These are
indexed questions, not automatically suitable standalone study sentences.

### Grammar: `type: "grammar"`

Store grammar records in `content.points`. This excerpt from section
`dc2-ec1-l04-s09` retains the first example of an existing point:

```json
{
  "points": [
    {
      "id": "dc2-ec1-l04-g01",
      "topic_zh": "动词谓语句的一般语序",
      "topic_en": "Word order of a sentence with a verbal predicate (S+V+O)",
      "explanation_zh": "动词谓语句的一般语序是：S+V+O。",
      "explanation_en": "The word order of a sentence with a verbal predicate is mostly S+V+O.",
      "examples": [
        {
          "id": "dc2-ec1-l04-ge01",
          "hanzi": "林娜是法国留学生。",
          "pinyin": null,
          "translation": null,
          "analysis": {
            "subject": "林娜",
            "verb": "是",
            "object": "法国留学生。"
          }
        }
      ]
    }
  ]
}
```

Preserve source tables under `table` and all actual examples. Give new examples
stable unique IDs when constructing new source records; do not invent IDs for
previously imported unidentified material without a separate identity review.
Missing pinyin and translations remain null. Grammar examples with Hanzi also
feed the sentence index.

Express discovers grammar through `topic_zh`, words through `hanzi` in a
vocabulary section, and other sentence records through `hanzi`. Its recursive
discovery and the older index builder do not have identical coverage. For
example, comprehension-question fields differ from ordinary sentence fields.
Check the generated outputs rather than assuming their totals must match.

### Other section types, assets, and English aids

Allowed section types are `phonetics`, `vocabulary`, `text`, `grammar`,
`exercise`, `character_writing`, `classroom_activity`, `summary`, and `other`.

- Exercises use `content.exercises`. Existing records can contain `id`, `number`,
  `exercise_type`, `prompt_zh`, `prompt_en`, `items`, tables, `answer`, and
  `answer_status`. Preserve the source shape. With no supplied answer key, use
  the existing `answer: null`, `answer_status: "not_provided"` convention;
  personal responses remain ungraded or self-rated. Records without IDs cannot
  receive saved responses under invented IDs.
- Scorable exercises add `scoring` and `answer_provenance`. `scoring.mode` is
  one of `exact_items`, `multi_blank`, `matching`, `ordering`, `table`,
  `transcript_match`, `self_rated`, or `none`; optional `scoring.pinyin` is
  `strict` or `toneless`. `answer_provenance` is `source`, `owner_authored`, or
  `derived`; never claim `source` without evidence. `answer_status: "provided"`
  requires non-empty accepted answers.
- Item keys use `answers` for one accepted set, `blanks` for accepted
  alternatives per blank, and `answer_orders` for accepted token orders. Add
  stable item IDs (`...-iNN`); never rename existing IDs. Ordering items also
  carry displayed `tokens`. Table rows keep source cells and add `answers`
  keyed by the row column. Fully prefilled example rows carry no answers; every
  actual blank cell must have non-empty accepted answers. Keys on prefilled or
  nonexistent cells are rejected. Explanations are optional `explanation_en`
  and stay hidden until the learner checks answers.
- `scripts/validate_corpus.py` rejects scorable exercises without answers,
  duplicate item IDs, keys without provenance, `answer_status: provided`
  without answers, and inconsistent scoring shapes. Client-side scoring is
  intentional: the corpus is private, and offline practice must not depend on a
  server round trip. Writing and `other` tasks never use a correctness score;
  they remain self-rated. The authoring workflow and AI-agent PDF extraction
  guide are in
  [the answer-key handoff](../ongoing/exercise-answer-key-handoff.md).
- The 2026-10-18 private key import supplies 22 exercises across chapters 1–15;
  chapter 16 is excluded. Complete key-page frames with explicitly marked
  answer spans can supply typed blanks, but cannot establish absent word banks,
  ordering tokens, images, or audio. Exact selected-answer strings must match
  the existing option labels, including printed pinyin. Preserve the bare key
  and label mapping in [per-lesson evidence](../../evidence/answer-keys/README.md).
- Writing sections use structures such as `practice_characters` (objects with
  `character` and optional source information), `strokes`, and
  `stroke_order_rules`. Copy actual printed material, not generated diagrams.
- Classroom expressions under `type: "other"`, `content.expressions` use `id`,
  `hanzi`, optional `pinyin`, and optional `english`; the old builder includes
  these in the sentence index.
- Optional audio metadata uses `track_indicator`, `available`, `asset_uri`, and
  `note`. A printed track number does not imply a bundled recording. Preserve
  unavailable assets explicitly. Device pronunciation is separate synthesized
  speech, not imported textbook audio.
- App-added English learning aids live separately under
  `lib/learning/translations/`, registered by lesson ID in
  `lib/learning/translations.ts`. They are not canonical source translations.
  Source English takes precedence. The current catalog hashes these modules;
  changing their layout also requires reviewing the loader's allowed paths in
  `lib/express/catalog.server.ts`.

Use the existing complete lesson files as references for source-specific nested
structures. JSON must be UTF-8; preserve Chinese punctuation and printed pinyin.
Review Unicode normalization separately from transcription corrections. The
current validator only warns about NFC for vocabulary Hanzi/pinyin; it is not a
full recursive normalization audit.

### Generated search index formats

Each of the three corpus index files is an object containing `index_type`,
`total_count`, `generated_at`, and an `entries` array. The type values are
`vocabulary`, `grammar`, and `sentences`, respectively. These files are projections
of canonical lessons, not another place to author source content.

Every generated entry carries `id`, `lesson_id`, `lesson_number`, `lesson_title`,
`section_id`, and `source`, plus the relevant projected fields:

| Index | Projected content |
| --- | --- |
| Vocabulary | `hanzi`, `pinyin`, `part_of_speech`, `definitions`, `group` |
| Grammar | `topic_zh`, `topic_en`, explanations, `table`, and `examples` |
| Sentences | `sentence_type`, `hanzi`, `pinyin`, `translation`, `speaker` |

The existing builder sorts vocabulary by Hanzi, pinyin, and ID; grammar and
sentences by lesson number and ID. These are search orders, not textbook section
orders. Its `generated_at` value is currently a fixed historical string, so it
does not establish a fresh validation date. Record actual import validation in
review evidence. The separate Express catalog contains source locators and
curation with revision hashes; it resolves displayed content from canonical
lessons at runtime.

## 8. Complete the compatibility work for a new book

**This section is required for a new-source import.** Adding a manifest entry
alone can produce a successful check that never examined the new book.

| Area / implementation | Current behavior | Work required for a complete new-book import |
| --- | --- | --- |
| `scripts/build_indexes.py` | Scans `books/dc2-ec1/lessons` directly | Discover every manifest book and its referenced lessons; preserve source identities, include book identity in derived records, and support stable multi-book ordering/filtering |
| `scripts/validate_corpus.py` | Validates the fixed book, lessons, and appendix directory; uses a 174-page bound | Discover all books and references; validate identities, counts, global IDs, actual per-source page ranges, and every derived reference |
| Source inventory / `scripts/inspect_source.py` | Existing inventory describes one 174-page PDF; inspection script is specific to it | Preserve old evidence and add actual new-source evidence with per-source lookup; the present validator loads the inventory but does not enforce its page assignments |
| `schemas/lesson.schema.json`, `schemas/common.schema.json` | PDF pages capped at 174; lesson count capped at 30 in the lesson schema | Review constraints for longer books or unusual pagination; keep genuine source pages and regenerate validators after changes |
| `lib/corpus/repository.server.ts`, `repository.ts` | Default book is `dc2-ec1`; item/section lookup parses that prefix; search resolves by lesson number in the selected book | Introduce explicit book-aware selection/resolution and index filtering so two books' lesson 1 records cannot collide or resolve against the wrong source |
| `scripts/corpus_lookup.py` | Lesson paths follow `books/<id>/lessons/lNN.json`; section/exercise lookup assumes a book ID made of two hyphen-separated parts | Resolve manifest references and stable IDs without assuming one namespace shape; verify Python retrieval for imported books too |
| `app/lessons/[lessonNumber]/`, `app/api/corpus/` | Reader URLs omit book identity; several API ID checks require `dc2-ec1` | Add book-aware routes/API resolution where needed, retaining old links |
| `lib/express/source-link.ts` | Original-source links are returned only for `dc2-ec1`; other books get `null` | Add a real source destination before promising reader navigation for imported books |
| `scripts/prepare-hanzi-data.mjs`, `components/writing/WritingPage.tsx` | Asset preparation selects `dc2-ec1`; writing source acceptance also checks that prefix | Discover the imported characters and resolve source words for each book; keep unsupported geometry explicit |
| `lib/progress/ids.ts` | Source study/flag IDs accept only `dc2-ec1`; character IDs are separate | Accept validated stable IDs for imported sources without changing existing keys |
| `lib/storage/export-import.ts` | Backup validation restricts canonical IDs to `dc2-ec1` and lesson progress to lessons 1–15 | Make backup round trips work for imported progress, exercise/writing attempts, and review cards; preserve older backups and learner records |
| Corpus and Express tests | Some assertions encode existing totals and Upcoming levels | Preserve source-specific regression checks and add multi-book fixtures, duplicate lesson-number cases, nulls, and backup/flag coverage |

Express's catalog builder and repository factory already accept manifest-discovered
books and resolve lessons using book identity. Word-list navigation includes book
IDs and the grammar screen has a book selector. That existing support does not
make the other reader, writing, search, flag, or backup paths compatible.

For an Express-only rollout, document exactly which source and learner actions
are supported. Do not enable actions that cannot persist or survive backup.
For full application support, complete the relevant rows above and verify them.

## 9. Configure HSK courses, grammar categories, and topics

Curation follows [lib/express/curation/schema.json](../../../lib/express/curation/schema.json).
All three data files contain **top-level arrays**. Append or edit objects within
those arrays; do not replace existing collections. Store canonical IDs and
editorial metadata here, without copying Chinese, pinyin, or translations.

### Course: `courses.json`

For a new book, keep its course upcoming during preparation:

```json
{
  "id": "hsk-2-curated",
  "level": 2,
  "title": "HSK 2 Curated",
  "status": "upcoming",
  "bookIds": ["hsk2-course"],
  "alignment": "unverified",
  "coverage": "REPLACE WITH REVIEWED SOURCE COVERAGE AND ALIGNMENT LIMITS"
}
```

This example becomes resolvable only after `hsk2-course` is registered. Before
then, retain `bookIds: []`. For an HSK 2 grouping drawn entirely from the
existing corpus, use `bookIds: ["dc2-ec1"]` and describe that actual scope.

Edit the existing HSK 2/3 course objects instead of adding duplicate IDs. Add HSK
4 and later using a distinct ID, corresponding numeric `level`, and accurate
coverage. The schema has no upper HSK level bound, but that is a technical
permission, not a syllabus assertion. Course ordering is numeric.

Only set `status: "published"` when reviewed collections are ready. The schema
requires `alignment: "unverified"`; `verified` or `official` will fail validation.
Course IDs must be unique, and all `bookIds` must refer to mounted books.

### Grammar assignment: `grammar.json`

Add a reviewed assignment for each imported point that should appear in an
Express grammar category:

```json
{
  "bookId": "hsk2-course",
  "pointId": "hsk2-course-l01-g01",
  "category": "sentence",
  "status": "reviewed",
  "rationale": "REPLACE WITH THE ACTUAL CLASSIFICATION REASON"
}
```

Categories are `word`, `phrase`, and `sentence`. The referenced point must exist
and resolve as grammar; duplicate assignments fail. Unassigned points count as
`unclassified` and do not appear in the three grammar category lists. A course
entry alone does not classify grammar.

### Topic: `topics.json`

This draft references illustrative new IDs that must first exist in source JSON:

```json
{
  "id": "daily-routines",
  "courseId": "hsk-2-curated",
  "title": "Daily routines",
  "description": "REPLACE WITH THE REVIEWED SCOPE OF THIS COLLECTION",
  "order": 1,
  "status": "draft",
  "entries": [
    {
      "bookId": "hsk2-course",
      "itemId": "hsk2-course-l01-v001",
      "rationale": "REPLACE WITH WHY THIS SOURCE WORD FITS THE TOPIC"
    },
    {
      "bookId": "hsk2-course",
      "itemId": "hsk2-course-l01-t002",
      "contextIds": ["hsk2-course-l01-t001"],
      "rationale": "REPLACE WITH WHY THIS SENTENCE AND CONTEXT FIT"
    }
  ]
}
```

Even draft references must resolve. `contextIds` must exist in the same book.
Entries must belong to a book in the course's `bookIds`; duplicate entries within
a topic fail. Topic IDs are unique within a course. The same canonical record
may be referenced by different topics without duplicating source content.

Set both course and reviewed topics to `published` when ready. A published
topic cannot belong to an upcoming course and cannot be empty. Draft topics
remain hidden. Topics follow their numeric `order`; entries follow their curated
array order, so preserve source context deliberately.

The special published topic ID `essentials` requires `targetCount: 40` and
exactly 40 distinct source sentences with supplied pinyin and distinct normalized
utterances. Review usable meaning and context as well; the generator does not
prove translation quality or standalone usability. Do not pad a partial
collection. Use another topic ID with an honest title and actual count until it
meets that contract. See [Express curation](express-curation.md).

## 10. Regenerate derived files in the right order

Run commands from the repository root. Prerequisites are Node.js 22.12+, pinned
Node dependencies (`npm ci`), Python 3, and Python `jsonschema`.

### Existing-source curation only

After editing curation references without changing canonical corpus files:

```bash
npm run express:build
npm test -- tests/unit/express.test.ts tests/components/express.test.tsx
```

Update intentional expectations when publishing previously Upcoming levels;
preserve checks for unavailable courses. No corpus index rebuild is needed for
curation-only changes.

### New source files

**Complete section 8 first.** These are the existing command entry points; their
current fixed-book implementations cannot validate a new book completely.
The two Python commands below intentionally write generated indexes and the
validation report. Run them on an import working copy, review the outputs, and
preserve the old extraction evidence rather than treating historical reports as
fresh review results.

```bash
python3 scripts/build_indexes.py .
python3 scripts/validate_corpus.py .
```

Always pass the corpus root explicitly: both Python tools otherwise default to
a directory named `chinese-corpus`, which is not this checkout's layout. The
validator writes `reports/validation-report.json`; it does not create indexes.

If schemas changed, regenerate app types and standalone validators:

```bash
npm run corpus:types
```

After the character-discovery fix, regenerate licensed stroke assets when the
source adds characters:

```bash
npm run hanzi:prepare
```

Inspect `public/hanzi-data/inventory.json` for supported and unsupported
characters. Do not hand-edit generated geometry or claim missing characters
are supported. Its public assets are separately licensed geometry, not textbook
payloads or reproductions of printed diagrams.

Finally, rebuild Express after all source/schema/index/curation/aid changes:

```bash
npm run express:build
npm run corpus:check
```

`corpus:check` rebuilds the three corpus indexes on a temporary copy, validates
there, and compares the rebuilt indexes to the checked-in files. It does not
update your working files or rebuild the Express catalog. `npm run build` runs
this corpus check too, but does not run `express:build` automatically.

For a separate corpus mount, export the absolute path for CLI commands; do not
assume that standalone scripts load Next.js's `.env.local`:

```bash
export CHINESE_CORPUS_ROOT=/absolute/path/to/private-corpus
python3 scripts/build_indexes.py "$CHINESE_CORPUS_ROOT"
python3 scripts/validate_corpus.py "$CHINESE_CORPUS_ROOT"
python3 scripts/build_express_catalog.py \
  --corpus-root "$CHINESE_CORPUS_ROOT" \
  --app-root "$PWD" \
  --output generated/express-catalog.json
npm run corpus:check
```

`npm run express:build` defaults to the current directory for its corpus root;
it does **not** read `CHINESE_CORPUS_ROOT`. Use the explicit Python command above
for a different mount. If the output is elsewhere, set
`CHINESE_EXPRESS_CATALOG` to that path for the application. Never edit revision
hashes by hand. The catalog binds manifest-discovered source bytes, curation,
the builder, and English-aid modules; regenerate it after any bound input changes.

Restart the server after intentional source or curation updates. Both the
corpus repository and Express source are cached as immutable process snapshots.
Generation belongs to the import/build workflow, not production requests.

## 11. Verify the import and learner-record safety

For a new-book integration, run the relevant automated gates after completing
the compatibility changes:

```bash
npm run lint
npm run typecheck
npm test
python3 tests/test_lookup.py
npm run corpus:check
npm run build
```

Use focused tests during development. Add meaningful checks that two books with
the same lesson numbers resolve independently, every new book is validated and
indexed, nulls survive, and new IDs survive learner-record backup/restore. Retain
regression coverage for the existing source. `ui:registry:check` is also relevant
if integration changes shared UI components.

In the running application, verify:

1. The new book and its actual chapters appear in Express Word list, with source
   ordering and supplied Chinese/pinyin/meanings intact.
2. Grammar assignments appear under the correct book and category. Counts
   distinguish imported records, curated selections, and unclassified grammar.
3. Upcoming courses and draft topics remain unavailable; published HSK topics
   resolve every entry and its context without fabricated material.
4. Any available Original source link opens the correct book and section.
5. New-source search, character practice, flags, studied state, explicit review
   enrollment, and backup/restore work for the actions enabled by the rollout.
   Browsing alone must not complete study or enroll review cards.
6. Missing pinyin, English, audio, diagrams, and geometry remain explicit.
   Device pronunciation remains optional and distinct from source recordings.
7. Private corpus payloads remain outside static public assets and service-worker
   precaching. Remote hosting retains the required access control.

For browser automation after building, the repository command is
`npm run test:e2e`; it requires Playwright browsers and host libraries. Run it
when browser integration is in scope, and report it separately from unit tests.
Phone emulation does not establish physical-device audio or installed-PWA
acceptance. This documentation change does not itself import content or establish
any of those acceptance results.

## 12. Troubleshooting

| Symptom | Likely cause / next action |
| --- | --- |
| New book is absent from Express | Check manifest registration, book/lesson references, the selected corpus root, catalog rebuild, and server restart |
| `corpus:check` passes but new material is absent from search | The fixed-book builder/validator may have ignored the new book; complete manifest-driven discovery before trusting the result |
| Index differs from rebuilt index | Rebuild deliberately in the source workflow and review the diff; editing a generated index directly is not an import |
| PDF pages above 174 or lessons above 30 fail | Review schema and validator constraints; preserve genuine source numbering |
| Express catalog integrity/revision error | Rebuild after source, schemas, indexes, curation, or aid modules changed; check the mount and catalog paths |
| Unresolved topic or grammar reference | Check exact book/item IDs, course `bookIds`, and the source record's discoverable fields; drafts are validated too |
| New grammar is counted but absent from a category | Add a reviewed `grammar.json` assignment; inspect `unclassified` coverage |
| HSK 2 still says Upcoming | Publish the reviewed course and nonempty topics, regenerate the catalog, and restart |
| New source has no Original source link | Non-`dc2-ec1` links intentionally return null until book-aware reader routing exists |
| New records display but flags or backup restore fail | Review fixed-prefix ID validation and lesson-number limits in progress/storage; presentation alone does not establish persistence support |
| New character has no writing data | Check multi-book asset discovery and the licensed inventory; some characters may remain unsupported |

## 13. Import review checklist

- [ ] Exact source/edition, hash, rights, page mapping, and supplied coverage recorded.
- [ ] All canonical files match their schemas and cross-file identities.
- [ ] Source IDs, ordering, pinyin, nulls, partial coverage, and anomalies preserved.
- [ ] Nested content matches actual consumer formats; every indexed reference resolves.
- [ ] New-book compatibility work completed for every enabled application action.
- [ ] HSK course coverage and alignment limits stated accurately.
- [ ] Grammar assignments and topic/context references reviewed; drafts remain hidden.
- [ ] Indexes, necessary types/geometry, and Express catalog generated in order.
- [ ] Relevant automated checks and learner-record round trips verified.
- [ ] Actual validation results and remaining browser/device limitations recorded.

Related references: [Repository guidelines](../../../AGENTS.md),
[Product constraints](../../../PRODUCT.md), [Corpus reconciliation](corpus-reconciliation.md),
[Express curation](express-curation.md), and
[Express implementation plan](../completed/express-learn-plan.md).
