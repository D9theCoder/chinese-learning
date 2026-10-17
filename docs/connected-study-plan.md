# Connected study workflow

This implements the six feature requests supplied on 2026-10-17 on
`feat/connected-study-workflow`. The existing Operate-mode design, five primary
navigation destinations, canonical corpus, and independent progress meanings
remain the contract. These are extensions of the existing surfaces, with no
new visual identity or design-token changes.

## Acceptance requirements

1. Home resumes the latest lesson, Express material/practice, writing, or review
   destination, retaining item and reading position. The textbook continuation
   remains available. Resuming Express restores enough pages for the saved item.
2. Express offers explicit sessions of up to 5, 8, or 10 source entries, in source
   order. Supporting text is hidden until requested. Self-rated answers and
   reveal state survive reload; finishing has a clear ending and an optional
   repeat of entries marked again. Browsing, practice, lesson completion, and
   vocabulary-review enrollment remain independent. Sessions retain canonical
   references and source/catalog revisions, not copied source content.
3. Review offers a searchable card browser, type/status filters, pause/resume,
   confirmed removal, latest-rating undo, and sessions of at most ten cards.
   Paused cards retain their schedule and never count as due. Rating and undo
   update scheduling/history/session state atomically and reject stale changes.
4. Writing retains Guided mode and offers Recall mode with a hidden character
   and outline. Source word meaning and printed whole-word pinyin identify the
   task and target character's position. Unsupported, changed, or insufficient
   cues require Guided mode. No character pronunciation or answer is invented.
   Stroke results and self-rated recall remain separate.
5. Home and Express link to the complete flagged-material library, grouped by
   words, grammar, sentences, sections, and characters. Resolution uses all saved
   flags, independent of collection pagination. Missing source items retain
   their flags and explicit unavailable states. Opening and unflagging do not
   mark content studied or enroll review.
6. Settings shows the last export initiated on this browser and the count of
   study records created or updated since it. Home offers a dismissible reminder
   after at least ten changed records and seven days without an export; dismissal
   lasts seven days. Export tracking never claims that a downloaded file was
   retained. Device-specific export metadata is not transferred in backups.

## Persistence and implementation

IndexedDB version 5 adds destination, collection-practice, review-session, and
local-device metadata tables without rewriting existing records. Backup schema
version 1 accepts optional new stores and optional review undo snapshots, card
pause state, and update timestamps. Older backups remain valid; older application
builds cannot read exports containing the new fields. Restoring is a merge of
validated stores, with existing replacement previews and atomicity preserved.

Heavy practice, card-management, and handwriting interfaces load on demand.
Independent corpus/index lookups run concurrently; private source responses use
`private, no-store`. Source files remain unchanged and outside public assets.

## Validation

Results and any remaining limits are recorded in `connected-study-acceptance.md`.
