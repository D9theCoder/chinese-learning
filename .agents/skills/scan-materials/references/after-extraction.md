# After extraction

What happens between "JSON files exist" and "the app shows the book". Read
`docs/kanban/reference/importing-hsk-content.md` for the full picture; this note
is the short checklist.

## 1. Validate the new book

```bash
python3 .agents/skills/scan-materials/scripts/check_book.py --book <book-id>
```

Fix every error. Read every warning: warnings flag tone-number pinyin,
unverified copyright, unfinished lessons and `human_verified` markers.

## 2. Registration is a separate decision

`manifest.json` is what makes the rest of the repo see a book. Edit it only
after the user approves, adding the entry that `scaffold_book.py` printed:

```json
{ "id": "<book-id>", "title": "…", "path": "books/<book-id>/book.json",
  "lesson_count": 3, "coverage": "Lessons 1-3 (PDF pages …)" }
```

Keep `coverage` accurate. Do not change other fields of the manifest by hand.

## 3. Corpus tooling discovers every registered book

`scripts/validate_corpus.py` and `scripts/build_indexes.py` read every book in
`manifest.json`. Once the book is registered:

```bash
python3 scripts/build_indexes.py .     # generated/*.json, every entry carries book_id
python3 scripts/validate_corpus.py .   # all books, global ids, page bounds, indexes
bun run express:build                  # required, see below
```

**The Express catalog rebuild is not optional.** `generated/express-catalog.json`
records a revision hash of `manifest.json`, every book file, the schemas and the
generated indexes. Any change to those makes the app refuse the catalog
("does not match the source revision") until `bun run express:build` is run, and
the tests fail the same way. A book with no planet still builds; planets and
grammar categories are curation (`lib/express/world/`), not extraction.

`validate_corpus.py` bounds every page by that book's own `physical_page_count`,
requires lesson and appendix files to match `book.json`, and makes every record id
start with its lesson id. `bun run corpus:check` runs both on a temporary copy.
`check_book.py` stays useful before registration and for fast feedback on one book.

Commit the regenerated `generated/*.json` and `reports/validation-report.json`
with the book. The repository ignores index entries whose `book_id` is another
book, so a second book never leaks into the first book's search.

## 4. What is still `dc2-ec1`-only in the app

Reader URLs, source and flag ids in `lib/progress/ids.ts`, backup import and
export, the writing page and original-source links still assume the first book
(`docs/kanban/reference/importing-hsk-content.md` §8, remaining rows). Express
already discovers manifest books. So an imported book can appear in Express and
search while learner actions that need those paths cannot persist or survive a
backup. Report exactly which actions work; do not enable the rest. That app work
is a separate task with its own migration and tests.

Do not edit `lib/express/world/*` or `content/express/*`: that content is curated
for Express, not extracted.

Also run, when the schemas or the book's characters changed:

```bash
bun run corpus:types
python3 scripts/prepare-hanzi-font.py   # new Hanzi need the Kai subset rebuilt
bun run typecheck && bun run lint && bun run test
```

## 5. Review handoff

Give the owner:

- the list of lessons and sections with counts;
- every `needs_review` record with PDF and printed page;
- the extra checks a person should do: open ten random pages next to their JSON,
  read every pinyin line, count list lengths;
- what was not extracted and why (answer keys, audio, images, stroke diagrams,
  pages past the schema limits);
- the licence/hosting questions still open.

Only the owner promotes `machine_checked` to `human_verified` and
`extraction.status` to `verified`.

## 6. Committing

Commit only when the user asks. Follow `AGENTS.md`: a branch (never `master`), a
conventional message such as `feat(corpus): add <book-id> lessons 1-3`, stage the
intended files only, push to `origin`, open a PR, squash-merge after the checks
pass. Check `git status` first: the PDF, rendered pages and the ledger must not
be staged. `books/<book-id>/` and, if approved, the `manifest.json` entry are the
intended files.
