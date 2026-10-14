# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js App Router, React, strict TypeScript, Tailwind CSS and shadcn/ui, as
specified in `nextjs_chinese_learning_app_handoff.md`. Dexie provides local
IndexedDB storage; Hanzi Writer supplies writing interaction; Serwist supplies
the PWA integration with explicit webpack builds. Optional review uses ts-fsrs.
Local/private hosting is the current target. No backend database or cloud sync.

### UI implementation policy

Use shadcn/ui as the default foundation for shared controls and surfaces, with
owned component source under `components/ui/`. Use Lucide React for every
interface icon. Theme the primitives with the existing design tokens and compose
them into the lesson reader, vocabulary, writing, review, and phone navigation
flows. [DESIGN.md](DESIGN.md#required-component-foundation) defines the component
mapping, icon mapping, visual constraints, and remediation sequence.

This policy is an owner-approved requirement for future UI work. Broader shadcn
adoption and replacing the current custom icon paths are pending implementation.
The migration must address the current critique's layout, clarity, navigation,
and state-consistency findings in the same pass, with source fidelity and local
records preserved.

## Users

The owner studying Chinese independently, primarily on a phone. The interface
uses English labels. Canonical Chinese content and printed pinyin remain in
their original languages. Confirmed by the owner on 2026-10-14.

## Product Purpose

Make the supplied textbook corpus usable for reading, vocabulary exploration,
individual-character handwriting practice, and personal exercise responses.
Success means returning to a lesson and continuing study with source content and
personal progress intact.

The default Learning view curates independently usable material from the book.
Incomplete and unavailable tasks are excluded from core study; additional
pronunciation, handwriting, enrichment, and source reference remain optional.
Original source preserves the complete canonical lesson and its order.

## Positioning

The application connects source-ordered textbook content and its original
provenance to individual-character practice and local learning records. The
canonical corpus remains separate from all learner and application data.

## Operating Context

Personal, private browser use and an installable PWA. Pages read private server
files, so reading, search, and practice need a connection; the installed shell
loads without one and says so. Lesson and character practice are brief, repeated
tasks. Local learner records stay in IndexedDB; browser storage is evictable, so
independent exports are the backup mechanism.

## Capabilities and Constraints

- Integrate the actual 15 lessons and explicitly partial appendix discovered
  through `manifest.json` and book metadata. Never add absent lessons.
- Preserve canonical IDs, source section order, repeated section types, printed
  pinyin, null fields, extraction status, verification metadata, and recorded
  issues in the corpus and Original source. Learning uses derived selections;
  retained core and optional sections preserve their source-order subsequences.
- Source content is read-only. Transcription corrections are a separate workflow.
- Do not invent textbook pronunciations, source translations, audio, answer keys,
  illustrations, HSK levels, or claims of verified transcription.
- Owner-approved app-added English learning aids remain separate from canonical
  records and are labeled as not textbook translations. Supplied source English
  takes precedence; ambiguous wording must be identified rather than silently
  corrected. Added English does not supply missing exercises or answer keys.
- Only core Learning sections contribute to required study progress. Optional
  work and unavailable source material do not; existing records and saved
  positions remain accessible without destructive migrations.
- Save exercise responses only under existing canonical IDs. Missing answer keys
  mean personal ungraded practice. Some source exercises lack IDs.
- Writing geometry is independently licensed third-party data. Its animations
  are not representations of the textbook's printed diagrams. Geometry loads
  from the served assets; it is not cached for offline use.
- The offline download system was removed by owner decision on 2026-10-14:
  lessons are read with a connection, `/downloads` and `/study` no longer exist,
  and the IndexedDB download and geometry-cache stores were dropped in schema
  version 3. The installable PWA shell and its offline notice remain. Backups
  written before the removal still restore learner records; their download
  entries are ignored rather than restored.
- Review cards require explicit enrollment; recognition and writing remain distinct.
- Textbook publishing rights remain unverified. Public deployment is excluded
  until rights and suitable access control are resolved.

## Evidence on Hand

The corpus is at this repository root: `manifest.json`, `books/`, `schemas/`,
`generated/`, `reports/`, and Python retrieval/validation scripts. The actual
indexes contain 501 vocabulary entries, 54 grammar points, and 334 sentences.
`docs/corpus-reconciliation.md` records scope differences and source anomalies.
The original PDF, HTML overview, licensed audio, and referenced diagrams are
not mounted. Existing source verification labels are metadata, not independent
proof of transcription accuracy.

## Product Principles

- Source truth governs content and availability.
- Return the learner to the current task with progress intact.
- Make missing content and ungraded outcomes understandable.
- Keep personal learning records local and separate from source content.
- Say what needs a connection instead of implying study that is not available.

## Accessibility & Inclusion

Use readable Chinese-capable typography, preserve tone marks and ü, label Chinese
content with its language, provide keyboard access and visible focus, target
44px touch controls, and respect reduced motion. Restrict drawing touch handling
to the writing surface so ordinary page scrolling stays available.
