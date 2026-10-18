# Express Learn: product brief and implementation plan

Planning record: 2026-10-14. Implementation requested and delivered on 2026-10-15.
The original planning scope below is retained for context; current implementation
and acceptance evidence are recorded in [Express acceptance](express-acceptance.md).
Owners of durable context: [PRODUCT.md](../../../PRODUCT.md) and [DESIGN.md](../../../DESIGN.md).

## 1. Job, outcome, and confirmed scope

The owner studies Chinese independently, primarily on a phone. Express Learn
provides a short route to a word, grammar explanation, or useful everyday
expression without navigating a whole chapter. Success means choosing a study
group, reading its real source material, optionally hearing device pronunciation,
and opening the original lesson or existing practice from the same record.

The requested menu has exactly three branches: Word list, Grammar, and Specialized
HSK topics. Word list includes the current chapters 1 through 15. Grammar offers
Word grammar, Phrase grammar, and Sentence grammar. Specialized topics begin with
an app-curated HSK 1 collection, including 40 essential sentences and everyday
topic groups; configured HSK 2, HSK 3, and later collections are future content.

The owner confirmed **curated topics only**. Collections are shared editorial
selections. No recommendation engine, user-created topics, preference-based topic
ranking, generated personal introductions, or new learner-profile database is
needed. Existing local settings and explicit vocabulary review remain available.

This pass changes only PRODUCT.md, DESIGN.md, and this plan. It implements no
application code, canonical corpus edits, new dependencies, or deployment.
The plan serves as the planning surface brief; no implementation direction
contract or hidden Impeccable artifact is created in this pass.

## 2. Reference research and selected direction

Research used the developer's [HanziPro listing](https://tarsgo.itch.io/hanzipro)
and [App Store listing](https://apps.apple.com/us/app/hanzipro-learn-chinese/id6670532165).
The listings support vocabulary, grammar, topic study, and pronunciation. Current
Apple screenshots were downloaded and visually inspected: grouped learning
choices, search scopes, Chinese entries with nearby pronunciation, and focused
review. An older pronunciation screenshot shows topic-based word cards.

The selected direction closely adapts this learning structure and direct sound
affordance using the existing teal/mint system. The requested three-branch menu
is the owner's specification. The public screenshots do not verify HanziPro's
entire internal Express or grammar hierarchy; this plan does not claim exact
screen-by-screen reproduction. No reference lesson text or visual asset becomes
application content.

For topic organization, [Chinese Zero to Hero's own HSK 1 curriculum](https://courses.chinesezerotohero.com/p/hsk-1-course)
provides a useful comparison: introductions, family and age, dates, drinks,
locations, time, and abilities are practical beginner tasks. Its course uses a
different textbook. The recommendations below are our editorial inference from
that task-oriented structure and the mounted corpus, not imported curriculum or
proof of official HSK alignment.

The visual world is already established: Bilingual exhibition labels, shadcn/ui
controls, Lucide icons, flat white panels, and readable Chinese/pinyin grouping.
The supplied hierarchy resolves composition sufficiently for a planning brief;
an alternative visual-world workshop is unnecessary. The working screen's job is
to operate a study catalog; material details prioritize reading comprehension.

## 3. Verified repository facts and consequences

| Evidence | Current finding | Implementation consequence |
| --- | --- | --- |
| `manifest.json`, `books/dc2-ec1/book.json` | Developing Chinese, 15 mounted lessons; lessons 16 through 30 absent; partial appendix | Discover chapters from lesson references, never planned TOC totals or a fixed array. |
| Book and manifest metadata | No HSK level or syllabus version | Store HSK curation and alignment status in app metadata; retain the real textbook identity. |
| `generated/vocabulary-index.json` | 501 distinct IDs, all with printed pinyin and English definitions | All-chapter Word list can be complete; keep repeated words as distinct occurrences. |
| `generated/grammar-index.json` | 54 distinct points; 42 lack source English explanation | Classify by reviewed metadata and reuse labeled existing English aids. |
| `generated/sentence-index.json` | 334 distinct IDs; 54 lack pinyin; 304 lack source English | Candidate inventory is heterogeneous and cannot automatically become 334 essential sentences. |
| Sentence types | 191 dialogue lines, 26 passage lines, 81 comprehension questions, 30 classroom expressions, 6 grammar examples | Review usefulness and context; exclude incomplete questions, fragments, and unsuitable classroom prompts from essentials. |
| `lib/learning/translations/l*.ts` | Exact-text aid matches exist for all 304 untranslated sentence records and all 42 untranslated grammar explanations in this snapshot | Reuse aids without rewriting canonical nulls; matching is not independent quality verification. |
| `components/layout/AppShell.tsx` | Home, Lessons, Vocabulary, Writing, Review are the five primary destinations | Search currently occupies the freed Downloads capacity; resolve placement explicitly. |
| `lib/corpus/repository.ts` | Book selection and ID lookup are tied to `dc2-ec1`; search caps results at 50 | Add complete browsing and explicit book discovery; do not implement a catalog by empty-query search. |
| `scripts/build_indexes.py` | Canonical index builder uses a fixed current-book directory; vocabulary index sorts by Hanzi | Express must discover book references and resolve source order rather than inherit alphabetical index order. |
| `lib/corpus/version.server.ts` | Corpus revision covers current source inputs, excluding new curation and English aids | Keep canonical revision and add a separate Express revision for derived metadata and aid changes. |
| `lib/storage/db.client.ts`, `app/sw.ts` | Dexie v3 removed download stores; source reading remains online | No download restoration or new local corpus cache. |

All counts were read from this checkout. Structural metadata and existing
`human_verified` labels do not independently verify transcription. Historical
screenshots under `.impeccable/critique/evidence-2026-10-14/` were inspected for
visual identity, but contain removed Downloads UI and older navigation. Current
code governs navigation, breakpoints, and component status.

## 4. Proposed navigation and screen flow

| Surface | Proposed route | Contents and primary action |
| --- | --- | --- |
| Express hub | `/express` | Three branch rows plus a visible Search source link. |
| Chapter catalog | `/express/words` | Discovered book/chapter rows, source titles, real vocabulary counts. |
| Chapter words | `/express/words/[bookId]/[lessonNumber]` | Labeled chapter selector, grouped words, optional scoped search, sound and details. |
| Grammar catalog | `/express/grammar` | Word, Phrase, and Sentence grammar with reviewed counts. |
| Grammar group | `/express/grammar/[category]?book=dc2-ec1` | Source-backed points in chapter/source order, with chapter filtering. |
| Grammar detail | `/express/grammar/[category]/[pointId]?book=dc2-ec1` | Explanation, tables, actual examples, relevant source link. |
| HSK collections | `/express/topics` | Configured levels in numeric order with availability text. |
| Level topics | `/express/topics/[courseId]` | Source/coverage note, essentials collection, everyday topic rows. |
| Topic material | `/express/topics/[courseId]/[topicId]` | Ordered sentences and relevant vocabulary, with source context and pronunciation. |

Use a stable course ID such as `hsk-1-curated` separately from its HSK number and
display name. Multiple books can later contribute to a collection without
changing topic routes or interpreting a book's ID as an HSK level.

Proposed primary navigation: **Home, Read, Express, Write, Review**. Express Learn
is the desktop label and Express the phone label. Move Vocabulary to the secondary
desktop rail and retain `/vocabulary` as source search. Express exposes Search
source on every branch, so phone access remains straightforward. Keep the Home
source-search entry. Never squeeze six primary items into the existing phone bar.
This placement requires confirmation before code work because current Search
occupies the historical Downloads position. Downloads and Study routes stay removed.

Nested Express routes select Express via `aria-current`. Search keeps Vocabulary
selection on desktop and provides a visible Back to Express entry for phone
users. Canonical lesson links use `/lessons/[lessonNumber]#[sectionId]` for the
current book. Encapsulate that mapping in a source-link helper so later books
can gain disambiguated lesson routes without hand-built links across features.

Back navigation retains category, chapter, filter, and list position. Encode
chapter/filter scope in URLs; use browser history and, if necessary, ephemeral
session restoration for scroll. Express browsing writes no lesson completion.
Opening a vocabulary record reuses explicit review enrollment and character
practice. Sentence review and new grammar drills are later features.

## 5. Curated topic catalog and editorial rules

All listed lessons are candidate sources, not approved membership of every item
in those lessons. Resolve exact canonical IDs during curation. Topic titles are
app navigation metadata; lesson names and study content remain source supplied.

| Topic | Intended practical task | Candidate source lessons |
| --- | --- | --- |
| Personal information | Names, nationality, introductions | 2, 3, 4 |
| Social | Greetings, politeness, thanks, everyday questions | 1, 2, 3, 10, 11 |
| Family and people | Family size, relationships, classmates | 5, 11 |
| Objects | Identify possessions and everyday things | 6, 13, 14 |
| Numbers and prices | Quantities, measure words, costs | 5, 6, 14 |
| Time and dates | Date, birthday, clock time, schedules | 8, 9, 11 |
| Places and directions | Ask where something is or where to go | 7, 11, 13 |
| Food and drinks | Shopping for food, meals, tea and coffee | 6, 11, 12 |
| Study and languages | Describe what you study and classroom needs | 3, 4, 15 |
| Daily plans and invitations | Ask about availability and suggest an activity | 9, 10 |
| Interests and abilities | Likes, activities, what someone can do | 12, 15 |
| Home and clothing | Housing and clothing-related exchanges | 13, 14 |

These extend the requested categories where local material supports them. Health
may become a small topic if review finds enough independently useful material in
lesson 14. Weather or other familiar app categories do not get fabricated content
merely because reference curricula contain them. Display only published topics;
editorial drafts remain separate from upcoming HSK level notices.

**40 essential sentences selection:**

1. Inventory canonical dialogue/passages, standalone expressions, and grammar
   examples. Preserve source spelling, pinyin, IDs, and English nulls.
2. Select complete, useful utterances across the published topics. Context-bound
   dialogue can carry its adjacent source turn; do not rewrite names, concatenate
   fragments, or create a generalized version absent from the source.
3. Review duplicates by normalized text for comparison only, retaining original
   displayed bytes. Keep one representative occurrence in essentials and preserve
   other occurrences as source references. Forty different IDs alone is insufficient.
4. Check pinyin and synthetic pronunciation eligibility per item. Missing pinyin
   stays missing; choose another source sentence when supplied pinyin is required
   for the essentials selection. Reading remains possible without device audio.
5. Review existing app English against the selected context. Missing or ambiguous
   aids stay explicit; never fetch a third-party translation to complete the set.
6. Record 40 approved primary source IDs, ordered deliberately, with topic tags,
   inclusion rationale, and any required context references. Validate every link.
7. Publish the exact title only with 40 distinct approved source utterances. A
   smaller draft displays its actual count and remaining coverage; failure to reach
   40 is an editorial gap, not authorization to invent content.

**Grammar classification:** give each of the current 54 canonical points one
reviewed primary category; optional secondary tags allow cross-reference. Word
grammar covers individual-word usage, Phrase grammar covers combinations such as
attributives and prepositional constructions, and Sentence grammar covers whole
sentence structures and question patterns. Use documented classification criteria
and canonical IDs, not keyword guesses from heading text. For example, inspect
`dc2-ec1-l07-g02` (position words), `dc2-ec1-l08-g05` (attributives and 的), and
`dc2-ec1-l04-g01` (S+V+O) as initial review candidates. New unclassified points
remain visible through the source reader and coverage reporting until reviewed.
Do not silently classify every future point into an arbitrary default category.

## 6. Backend and content derivation

Backend means the existing private Next.js corpus service and deterministic
derivation tooling. No Express.js service, backend database, account system, or
cloud synchronization is needed.

### Source and app metadata boundaries

Proposed app-owned inputs under `lib/express/curation/`:

- `courses.json`: course ID, display HSK number, order, status, contributing
  book IDs, source scope, and explicit alignment status (`unverified` initially).
  Only a reviewed mapping may record a named HSK syllabus/version as aligned.
- `grammar.json`: book/point ID, primary category, secondary tags, review status,
  and classification rationale. No copied explanations or examples.
- `topics.json`: stable topic IDs, navigation titles, course membership, order,
  review status, and canonical source references with optional context references.
  Essentials is a collection of references with target count 40, not a text array.

An app-owned JSON schema validates these inputs separately from `schemas/`, whose
files describe the canonical corpus. Metadata may contain UI labels and editorial
rationale but must not duplicate Chinese learning text, pinyin, definitions, or
translations. Only source records and existing attributed English aids supply
material visible to the learner.

Add `scripts/build_express_catalog.py`. It reads manifest-discovered book and lesson
references, resolves canonical records, validates curation, and emits an app-derived
`generated/express-catalog.json` with locators, source-order positions, reviewed
memberships, counts, coverage, and bound source revision. Generation runs offline
against an explicit corpus root with a separate output path; production requests
never write to a private mount. The artifact remains server-side and is excluded
from public assets and service-worker precache. Repeated generation with unchanged
inputs must produce identical output. Do not use wall-clock timestamps as revisions.

Do not hand-edit generated files or silently rewrite existing canonical indexes.
If the current index builder needs multi-book support, change its discovery logic
and verify unchanged current-book output before regeneration. The new Express
generator must already walk manifest/book references rather than a literal folder
or a `1..15` loop.

### Repository and projection

Add `lib/express/types.ts`, `catalog.server.ts`, and `projection.server.ts` with
`server-only` boundaries for filesystem access. Reuse `createRepository`, corpus
validators, path confinement, canonical resolution, and API envelope semantics.
An index or curation reference is discoverability evidence; canonical records
remain the content authority.

First support complete current-book browsing. Refactor explicit book discovery
with a backwards-compatible default of `dc2-ec1` for existing callers. New service
methods accept book IDs resolved from the manifest. Record locators handle ID
lookup instead of teaching every new feature a `dc2-ec1-lNN-*` regex. Audit
`repository.ts`, `version.server.ts`, item API validation, source links, and
translation loaders together before making a second book available. Numeric
lesson IDs alone cannot disambiguate chapters across books.

Return a typed projection with source locator (book, lesson, section, item),
canonical content, source metadata, verification/issues, and separate aid fields.
The displayed meaning has provenance `source`, `learning_aid`, or `unavailable`.
English matching uses lesson-specific exact source text, source English wins,
and no normalized lookup overwrites ambiguous content. Do not assume `topic_en`
is English: early grammar records contain printed pinyin in that field. Preserve
tables, non-array examples, and observed nested structures via existing narrowing
helpers rather than imposing stronger content types than the schema supports.

Sort chapters numerically from book references and words by source section and
entry position. Keep repeated occurrences and source groups. Grammar sorts by
chapter, section position, and point position. Topics use reviewed collection
order. Grammar examples without canonical IDs require parent-record locators;
never create an ID eligible for learner-record writes.

Revision identity separates three inputs: existing `corpus_revision` for source
bytes, an `express_revision` for curation/derived catalog and relevant English-aid
content, and existing `content_sha256` for the response data. Bind the generated
catalog to the canonical revision and reject stale joins with a clear source
availability error. Include Express revision in browsing cursors. Scope any server
memoization to book plus revisions, keep it source-only, and restart/rebuild after
intentional corpus changes as existing repository policy requires.

### Proposed read-only API contract

| GET route | Inputs | Result |
| --- | --- | --- |
| `/api/corpus/express` | None | Books/chapters, grammar category counts, configured courses and availability. |
| `/api/corpus/express/words` | `book`, `lesson`, optional `q`, `language`, `after`, `limit` | Complete pageable chapter vocabulary with source grouping and order. |
| `/api/corpus/express/grammar` | `book`, `category`, optional `lesson`, `q`, `after`, `limit` | Reviewed grammar projections, preserving source explanations and structures. |
| `/api/corpus/express/topics/[courseId]` | None | Published topic descriptors, counts, coverage, alignment status. |
| `/api/corpus/express/topics/[courseId]/[topicId]` | Optional `after`, `limit` | Ordered canonical topic entries plus required source context. |

Grammar detail resolves its canonical point through the shared projection service
or existing item API, validating course/category membership separately. Reuse
the existing source-search endpoint for Search source; do not change its current
30/50-result contract merely to make Word list work.

Proposed browse limit: 50 by default, bounded to 100. A revision-bound opaque cursor
contains a source-order position and scope; validate it as data, never a file path.
Responses use the existing envelope plus Express revision and `coverage` with
available/returned counts, omitted/unclassified counts where relevant, and
`next_cursor`. The current chapter size must not accidentally hide the 51st word
or a future chapter. Search on English aids is explicitly attributed and stays
within Express; canonical source search retains its documented source semantics.

Validate query enums, IDs, limits, and mounted membership before file access.
Return 400 for malformed queries, 404 for unknown/unpublished resources, 409 for
an otherwise valid cursor from an old revision (client restarts the list), and
503 for source/derivation failures. Configured Upcoming levels are represented
in the catalog; their unavailable material is not a successful empty lesson.
Use private/no-store headers on successes and errors, sanitized error messages,
and the existing Node route runtime. Read the installed Next.js route/server-client
guides again when implementing; this checkout uses Next.js 16.4.0 and asynchronous
route params. Corpus routes and pages must not prerender private learning payloads
into public build assets.

## 7. Frontend and pronunciation implementation

Add thin route pages under `app/express/` and feature compositions under
`components/express/`: `ExpressHub`, `ExpressWordList`, `ExpressGrammarCatalog`,
`ExpressGrammarDetail`, `ExpressTopicCatalog`, and `ExpressTopicReader`. Fetch
private projections at request time. Keep speech, filtering, overlays, and local
record access in client components; server content access stays separate.

Use existing `Card`, `Separator`, `Badge`, `Button`, `Select`, `Input`, `Sheet`,
`Skeleton`, `Empty`, and `StudyAlert`. Top-level branches are navigable pages,
not tabs pretending to be routes. Preserve URLs and browser history. Introduce
shared variants only when a repeated need exists, and check official registry
provenance when adding a primitive. Use Lucide `Zap`, `Volume2`, and `Square`.

Refactor vocabulary presentation only as needed for a shared sibling detail
trigger and sound control; avoid nested buttons inside the existing clickable
VocabularyList row. Retain its source details, writing links, review duplicate
checks, and corpus-revision checks. Honor current text-size and meaning visibility
preferences on Express entries. Load only required chapter/topic aid dictionaries;
do not import all lesson content into a client bundle to filter it there.

Implement `lib/audio/pronunciation.client.ts` and a shared `PronunciationButton`.
Recommended first backend: native Web Speech API, with a replaceable adapter and
no added JS dependency. The [MDN speech controller documentation](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis)
and [Web Speech specification](https://wicg.github.io/speech-api/) describe the
required voice and utterance interfaces. An audio-file playback library alone
cannot synthesize missing Mandarin recordings.

- Discover voices immediately with `getVoices()` and update on `voiceschanged`.
  Use Mandarin locale matching; do not treat every Chinese locale as Mandarin.
- Initially select a compatible local voice (`localService`); keep remote voices
  unavailable until a separate provider/privacy decision. Voice inventory is
  device dependent, so sound availability cannot be promised universally.
- Speak the original Hanzi, with its matching locale and moderate rate. Keep
  printed pinyin visible; do not synthesize Latin pinyin or rewrite it to match
  the voice. Polyphonic words and source-specific readings need manual checking.
- Separate `unsupported`, `loading_voices`, `ready`, `speaking`, `unavailable`,
  and `error` states. Wait only a bounded interval for delayed discovery and
  provide recheck guidance when no compatible local voice exists.
- Start only from an explicit user action. Cancel previous speech before a new
  item, cancel on route change/unmount, and protect current feedback from stale
  completion events. Provide Stop without moving focus.
- Label sound Device pronunciation. The first release is normal-speed playback
  plus Stop; adjustable rate can follow if requested. Expose no microphone,
  recognition scoring, autoplay queue, or claim of recorded textbook audio.
- Exclude bare grammar patterns and ellipsis-only fragments from speech unless
  an actual pronounceable canonical example is selected. Keep reading available
  when audio is absent or fails.

The local-service distinction is documented in [MDN's voice property reference](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService).
If consistently available sound on every target phone becomes mandatory, evaluate
licensed recordings or a separately approved TTS provider after physical-device
testing. Never silently introduce external speech calls as fallback.

## 8. Material states, responsiveness, and accessibility

| State | Learner-facing behavior |
| --- | --- |
| Loading | Stable list skeleton and busy status; no premature empty message. |
| Source available | Actual chapter/category/topic count and readable learning rows. |
| No search matches | Clear scoped no-results text; clear filter/search action. |
| Source unreachable or invalid | Error alert with retry; keep the selected scope. |
| Cursor revision changed | Explain refreshed material and restart pagination safely. |
| Upcoming level | Visible Upcoming status; no misleading practice action or count. |
| Partial/unclassified coverage | Actual count and compact coverage note; source access remains possible. |
| Pinyin or English absent | Explicit field absence; preserve null and never fill from external sources. |
| App English used | One visible attribution plus per-item provenance in details; source English takes precedence. |
| Sound unavailable | Reading works; label Pronunciation unavailable with concise setup/recheck guidance. |
| Sound active/failing | Stop action or recoverable failure, with restrained status announcement. |

Phone uses one column and five main destinations, with safe-area padding. Tablet
retains a single content column when the rail reduces available width. Desktop may
place chapter navigation beside material at the existing wide breakpoint when
it fits. Use shrinkable tracks and wrapping text; test 320px phones, short-height
phones, 760/768/820px tablet widths, desktop, and increased text size. Tables scroll
within their region rather than widening the page.

Keep Chinese language attributes, complete tone marks and ü, visible field labels,
44px targets, keyboard-accessible selectors and actions, and focus restoration
after sheets. Source links and sound controls have distinct names. Motion follows
existing reduced-motion behavior. Audio is supplementary to visible content.

## 9. Delivery sequence and acceptance gates

| Phase | Work and likely ownership | Exit evidence |
| --- | --- | --- |
| 1. Source and editorial inventory | Corpus/backend: source locators, reviewed grammar mapping, topic candidates, 40-sentence selection; metadata/schema under `lib/express/curation/` | All 54 current grammar points classified; every published member resolves; 40 distinct useful essentials or honest draft gap; HSK alignment explicitly unverified. |
| 2. Derivation and private service | Backend: generator, catalog/projection modules, book discovery, revisions, complete pagination, APIs | Deterministic artifact, canonical text fidelity, stale-reference rejection, bounded safe requests, all current records reachable. |
| 3. Pronunciation foundation | Client: adapter and shared sound control | Unit evidence for voice discovery, unsupported/no-local-voice behavior, cancel/stale events, and no remote/autoplay path. |
| 4. Word and Grammar screens | Frontend: hub, chapter catalog/list, grammar categories/details, shared vocabulary composition | All chapter groups and examples preserved; missing fields explicit; sound/detail controls semantically independent. |
| 5. HSK topic screens | Frontend plus reviewed curation | Published HSK 1 topics and real counts, validated essentials, configured Upcoming levels, source/context links. |
| 6. Navigation and acceptance | Frontend: approved slot change, source-search access, responsive/focus fixes | Five phone destinations, nested active state, Search reachable, learner records preserved, evidence below recorded separately. |

Phases 1 and 2 establish the contract before feature screens consume it. Phase 3
can proceed once projection eligibility is defined. Do not substitute a static
HSK/chapter mock array for the service while describing the feature as complete.

Add focused tests under `tests/unit/` for discovery, numeric/source ordering,
multi-book ID resolution, full pagination beyond 50 records, category memberships,
duplicate selections, missing/null fidelity, source-English precedence, exact aid
matching, and revision binding. Add API checks for valid/invalid scopes, unknown
resources, upcoming status, sanitized failures, and privacy headers. Synthetic
future-chapter/book fixtures must prove growth without editing frontend constants.

Component tests under `tests/components/` cover row structure, keyboard sound and
details actions, focus restoration, loading versus empty/error, upcoming levels,
meaning visibility, and explicit review enrollment. Use fake IndexedDB to verify
existing records survive any enrollment-related refactor. Curated topics alone
require no Dexie schema upgrade or new backup format.

During implementation, run registry verification if primitives change, lint,
typecheck, focused Vitest tests, `python3 tests/test_lookup.py` if repository/index
logic changes, corpus checks, and a production build. Then run
`npm run test:e2e` as the repository's build acceptance requires. Extend browser
coverage for navigation, actual server/API projections, focus, pagination, source
links, short phones, tablets, large text, and online/offline distinction. Production
checks must verify Express corpus payloads are absent from public/precache assets.

Mocked speech tests establish UI/control logic only. Browser emulation cannot
establish an installed Mandarin voice, audible pronunciation, polyphonic fidelity,
or physical-device acceptance. Check actual iOS Safari and Android Chrome devices
with local voices and with voices unavailable; record each result separately.
Inspect desktop and phone layouts in one batched visual round, batch fixes, and
use at most one confirmation round under the Impeccable workflow.

## 10. Decisions and limits for the implementation handoff

- **Confirmed:** corpus-derived material; three menu branches; dynamic chapters;
  word/phrase/sentence grammar; HSK collections beginning with HSK 1; curated topics
  only; a 40-sentence target; documentation and planning scope for this request.
- **Proposed:** five-slot navigation replacing current Search with Express, source
  search kept accessible; local Web Speech adapter; topic extensions and private
  API shapes described above. Confirm these as part of the implementation brief.
- **Editorial work remains:** exact topic membership and the reviewed 40-item
  selection; this plan has not created or approved those datasets. Counts of
  candidate records do not establish curated readiness.
- **Official HSK mapping remains open:** choose a named syllabus/version only if
  verified exam alignment is required. Until reviewed, label these app-curated
  collections and expose actual Developing Chinese coverage.
- **Future content:** later chapters/levels need source ingestion and reviewed
  metadata, not frontend rewrites. Configured Upcoming status is not a schedule.
- **Current validation:** source/code inspection, public-reference research,
  screenshot inspection, and documentation checks only. No Express feature test,
  build, browser flow, pronunciation trial, or physical-device acceptance has run.
