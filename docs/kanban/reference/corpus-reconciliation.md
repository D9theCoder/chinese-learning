# Corpus reconciliation

Checked 2026-10-14 against `nextjs_chinese_learning_app_handoff.md` version 1.1.

The canonical corpus is already at the app repository root (`manifest.json`,
`books/`, `schemas/`, `generated/`, `reports/`, `scripts/`). It is integrated
in place through `CHINESE_CORPUS_ROOT`, without moving or duplicating its files.
The HTML viewer itself is absent; its snapshot is recorded in the handoff.

| Snapshot | Actual canonical records | Result |
| --- | --- | --- |
| 15 lessons | 15 populated lessons, all extraction status `completed` | Matches |
| 501 vocabulary records | 501 generated index entries | Matches |
| 54 grammar points | 54 generated index entries | Matches |
| 334 sentences | 334 generated index entries | Matches |
| 174 PDF pages | Book metadata and page inventory account for 174 | Matches metadata; original PDF is not mounted |
| Partial appendix | `dc2-ec1-app-lp01`, completeness `partial` | Matches |

The existing Python index builder and validator ran successfully on a temporary
copy. All three regenerated indexes equal the originals after JSON parsing.
Fresh structural validation passes with zero errors and zero warnings.

Application types and standalone validators are generated from those canonical
schemas. The supported schema version is generated from `manifest.json` and
checked at repository boundaries. API envelopes distinguish the source-wide
revision (manifest, schemas, book metadata, indexes, discovered lessons and
appendices) from the individual payload hash. Downloads retain both; learner
records stay in a separate IndexedDB database. Restart the server after an
intentional corpus update to load its new immutable revision.

## Differences and limitations

- The validator counts 223 sentences from text and grammar sections. The generated
  sentence index has 334 records because it also includes classroom expressions.
  The counts have different scopes; neither was replaced to match the other.
- `reports/extraction-audit.md` says 188 verified sections. The actual lessons
  contain 200 sections marked `human_verified`, plus the appendix for the
  validator's count of 201. This is a stale report count.
- The checked-out lesson schema discriminates all nine section types, but
  `content` is an unconstrained object. Generated TypeScript types preserve that
  boundary; runtime content helpers narrow observed fields without asserting a
  stronger canonical schema than supplied.
- 77 exercise records across the corpus have no canonical exercise ID. They can
  be read, but attempts are not saved under invented identifiers. Lesson 4's
  eight comprehensive exercises have IDs and support saved personal responses.
- Lesson 4 exercise 5 contains the literal `你 numerical 是中国人吗？` in its
  source example. The app preserves it; correction belongs to a separate corpus
  review, despite the existing `human_verified` metadata.
- Audio is not bundled. Referenced printed character diagrams are not supplied.
  Third-party stroke geometry is separately attributed and is not a reproduction
  of the printed diagrams.
- Structural validity and existing verification labels do not independently
  establish transcription correctness. No page-by-page source review was run.
- Textbook publishing rights remain unverified. The application is private/local
  and binds to loopback by default. Remote deployment needs access control and
  rights confirmation before any corpus is served.
