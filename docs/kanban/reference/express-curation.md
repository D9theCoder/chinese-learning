# Express Learn curation

This metadata is an app-owned selection layer over canonical source records. It
stores stable course labels, reviewed grammar categories, source IDs,
and editorial rationales. It contains no copied Chinese, printed pinyin, source
translations, or learning-aid text. The learner-facing material must resolve
from the referenced corpus records and existing attributed aids.

## Planet coverage

Planets replace the old course list. `lib/express/world/planets.json` (validated
by `schemas/express-planets.schema.json`) is the only planet configuration:
`hsk-1` is published from `dc2-ec1`, the mounted *Developing Chinese (2nd
Edition) Elementary Comprehensive Course 1*, and its 15 lessons are the planet's
15 regions. HSK 2 to 6 are locked with empty book coverage and no content. The
list and the syllabus size are configuration, not code.

The book metadata declares no HSK level or syllabus version. The HSK 1 label
describes this app's organization and is not a claim that the book or all its
records align to an official syllabus.

## Grammar review

All 54 grammar IDs in the current generated grammar index have one primary
reviewed category. Word covers single lexical items and their usage. Phrase
covers constructions made from multiple elements, including attributive,
prepositional, and adverbial combinations. Sentence covers whole clause patterns
and question forms. Each record gives its classification rationale so the
category remains an editorial judgment rather than a claim about the textbook's
own labels.

Current primary category counts:

- Word: 22
- Phrase: 17
- Sentence: 15

## Topics (removed)

The Specialized HSK topics collections, including the 40 essential sentences, were
removed on 2026-11-17; `topics.json` and its Indonesian strings no longer exist.

## Review evidence and limits

Reviewed against `manifest.json`, `books/dc2-ec1/book.json`, the current lesson
files, `generated/grammar-index.json`, `generated/sentence-index.json`,
`generated/vocabulary-index.json`, and the existing lesson-specific English aid
modules. The source snapshot contains 15 lessons, 54 grammar points, and 334
indexed sentence records. Those totals do not imply that every record is suitable
for any collection. Existing source verification labels are not
independent proof of transcription accuracy.
