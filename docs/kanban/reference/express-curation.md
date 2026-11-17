# Express Learn curation

This metadata is an app-owned selection layer over canonical source records. It
stores stable course labels, reviewed grammar categories, source IDs,
and editorial rationales. It contains no copied Chinese, printed pinyin, source
translations, or learning-aid text. The learner-facing material must resolve
from the referenced corpus records and existing attributed aids.

## Course coverage

`hsk-1-curated` is published from `dc2-ec1`, the mounted *Developing Chinese
(2nd Edition) Elementary Comprehensive Course 1*. Its available source scope is
lessons 1 through 15. HSK 2 and HSK 3 are configured as upcoming with empty book
coverage. Neither future course has sample lessons or fabricated counts.

The book metadata declares no HSK level or syllabus version. All three courses
therefore record `alignment: unverified`. The HSK 1 label describes this app's
curated organization and is not a claim that the book or all its records align
to an official syllabus.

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
