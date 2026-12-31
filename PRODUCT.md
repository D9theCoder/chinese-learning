# Product: EZ Chinese

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js App Router, React, strict TypeScript, Tailwind CSS and shadcn/ui, as
specified in `nextjs_chinese_learning_app_handoff.md`. Dexie provides local
IndexedDB storage; Hanzi Writer supplies writing interaction; Serwist supplies
the PWA integration with explicit webpack builds. Optional review uses ts-fsrs.
Local/private hosting is the current target, including Vercel previews and
Production at `chinese.kevinpurnomo.my.id`, protected by Vercel Authentication.
No backend database or cloud sync.

### UI implementation policy

Use shadcn/ui as the default foundation for shared controls and surfaces, with
owned component source under `components/ui/`. Use Lucide React for every
interface icon. Theme the primitives with the existing design tokens and compose
them into the lesson reader, vocabulary, writing, review, and phone navigation
flows. [DESIGN.md](DESIGN.md#required-component-foundation) defines the component
mapping, icon mapping, visual constraints, and remediation sequence.

This policy is an owner-approved requirement for future UI work. The shared
component and Lucide migration is implemented; new features extend that
foundation while preserving source fidelity and local records.

## Users

The owner studying Chinese independently, primarily on a phone. The interface
uses English labels. Canonical Chinese content and printed pinyin remain in
their original languages. Confirmed by the owner on 2026-10-14.

## Product Purpose

The product is **EZ Chinese** (renamed from "Chinese learning" on 2026-11-15; the mark is the Ge-chan character described in `DESIGN.md` "Brand").

Make the supplied textbook corpus usable for canonical reading and lookup alongside mobile-first, interactive practice across vocabulary, grammar, dialogue, handwriting, and exercises. Success means returning to a lesson or activity and continuing study with source content and personal progress intact.

**Textbook lessons (`/lessons`) is the book:** grouped by configured HSK level (the loaded book under **HSK 1** and configured later levels as locked "coming later" entries), the learner reads and looks things up across the complete canonical lesson in source order, paged one slide at a time by default or as a single scrolling full page, with source exercises shown as printed and linked out for practice rather than carrying answer forms.

**Express Learn (`/express`) is the single interactive learning page:** anything stepped, checked, stamped, or scored lives here—the **Express world** (planets, regions, levels, assessments and bosses) with **Word list** and **Grammar** beside it—designed for a thumb on a phone, one small task at a time, with tapping, choosing, and instant feedback instead of long pages or multi-field homework worksheets.

## Positioning

The application connects source-ordered textbook content and its original
provenance to individual-character practice and local learning records. The
canonical corpus remains separate from all learner and application data.

## Operating Context

Personal, private browser use and an installable PWA. Owner-approved on
2026-10-18: speed takes priority over the previous online-only restriction.
Search and Express may persist previously fetched source responses on the device.
Fresh responses are reused for five minutes; older responses from the same
release are shown at once and refreshed behind the screen, with network-failure
fallback for up to seven days. Search runs on the device once its index has loaded. The cache is bounded to 100
responses and 10 MiB, uses source/curation revisions for invalidation, and can be
cleared in Settings without deleting learner records. Cached content can remain
readable after sign-out; server authentication still protects new requests.
This is opportunistic response caching, not a complete offline corpus download:
uncached queries, server-rendered lesson pages, and uncached route navigation
still need a connection. Local learner records stay in separate IndexedDB storage
and independent exports remain their backup mechanism.

## Capabilities and Constraints

- Integrate the actual lessons and appendices of every registered book (HSK 1:
  15 lessons and an explicitly partial appendix; HSK 2: 15 lessons; HSK 3: 18
  lessons), discovered through `manifest.json` and book metadata. Never add absent lessons.
- Preserve canonical IDs, source section order, repeated section types, printed
  pinyin, null fields, extraction status, verification metadata, and recorded
  issues across the corpus and the `/lessons` reader (Paged by default, Full page
  via layout toggle). Interactive steps in Express Learn's classic runner select
  core and optional sections while preserving source-order subsequences.
- Source content is read-only. Transcription corrections are a separate workflow.
- Do not invent textbook pronunciations, source translations, audio, answer keys,
  illustrations, HSK levels, or claims of verified transcription. Owner-authored
  or derived practice keys are separate app-added data: they carry explicit
  provenance, are never labeled as textbook keys, and are never shown before
  submission.
- Owner-approved app-added English learning aids remain separate from canonical
  records. Their provenance is documented rather than repeated in study-screen
  disclaimers. Supplied source English takes precedence; ambiguous wording must
  be identified rather than silently corrected. Added English does not supply
  missing exercises or answer keys.
- Only core lesson sections contribute to required study progress (`lessonProgress`),
  read and written across the book and Express Learn's **by lesson** path. Optional
  work and unavailable source material do not; existing records and saved
  positions remain accessible without destructive migrations.
- Save exercise responses only under existing canonical IDs in Express Learn
  (the book displays source exercises as printed with a **Practise this** link
  and no answer fields). Interactive exercises step one prompt at a time using
  tappable choices or word banks when a key exists (retaining a keyboard path) and
  check one answer at a time without revealing unattempted prompts. Missing
  answer keys mean personal ungraded or self-rated practice. Supplied keys produce
  deterministic client-side 0–100 practice feedback; scores never mark a section
  studied, enroll review cards, or change handwriting progress. Some source
  exercises lack IDs.
- Writing geometry is independently licensed third-party data. Its animations
  are not representations of the textbook's printed diagrams. Geometry loads
  from the served assets; it is not cached for offline use.
- The offline download system was removed by owner decision on 2026-10-14:
  `/downloads` and `/study` remain removed, and the old download and geometry
  stores remain dropped. The owner authorized separate, disposable Search and
  Express response caching on 2026-10-18; it is excluded from learner backups.
  Older backups still restore learner records while ignoring old download entries.
- Settings offers browser app installation: a native prompt when the browser
  supplies one, manual Android/desktop/Safari guidance otherwise, and an
  installed state in standalone windows. Production uses a stable app identity,
  standalone manifest, regular and maskable icons, and an Apple touch icon.
  Installation retains server authentication and does not synchronize learner
  records or bulk-download the corpus. Cached responses follow the policy above.
- Review enrolls automatically from learner records when Smart Queue is active
  (manual enrollment and flags remain, and Smart Queue can be undone or turned off);
  recognition and writing cards remain distinct.
- Learner bookmarks flag individual source sections, vocabulary, grammar, and
  sentences, or individual writing characters, for return visits. Flags are
  independent of study completion and live in local IndexedDB backups.
- Lessons and Writing share Express Learn's explicit device pronunciation:
  lesson titles, vocabulary, dialogue, listening-section Hanzi (labeled as device
  voice, not textbook recordings), and complete Chinese source text can be
  spoken; writing offers the selected character and resolved source word.
  Playback uses the same local Mandarin voice and speech rate, with no autoplay
  or study-progress changes. Selecting another character or lesson view stops it.
- Initials and finals in Lessons 1–3 also offer app-added recorded syllable
  examples. Printed pinyin and IPA remain unchanged. Each control shows its
  complete example syllable; it does not claim isolated-phoneme or textbook
  audio. The 55 Unlicense MP3s cover 56 source entries and load on demand from
  local static assets, independently of installed synthesis voices. Recordings
  and synthesized speech share play/stop cancellation and never autoplay.
- Core lesson sections (via Express **by lesson** and the reader) retain explicit
  **Mark studied** controls. Express grammar and sentences have their own explicit
  studied controls under canonical item IDs. Reading or flagging an item never
  finishes handwriting practice.
- Handwriting status is shared by Han character across Lessons, Express Learn,
  and Writing, regardless of the source entry used to start practice. Only an
  actually finished stroke quiz counts: zero mistakes is green; one or more
  mistakes is yellow; no finished attempt is neutral. The latest finished
  attempt determines the status; a later interrupted attempt does not erase it.
  A word is finished only after every distinct Han character is finished.
  These colors describe practice, not language proficiency or review scheduling.
- Source vocabulary search groups equivalent occurrences (same Hanzi, printed
  pinyin, definitions, part of speech, and measure words) into one result with
  links to each original occurrence. Different senses remain distinct. Canonical
  records and chapter lists retain their original IDs and source order.
- The owner confirmed authorization for private textbook hosting on 2026-10-15.
  Vercel previews and Production require Vercel Authentication; public textbook
  distribution remains excluded.

## Evidence on Hand

The corpus is at this repository root: `manifest.json`, `books/`, `schemas/`,
`generated/`, `reports/`, and Python retrieval/validation scripts. The actual
indexes contain 501 vocabulary entries, 54 grammar points, and 334 sentences.
`docs/kanban/reference/corpus-reconciliation.md` records scope differences and source anomalies.
The original PDF, HTML overview, licensed audio, and referenced diagrams are
not mounted. Existing source verification labels are metadata, not independent
proof of transcription accuracy.

The mounted book is **Developing Chinese (2nd Edition) Elementary Comprehensive
Course 1**, rather than *HSK Standard Course 1*. Neither manifest nor book
metadata declares an HSK level or syllabus version. The owner's requested HSK 1
organization is an app-curated study grouping, not a verified official alignment
of all 501 vocabulary records or all 54 grammar points.

Of 334 indexed sentence records, 304 lack source English translation and 54 lack
printed pinyin. Of 54 grammar points, 42 lack source English explanation. The
existing lesson-specific English learning aids provide exact-text matches for
the 304 untranslated sentence records and the 42 untranslated explanations in
this snapshot; they remain app-authored aids, not validated textbook translations.
These counts describe available records, not 334 independently usable sentences.

## Express Learn

Requested on 2026-10-14; implementation authorized on 2026-10-15; expanded on
2026-11-15 (Decision 6) to become the single interactive learning surface across
four entry paths while preserving canonical source boundaries.

- **By lesson:** lists the 15 mounted lessons in numeric order and plays a
  lesson's sections and exercises step-by-step on a phone, reading and writing
  `lessonProgress` under canonical section IDs (continuing any sections already
  studied). Each step keeps a **See in lesson** link to the canonical book.
- **Word list:** browse all mounted vocabulary by chapter, currently 1 through
  15, with Hanzi, original printed pinyin, supplied English meaning, and an
  explicit pronunciation control. Chapter discovery comes from the manifest and
  book lesson references; new mounted chapters require no frontend array change.
  Preserve main, supplementary, and proper-name groups and their source order.
- **Grammar:** a pattern index grouped into Word grammar, Phrase grammar, and
  Sentence grammar, with worked detail pages and source-backed interactive
  practice. Categories are reviewed app metadata attached to canonical grammar
  IDs; explanations, examples, and tables resolve from source records. A category
  must not imply the textbook explicitly used that classification.
- HSK labels identify app planets, each listing the books it covers. Official
  HSK alignment remains unverified until a named syllabus and item mapping are
  reviewed; the loaded book is kept as it teaches (D1), and the app records no
  alignment flag. Word list and Grammar retain full textbook
  coverage independently of the selected HSK collection.
- HSK 2 and later levels are configuration-driven planets (see the Express
  world below). Show configured unavailable levels as locked with no invented
  counts or sample lessons. Make them available only after their corpus and curation pass
  the same validation. Never relabel current records to populate a future level.
- In Word list, Grammar and the Lessons reader, all Chinese learning material
  resolves to canonical corpus records (the Express world below is the owner's
  scoped exception). Curated
  titles, category assignments, ordering, and eligibility decisions live in
  separate app metadata containing source references, not copied learning text.
  Reuse existing English aids with documented provenance and source-English
  precedence; add no external lessons or dictionary definitions. App-authored
  **Study tip** bubbles (tone-sandhi notes, usage hints, and Chinese fun facts)
  are owner-approved (2026-11-15) as separate curated data with visible
  **Study tip** attribution distinct from textbook content; printed pinyin stays
  as printed.
- Pronunciation is a separate synthetic aid generated from source Hanzi, labeled
  **Device pronunciation**. Start with the browser Web Speech API behind a small
  client adapter; it requires no JS library or backend speech service. Prefer
  a local Mandarin voice and report unavailable voices clearly. Printed pinyin
  remains authoritative; synthesis is not verified textbook audio and may differ
  on polyphonic characters. The app has no speaking or recording exercises:
  on-device recognition is missing in many browsers, so pronunciation is
  practised by listening (Listen and pick, tone listening, listening items) and
  never graded from the learner's voice. No feature—including the AI tutor—uses
  the microphone; remote speech providers remain a future decision.
- Previously loaded Search and Express responses can be reused from device cache.
  Uncached source material and lesson pages still require the private server.
  Express browsing does not mark lessons complete or enroll review cards automatically; existing
  vocabulary-review enrollment and character-writing actions remain explicit.
  Flagged-only filters apply to loaded collection entries; Load more retains
  reviewed pagination and lets the learner inspect the remaining entries.

### Reference and delivery boundary

HanziPro is the owner's interaction reference. Its public listing describes
vocabulary, grammar, topic lessons, and pronunciation; inspected screenshots
show grouped navigation and Chinese entries with adjacent sound controls.
Use a close functional adaptation within this app's established design system.
The exact three-branch menu comes from the owner's brief; public screenshots
do not independently establish every internal HanziPro screen.
[HanziPro App Store listing](https://apps.apple.com/us/app/hanzipro-learn-chinese/id6670532165).

The original planning request authorized the written brief. The 2026-10-15
implementation request also authorized feature code and the proposed five-slot
navigation. Corpus corrections, deployment, and commits remain separate work.

## Connected study workflow

Owner-authorized on 2026-10-17. Home resumes recent Lessons, Express material
or collection practice, Writing, and Review activity with its source reference
and saved position. The textbook continuation remains alongside other activity.
The five primary navigation destinations remain unchanged.

Express collections offer optional source-ordered recall sessions of up to 5,
8, or 10 entries. Supporting text is revealed explicitly; self-rated answers,
reveal state, and canonical references survive reload. Practice results do not
mark lessons studied, change handwriting status, or enroll review automatically.
Changed corpus or curation revisions require an explicit new session.

Review offers bounded sessions of at most ten cards, recognition/writing filters,
a searchable card browser, pause/resume with existing schedules, confirmed removal,
and atomic latest-rating undo. Guided writing retains the visible character;
Recall writing conceals the character and outline until requested and uses only
sufficient matching source-word meanings and printed whole-word pinyin. Stroke
feedback and learner recall ratings remain independent.

Home and Express link to one Flagged material library across words, grammar,
sentences, sections, and writing characters. It resolves all saved flags without
collection-pagination limits; unavailable references retain their flags.

Settings reports the last export initiated on this browser and how many study
records were created or updated since it. After ten changed records and seven
days without an export, Home may offer a reminder that can be dismissed for a
week. Download initiation is not proof that a backup file was kept. Device export
history is local to the browser and excluded from transferable learner backups.

IndexedDB version 5 adds the new stores without replacing earlier learner data.
Backups accept optional new records and review metadata while retaining support
for older exports.

## Mobile navigation

Since 2026-12-30 (red-to-ink redesign) phone and desktop share the same five tabs: Home, Lessons, World, Practice and Review. On desktop (from 760px) there is no header: a full-height rail holds the tabs with the count of due reviews, Vocabulary, Settings and the search field. On phones the header holds Search and Settings. The theme is changed in Settings.

Owner-authorized on 2026-11-03. The five phone tabs are Home, Lessons, Express,
Practice and Review (owner change 2026-11-19: Search left the bar because the
header carries it; Learn is no longer a tab). Practice groups Handwriting and
Quiz. Search opens the existing source vocabulary lookup from the header.
The hubs preserve direct activity entry and offer continuation from the existing
saved study-position records. The Quiz setup retains its unfinished-run resume.
Home keeps its current continuation and opens on the word that has waited longest. Grouping entry points
never combines completion, review enrollment, handwriting status, or quiz results.
Existing URLs and records remain valid.

## Quiz

Requested by the owner on 2026-11-03. `/quiz` offers Flash cards, Fill in the
blanks, Multiple choice, Listen and pick, Pair lanterns, Sentence scramble, and
Tone lantern for chosen chapters or all chapters shuffled, with lanterns as health, combo scoring, a speed bonus, and 50/50,
Shield, and Skip power-ups.

- Flash cards and word-recognition multiple choice derive from canonical
  vocabulary records (Hanzi, printed pinyin, supplied English). Proper names,
  surnames, and affix patterns are not drilled.
- Listen and pick speaks a drillable word with the same local device
  pronunciation as Express (explicit tap or Space, no autoplay) and offers four
  Hanzi whose printed pinyin all differ. It needs a local Mandarin voice; without
  one the game states that and cannot start. Printed pinyin and meaning appear
  only after answering.
- Tone lantern speaks a word the same way and asks for its tone pattern
  (1st, 2nd, 3rd, 4th, neutral per syllable) among four patterns of the same
  length. The pattern comes only from the diacritics in the printed pinyin, so
  it drills words of up to four syllables whose pinyin splits cleanly, and skips
  words a voice would pronounce differently: 一 and 不, erhua, a leading neutral
  syllable, and two third tones in a row. It needs a local Mandarin voice, and
  device voices vary in how clearly they render tones, so playback is repeatable.
  Printed pinyin and meaning appear only after answering.
- Pair lanterns shows a board of 4 (Easy), 5 (Medium), or 6 (Hard) words with
  their meanings in two shuffled columns. The learner taps a word, then its
  meaning. Each wrong link puts out a lantern at once (or spends the Shield)
  and resets the combo; clearing the board scores like one question. The
  Questions length counts words, so a 10-word run is two boards. Boards use
  canonical vocabulary only and never place near-synonymous meanings together.
  Easy boards print pinyin on each word; Medium and Hard reveal it on a match.
  A board in progress is not saved: reloading restarts the board, while lanterns
  already lost stay lost. 50/50 does not apply to boards.
- Sentence scramble gives the supplied English line and word tiles to put in
  order. Tiles come from the longest taught vocabulary words in the sentence
  (a sentence must give 3 to 8 tiles). Sentences are textbook source sentences
  with supplied English, plus the app-authored fill-in sentences completed with
  their answers; only a sentence that matches a source sentence shows printed
  pinyin, and app-authored sentences never get any. Medium adds one extra tile
  and Hard two, which 50/50 removes. Only the printed order is accepted.
- Situational multiple choice and fill-in sentences are app-authored practice
  data in `lib/quiz/bank/lNN.json`, marked `provenance: app-authored` and keyed
  to canonical vocabulary and sentence IDs. They are not textbook answer keys.
  `bun run quiz:check` (part of `build`) rejects any Han character not taught by
  that chapter or earlier, any tone-marked pinyin, and answers that do not
  spell their vocabulary entry. Sentences matching a source sentence exactly
  link it, and then show its printed pinyin and supplied English instead of the
  authored line. App-authored sentences never receive invented pinyin.
- Finished runs are kept in IndexedDB `quizResults` (version 8) and included in
  learner backups; older backups without them still restore. The one unfinished
  run (`quizSessions`) resumes on this device only and is not exported.
- Quiz results never mark lessons studied, enroll review cards, change
  handwriting status, or count toward the backup reminder.

Settings (2026-11-16) also carries: lesson layout, tone colours in pinyin,
"Open lessons where I left off" (gates `?resume`), the daily writing goal (3, 5
or 10 characters), quiz defaults (the saved quiz setup's difficulty, length and
lanterns), the daily fun fact, playing a word when its sheet opens, and
Celebrations (Full, Subtle, Off; the device's reduced-motion setting always
wins). Each is a backed-up preference with a default; older backups restore to
the defaults.

## Express world, 2026-11-17

Owner decisions (D1 to D10 and G1 to G9) that replace the four Express paths with one world.
The world is what `/express` serves; the earlier classic hub, lesson runner,
and `config.yaml` switch have been retired. Old `/express/lessons` bookmarks
redirect to `/express` or the matching region (`/express/hsk-1/rNN`), while
`/express/lessons/N?item=<id>` redirects to the lesson reader with that
exercise opened for practice (`/lessons/N?practice=<id>#source-<id>`). In the
lesson reader, each textbook exercise stays on the lesson page and toggles
interactive practice inline via **Practise this**.

- **Hierarchy.** Planet (an HSK level) → region (a book lesson) → levels, an
  assessment after every third level, and one boss. The loaded book,
  *Developing Chinese (2nd Ed.) Elementary Comprehensive Course 1*, is the HSK 1
  planet and its 15 lessons are its 15 regions. Planets are configuration
  (`lib/express/world/planets.json`): HSK 2 and later are locked, have no books
  and no content, and a later official, legally obtained book is mounted by
  configuration and authored content only. The syllabus size (HSK 3.0 or the
  older six levels) is undecided and is the length of that list.
- **No forced order.** Every region and level of a published planet is open;
  replaying is always allowed; there is no placement test.
- **Express may diverge from the book; the Lessons reader may not.** In Express
  only, the owner is the author: example sentences, tone practice, character
  names, fun facts, grammar explanations and exercises may be newly written.
  The **vocabulary** taught stays the book's, and nothing may cross planets.
  Authored text is labelled `"origin": "authored"` and shown as app-written,
  never as textbook text; records quoting the book carry `"origin": "source"`
  and the canonical id. The Lessons reader, Word list, Grammar pages and the
  corpus keep the source-fidelity rules above unchanged. No external reviewer
  checks authored Chinese for now. Ge-chan is the protagonist and a small app
  cast (`content/express/cast.json`) replaces the book's characters in Express.
- **Vocabulary scope.** A region's authored text and items may use only words
  taught in its own lesson or an earlier lesson of the same planet, plus its
  cast names and an explicit per-region allowlist. `bun run corpus:check` (and
  so `bun run build`) enforces this with `scripts/validate-express-content.mjs`,
  together with answer keys, node structure, boss and assessment pool size and
  cast references.
- **Scoring.** Every item in an assessment or boss is scored; levels use the
  same items with feedback and no grade. Items are worth 1 point; a match-pairs
  set is one point earned only when every pair is right; a handwritten
  character is 1 point scaled by its stroke mistakes (0 → 100%, 1 → 80%,
  2 → 70%, 3 → 60%, 4 or more → 0%), taking the mistake count of the writing
  checker (hints do not add mistakes there, so they do not here). Score =
  round(100 × earned / possible). There is no speaking item anywhere.
- **Boss and progress.** The boss pass mark is 75 on the displayed (rounded)
  score; below it the region shows "Boss not defeated" and may be retried
  without limit. A region is cleared by a best boss score of 75 or more and a
  planet is complete when every region is cleared. A level is done when its last
  step is reached. An assessment shows its answer key after scoring, keeps only
  its best score and never counts toward progress. Boss and assessment papers
  are drawn with a stored seed from a pool larger than one paper, so a resume
  shows the same paper and a retry a new one. Lifelines are deferred.
- **Storage.** Express world progress lives in IndexedDB version 9
  (`worldNodes`, `worldAttempts`, and the device-only `worldSessions`); nodes
  and finished attempts are in backups and older backups import unchanged.
  Express progress is separate from Lessons progress (`lessonProgress`).
- **Offline and sound.** The region API (`/api/corpus/express/regions/…`) keeps
  `Cache-Control: private, no-store` and stays excluded from Service Worker
  runtime caching (`app/sw.ts`); once fetched online, the client reuses the
  existing bounded `sourceCache` IndexedDB cache for up to seven days
  (invalidated by corpus or content revision and clearable in Settings).
  Uncached regions or document reloads offline show a connection/offline notice
  with Retry. Handwriting items still read stroke geometry from served assets;
  if stroke data fails offline in a cached region, levels offer Retry and
  assessments/bosses also allow skipping the item for zero points so the rest
  of the paper remains submittable. Synthesised Web Audio sound effects (with a
  Settings toggle) run on answer feedback, level clear, boss hit, and boss
  defeat regardless of reduced-motion preferences unless toggled off.

## Product Principles

Owner-directed copy cleanup on 2026-10-15 removes repetitive disclaimer blocks
from Settings, Lessons, Express, Writing, and installation. Attribution and
source limitations remain in documentation and shipped license files, not
repeated throughout study. Source metadata and provenance (canonical IDs, pages,
extraction method, audio-track numbers) are a developer tool shown only outside
production; preserve them in the corpus and keep partial-content marks,
ungraded-practice status, missing-content states, and actionable connection,
playback, storage, backup, and destructive-action guidance. Device pronunciation
keeps its availability status and names the device voice in each control's
label and tooltip rather than in a sentence on the page; Voice setup and Recheck appear only when
unavailable or failed. Recording notices render only for playback errors.

- Source truth governs content and availability.
- Return the learner to the current task with progress intact.
- Make missing content and ungraded outcomes understandable.
- Keep personal learning records local and separate from source content.
- Say what needs a connection instead of implying study that is not available.

## Owner-directed changes, 2026-11-15

- **Platform spirit:** mobile-first for a thumb on a phone (desktop is the
  adaptation), one small interactive thing at a time, and fun like a gamified
  app rather than a digital book or multi-field homework worksheet.
- **One interactive page, one book (Decision 6):** Textbook lessons (`/lessons`)
  is the canonical book (Paged by default, Full page via layout toggle; no
  answer fields or scoring; exercises link out with **Practise this**; listening
  sections play the textbook recording when its private file is present, otherwise
  labelled device pronunciation). Express Learn (`/express`)
  absorbs the Learning view as its **by lesson** path and hosts all stepped,
  checked, stamped, or scored learning alongside Word list and Grammar,
  linked back with **See in lesson** and preserving `lessonProgress`.
- Review enrolls automatically from the learner's own records (quiz misses,
  flags, handwriting mistakes, studied lessons), with a visible explanation, an
  undo and an off switch. Manual enrollment and flags remain. This supersedes
  earlier statements that review enrollment is only ever explicit.
- The AI tutor is disabled by default behind `NEXT_PUBLIC_TUTOR_ENABLED`.
- Visual direction changed from "Bilingual exhibition labels" to "The copybook"
  with the "Ink, paper and cinnabar" palette (indigo ink `#1f2a44`, paper
  `#f4f4f0`, grid green, cinnabar seal) and role-based corners (`0px` cells and
  seals, `8px` surfaces, `12px` pressable controls with a collapsing 3px bottom
  edge); see DESIGN.md.

## Owner-directed redesign, 2026-12-30: red to ink

Supersedes the visual direction above for the study app. A character is red while
it is to trace and turns black as it is remembered, by the stability of its saved
review card. Home shows the whole open book as one page of characters. Lessons are
objects from their own texts, and texts are printed on matching papers. Opening a
lesson, inking on Home or winning in the World never counts as remembering a word.
The Express World keeps its painted look. See DESIGN.md.

## Owner-directed removals, 2026-11-17

Learner-facing surfaces hide these textbook items in the rendering layer
(`lib/lessons/hidden-sections.ts`); the canonical corpus, IDs and indexes are
unchanged, and printed exercise numbers are not renumbered.

- **Tone drills:** the three four-tone chants (`dc2-ec1-l01-pe02`,
  `dc2-ec1-l02-pe02`, `dc2-ec1-l03-pe02`) are hidden from the Lessons reader
  (Paged and Full page), its minimap and counts, and the Express by-lesson
  runner. The rest of each phonetics exercise section stays.
- **Pair and group work:** no activity that needs two or more people is shown
  (partner spelling, "ask each other", small-group Q&A, and the partner
  "Dialogue practice" exercise `dc2-ec1-l04-ex07`). Solo-usable drills from
  the textbook's in-class activity sections stay as ordinary **Practice**
  sections; the "class activity" name no longer appears in the UI. The
  vocabulary category "Classroom expression" is unchanged. Per-item decisions
  live in `lib/lessons/hidden-sections.ts`.
- **Specialized HSK topics:** the Topics path, its curated collections (including
  the 40 essential sentences), the topic data and every code dependency are gone:
  Express routes and API, the Express hub tile, Review topic-sentence queueing
  and the Home description. `/express/topics/*` redirects permanently to
  `/express`. Old backups that hold topic practice sessions or topic study
  destinations still import; saved places inside topics are ignored by Home, and
  sentence review cards already created from topics stay as ordinary sentence
  cards. Flagged had no topic category, so it is unchanged, and the tutor prompt
  only mentions HSK preparation in general, so it is unchanged. The earlier
  "Specialized HSK topics" and "Curated topics only" statements are withdrawn.

## Accessibility & Inclusion

Use readable Chinese-capable typography, preserve tone marks and ü, label Chinese
content with its language, provide keyboard access and visible focus, target
44px touch controls, and respect reduced motion. Restrict drawing touch handling
to the writing surface so ordinary page scrolling stays available.
