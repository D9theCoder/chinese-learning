# Implementation Handoff: Next.js Mobile Chinese Learning Application

**Document version:** 1.1 (corpus-viewer reconciliation)  
**Prepared:** 2026-10-11  
**Revised:** 2026-10-14  
**Project type:** Mobile-first browser application and installable Progressive Web App (PWA)  
**Primary source:** Canonical `chinese-corpus/` repository described by the provided `corpus_viewer.html`, derived from *Developing Chinese, 2nd Edition, Elementary Comprehensive Course 1*  
**Audience:** An implementation agent building the application from an existing JSON corpus

## 0. Implementation agent mandate

Build a working, mobile-first Chinese learning web application using **Next.js App Router** and the existing **multi-file, source-faithful JSON corpus**. The application must offer lesson reading, vocabulary exploration, Chinese character stroke animation and touchscreen writing quizzes, interactive exercises where source data permits, optional spaced repetition, and offline use of explicitly downloaded lessons.

**The corpus is authoritative for textbook content.** Do not invent textbook material, translated passages, pronunciation, audio, answer keys, missing illustrations, HSK levels, or lessons. Do not modify canonical textbook JSON merely to make the interface easier to render. Keep all user-generated and application-generated data in separate storage.

Implement the web application. **Textbook transcription and correction are outside the app-building scope.** The supplied `corpus_viewer.html` is the user's current corpus working reference: it reports content for Lessons 1 through 15, but it is a static overview with a truncated Lesson 4 example, not the executable JSON corpus or proof of transcription accuracy. The agent MUST inspect the actual supplied JSON repository before deciding which lessons and items are complete, available, or verified. The UI must handle any remaining per-item gaps without assuming lessons are empty.

Deliver running code, tests, configuration, documentation, and a concise final implementation report. The following choices are the defaults; do not substitute a different framework or add a backend without a concrete requirement.

## 1. Existing assets and factual constraints

The **provided `corpus_viewer.html`** describes this corpus repository layout (relative paths below start at `chinese-corpus/`):

- `manifest.json` and `books/dc2-ec1/book.json` for discovery, book metadata, and page mapping.
- Fifteen canonical lesson files under `books/dc2-ec1/lessons/l01.json` through `l15.json`.
- One **partial** appendix at `books/dc2-ec1/appendices/language-points-01-partial.json`.
- Five JSON Schemas under `schemas/`: `manifest.schema.json`, `book.schema.json`, `lesson.schema.json`, `appendix.schema.json`, and `common.schema.json`.
- Nine expected section discriminators: `phonetics`, `vocabulary`, `text`, `grammar`, `exercise`, `character_writing`, `classroom_activity`, `summary`, and `other`. Verify these against the checked-out lesson schema; the HTML only exposes a partial example.
- Three generated indexes under `generated/`: `vocabulary-index.json`, `grammar-index.json`, and `sentence-index.json`.
- Listed tooling under `scripts/`: `build_indexes.py`, `validate_corpus.py`, `corpus_lookup.py`, and `inspect_source.py`; tests include `tests/test_lookup.py`.
- `reports/page-inventory.json`, `reports/extraction-audit.md`, and `reports/validation-report.json`.

**Working-ground snapshot from the HTML (assertions to verify against actual JSON):**

| Metric | HTML viewer reports | Treatment |
| --- | --- | --- |
| Lessons extracted | 15 | Expect content across L01 to L15; inspect each file and derive real per-lesson availability. |
| Vocabulary index | 501 records | Snapshot count only; verify the generated index and linked canonical IDs. |
| Grammar index | 54 points | Snapshot count only; verify index generation and references. |
| Sentence index | 334 records | Snapshot count only; verify index generation and references. |
| PDF pages accounted for | 174 | Verify inventory coverage and page mapping. |
| Validation | `STATUS: VALIDATED (PASS)` | Do not equate with source transcription correctness or provenance verification. |
| Lesson 4 | `extraction.status: "completed"` in example; a section uses `verification.status: "human_verified"` | Applies to the shown excerpt only, unless matching actual corpus records confirm broader coverage. |

**Page and directory mapping shown in the HTML viewer:**

| Lesson | Title (zh) | PDF pages | Printed pages | Canonical relative path |
| --- | --- | --- | --- | --- |
| L01 | 你好 | 4–11 | 1–8 | `chinese-corpus/books/dc2-ec1/lessons/l01.json` |
| L02 | 你是哪国人 | 12–20 | 9–17 | `chinese-corpus/books/dc2-ec1/lessons/l02.json` |
| L03 | 你叫什么名字 | 21–29 | 18–26 | `chinese-corpus/books/dc2-ec1/lessons/l03.json` |
| L04 | 你学习法语吗 | 30–41 | 27–38 | `chinese-corpus/books/dc2-ec1/lessons/l04.json` |
| L05 | 你家有几口人 | 42–52 | 39–49 | `chinese-corpus/books/dc2-ec1/lessons/l05.json` |
| L06 | 香蕉多少钱一斤 | 53–64 | 50–61 | `chinese-corpus/books/dc2-ec1/lessons/l06.json` |
| L07 | 中国银行在哪儿 | 65–77 | 62–74 | `chinese-corpus/books/dc2-ec1/lessons/l07.json` |
| L08 | 今天几号 | 78–90 | 75–87 | `chinese-corpus/books/dc2-ec1/lessons/l08.json` |
| L09 | 你今天有什么安排 | 91–103 | 88–100 | `chinese-corpus/books/dc2-ec1/lessons/l09.json` |
| L10 | 这个星期天你忙不忙 | 104–115 | 101–112 | `chinese-corpus/books/dc2-ec1/lessons/l10.json` |
| L11 | 我在学校食堂吃饭 | 116–126 | 113–123 | `chinese-corpus/books/dc2-ec1/lessons/l11.json` |
| L12 | 你要茶还是咖啡 | 127–137 | 124–134 | `chinese-corpus/books/dc2-ec1/lessons/l12.json` |
| L13 | 我已经搬家了 | 138–148 | 135–145 | `chinese-corpus/books/dc2-ec1/lessons/l13.json` |
| L14 | 我买了一件毛衣 | 149–160 | 146–157 | `chinese-corpus/books/dc2-ec1/lessons/l14.json` |
| L15 | 大学生可以打工吗 | 161–173 | 158–170 | `chinese-corpus/books/dc2-ec1/lessons/l15.json` |
| Appendix | 语言点小结 (一) —— 疑问句 | 174 | 171 | `chinese-corpus/books/dc2-ec1/appendices/language-points-01-partial.json` |

**Authority and mismatch handling:**

1. `corpus_viewer.html` is the user's **working-ground overview**. It is static HTML containing metadata, a directory listing, statistics, and a truncated Lesson 4 JSON excerpt. It does not provide the actual JSON documents or an executable schema.
2. At execution time, the **checked-out canonical JSON + schemas + generated indexes + reports** govern rendering and content availability. Run corpus validation, inspect extraction status and issues, then record any divergence from this snapshot. Do not quietly overwrite the repository or the viewer to make counts match.
3. If the canonical corpus is missing from the agent workspace, request or mount it and report a blocker for corpus-dependent implementation; do not recreate it from the HTML excerpt or populate mock source content.
4. The appendix explicitly remains **partial**. Lessons 16 through 30 are not present in the supplied PDF/HTML directory. Do not create unavailable lessons or appendix pages.
5. The viewer shows one `human_verified` section and a `completed` lesson extraction status; **neither implies all 15 lessons have been human verified**. Item-level `verification.issues`, omitted fields, unavailable audio, and missing answer keys still control UI behavior.

The scanned source is described as 174 physical PDF pages, containing Lessons 1 through 15 and the start of the first language-points summary. Source-derived materials may be copyrighted; publishing rights have not been confirmed. The app must remain private or use independently licensed sample content until those rights are established.

**Before implementation:** inspect the actual checked-out corpus and read `README.md`, `manifest.json`, `books/dc2-ec1/book.json`, `schemas/common.schema.json`, `schemas/lesson.schema.json`, `schemas/appendix.schema.json`, `reports/extraction-audit.md`, and the **actual lookup implementation** (HTML lists `scripts/corpus_lookup.py`; do not assume `scripts/lookup.py` exists). Read `reports/validation-report.json` to distinguish structural validity from transcription status. The HTML excerpt and the structures shown below are integration references, not permission to rewrite the corpus.

## 2. Fixed technology stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Application | **Next.js App Router** | Use supported stable release and lock dependency versions. |
| Language | **TypeScript**, strict mode | All corpus and persistence operations typed. |
| UI | **React, Tailwind CSS, shadcn/ui** | Design a mobile-first, accessible interface. |
| Interaction animation | **Motion**, optional | Use sparingly; respect reduced-motion settings. |
| Writing and stroke order | **Hanzi Writer** | Local or on-demand character JSON; no external CDN dependency for offline use. |
| Client persistence | **IndexedDB with Dexie.js** | Progress, answers, downloaded lesson JSON, practice stats, spaced-repetition state. |
| PWA | **Serwist** | Choose configuration appropriate to the pinned Next.js build tool; verify in production. |
| Review scheduling | **ts-fsrs** | Add when the review module is implemented, not as a prerequisite for lesson reading. |
| UI state | React state/context | Add Zustand only if cross-screen state complexity warrants it. |
| Corpus validation | Existing JSON Schemas with AJV in the TypeScript adapter | Preserve Python validation as the primary corpus CI step. |
| Unit/component tests | Vitest + React Testing Library | Include data-adapter and practice tests. |
| End-to-end tests | Playwright | Mobile viewport and real touch-capable browser checks. |
| Hosting | Local/private first; optional Vercel | Node runtime when reading private server-side corpus files. |

**Initially excluded:** Prisma, PostgreSQL, Supabase, authentication platform, cloud sync, vector search, embeddings, RAG, full AI chat, server-generated pronunciations, and public deployment of textbook material. These can be separate follow-up milestones.

## 3. Architecture and ownership boundaries

```text
                           PRIVATE CORPUS REPOSITORY
                 canonical book, lesson and appendix JSON
                           schemas + generated indexes
                                      |
                     server-only validation and lookup
                                      |
               Next.js App Router / Server Components / API
                   |                  |                 |
            lesson catalog    lesson/appendix JSON  indexed searches
                   |                  |                 |
                   +------------------+-----------------+
                                      |
                             React learning UI
                   lessons / vocabulary / exercises
                                      |
                            Hanzi Writer client
                    local character stroke JSON assets
                                      |
                     Dexie / IndexedDB (local only)
             downloaded lessons / exercise attempts / writing
                    / progress / optional FSRS cards
                                      |
                            Serwist service worker
                 installable shell / offline navigation
```

**Boundary rules:**

1. **Canonical corpus is read-only.** Treat its IDs, source references, extracted content, and verification metadata as immutable inputs.
2. **Generated corpus indexes are read-only at runtime** and rebuilt with existing Python scripts. A TypeScript adapter reads them; never maintain separate manually edited duplicates.
3. **Learning records are user data.** Keep them outside the corpus tree and key them by stable canonical item IDs and a local profile ID if needed later.
4. **Stroke geometry is a separate third-party data source**, not a transcription of the textbook's character-writing diagrams. Retain its own licensing and attribution.
5. **Server-only files must remain server-only.** Do not bundle the full corpus automatically into the browser or place private textbook JSON in the public assets directory.
6. **Hermes uses bounded structured lookup**, through the corpus library or an optional authenticated API. The web app does not need to build a RAG subsystem.

## 4. Proposed repository layout

Use a single Next.js application with a vendored or workspace-linked local copy of the existing corpus. Preserve the corpus directory and its scripts. A monorepo tool is unnecessary at this scale.

```text
chinese-learning/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                         # Dashboard
│   ├── manifest.ts                     # PWA metadata
│   ├── sw.ts                            # Serwist service worker source
│   ├── lessons/
│   │   ├── page.tsx                     # Available lessons, explicit statuses
│   │   └── [lessonNumber]/page.tsx       # Online lesson view
│   ├── appendices/[appendixId]/page.tsx  # Partial appendix viewer
│   ├── study/page.tsx                   # Offline-safe client application shell
│   ├── vocabulary/page.tsx
│   ├── writing/page.tsx
│   ├── review/page.tsx
│   ├── downloads/page.tsx
│   ├── settings/page.tsx
│   ├── offline/page.tsx
│   └── api/corpus/
│       ├── lessons/[lessonNumber]/route.ts
│       ├── appendices/[appendixId]/route.ts
│       ├── sections/[sectionId]/route.ts
│       └── search/route.ts
├── components/
│   ├── layout/                          # Mobile bottom navigation, headers
│   ├── lessons/
│   │   ├── LessonReader.tsx
│   │   ├── SectionRenderer.tsx
│   │   ├── ExtractionStatusNotice.tsx
│   │   ├── VerificationNotice.tsx       # Section/item issue provenance
│   │   └── sections/
│   │       ├── PhoneticsSection.tsx
│   │       ├── VocabularySection.tsx
│   │       ├── TextSection.tsx
│   │       ├── GrammarSection.tsx
│   │       ├── ExerciseSection.tsx
│   │       ├── CharacterWritingSection.tsx
│   │       ├── ClassroomActivitySection.tsx
│   │       ├── SummarySection.tsx
│   │       └── OtherSection.tsx
│   ├── writing/
│   │   ├── StrokePractice.tsx
│   │   ├── CharacterSelector.tsx
│   │   └── WritingSummary.tsx
│   ├── exercises/
│   └── vocabulary/
├── lib/
│   ├── corpus/
│   │   ├── repository.server.ts         # 'server-only' and filesystem lookup
│   │   ├── schema-validation.ts
│   │   ├── types.generated.ts           # Generated from existing JSON Schemas
│   │   ├── adapter.ts                   # Safe view models, never source mutation
│   │   ├── lookup.ts
│   │   └── version.ts
│   ├── storage/
│   │   ├── db.client.ts
│   │   ├── migrations.ts
│   │   └── export-import.ts
│   ├── writing/
│   │   ├── hanzi-loader.ts
│   │   └── practice-model.ts
│   ├── review/
│   │   └── fsrs.ts
│   ├── offline/
│   │   ├── download-manager.ts
│   │   └── offline-loader.ts
│   └── utils/
├── public/
│   ├── icons/
│   └── hanzi-data/                     # License-compliant, selected character JSON
├── corpus/chinese-corpus/             # Mount/copy exact viewer-listed corpus tree, unchanged
├── tests/
│   ├── unit/
│   ├── components/
│   ├── e2e/
│   └── fixtures/                       # Minimal licensed/synthetic app fixtures
├── scripts/
│   ├── check-corpus.mjs
│   └── prepare-hanzi-data.mjs
├── package.json
├── pnpm-lock.yaml
├── next.config.ts
├── tsconfig.json
├── .gitignore
├── .env.example
└── README.md
```

The directory shown is a target architecture. The implementation agent may simplify filenames while preserving behavior, architectural boundaries, and the section-type registry.

## 5. Canonical corpus integration contract

### 5.1 Load and validate documents

- On the server, read `manifest.json` and `book.json` to discover **supplied lessons and appendices**. Expect L01 to L15 and one partial appendix from the HTML snapshot, but verify every path and actual content in the checked-out repository. Do not iterate an arbitrary range of 1 through 30 and assume content exists.
- Resolve canonical paths from manifest/book metadata. Reject path traversal and unexpected IDs.
- Use `schema_version` and the source JSON Schemas for parsing and validation. Generate TypeScript types from the schemas or maintain an exact, tested generated model.
- Validate corpus at build/CI with the existing Python validator, then compare the actual inventory and index counts with the HTML snapshot (15 / 501 / 54 / 334 / 174). Any mismatch is an audit item, not automatic evidence of corruption. Avoid repeating expensive full-corpus validation on every Next.js request.
- Load **one requested lesson or appendix at a time**. Do not serialize all lesson bodies into the initial page or global client bundle.
- Consume `generated/` indexes for vocabulary/grammar/sentence search. Rebuild after canonical corpus changes.
- Support schema-declared `null`, `missing_fields` if present, `verification.status`, `verification.issues`, and `extraction.status` without hardcoded assumptions. The viewer's Lesson 4 excerpt uses `extraction.status: "completed"`, `verification.status: "human_verified"`, `verification.source_origin: "textbook"`, and `verification.issues: []`.
- Recognize the viewer's demonstrated phonetics shape: a section `content` may contain `audio` with `track_indicator`, `available: false`, and `note`, plus nested `content.exercises[]` with IDs, `number`, `prompt_zh`, `prompt_en`, `track_indicator`, and nested phonetic `groups[].pairs[]`. Implement exact discriminated renderers **only after confirming full shapes in the actual schema**; do not assume all exercises exist exclusively in standalone `type: "exercise"` sections.
- Model lesson titles as source-supplied localized fields, including optional `title.pinyin` shown in the Lesson 4 excerpt. Preserve diacritics and do not synthesize pinyin when absent.
- Use `book_id`, `lesson_number`, appendix IDs, `section.id`, and nested item IDs as stable application keys. Do not manufacture IDs when a schema does not provide them; report structural issues to the corpus workflow.

### 5.2 Rendering registry

Render the canonical `sections` array strictly in source order. Section types may repeat, including repeated `vocabulary`, `text`, or `exercise` blocks. Do not collapse them by type.

| Canonical `type` | UI rendering | Behavioral rule |
| --- | --- | --- |
| `phonetics` | Rule cards, tone examples, tables, nested pronunciation drills and contrasts | Render nested `content.exercises[]` and `groups[].pairs[]` where present; display the printed track identifier and actual `audio.available` state without pretending a recording exists. |
| `vocabulary` | Hanzi, original pinyin, printed part of speech, source definitions | Preserve multiple senses/readings; each record retains its unique ID. |
| `text` | Passage lines or speaker-attributed dialogue turns | Show speaker only if stored; never fabricate translation or pinyin. |
| `grammar` | Heading, explanation, numbered rules, examples, tables | Use source examples and reference IDs; preserve order. |
| `exercise` | Typed interactive prompts and answer-entry widgets | Render standalone exercises and preserve nested exercises located in other section types; incomplete items must say so. |
| `character_writing` | Targets, strokes, source reference, launch handwriting practice | Third-party stroke data must be labeled separately from textbook diagrams. |
| `classroom_activity` | Instructions, pair work, prompts and samples | Preserve original instructions and source references. |
| `summary` | Section/subsection summaries | Identify partial appendix coverage. |
| `other` | Generic but faithful text and structured fields | Retain original heading; never drop unrecognized sections silently. |

**Render extraction and verification as distinct dimensions.** A lesson marked `extraction.status: "completed"` may still contain individually flagged, incomplete, or not-yet-verified items. Determine content availability from the canonical record(s), section presence, actual fields, and schema status. Show normal content for available data, contextual flags when issues exist, and an unavailable state only when content is demonstrably absent. Keep the appendix explicitly partial. Do not assume L05 or another listed lesson is empty because an older handoff said so. A `human_verified` label may be shown only when present on the exact record and backed by trusted corpus provenance; schema validation alone cannot grant it.

### 5.3 Exercise grading policy

- Implement a component registry for typed exercises: fill-in-the-blank, multiple-choice, matching, rewriting, dialogue completion, comprehension, speaking, listening, picture-based tasks, and any additional enum values present in the actual corpus.
- Recursively handle schema-supported exercises nested within sections, including Lesson 4's example `phonetics.content.exercises[]`. A nested phonetics drill with printed syllable pairs is not automatically a graded test. Preserve its source order, stable ID, track label, and nested group structure.
- Determine if an exercise is **runnable**, **render-only**, **missing-data**, or **unavailable** from its real fields and verification metadata. Do not infer an option list from an incomplete header.
- If `answer_status: "not_provided"` or `answer: null`, **do not auto-grade as though a key exists**. Permit note-taking or manual practice, and clearly say that verified automatic grading is unavailable.
- For externally authored answer keys in a later milestone, use an independent, versioned `editorial-answer-keys/` dataset with `answer_origin` and review status. Never insert them into canonical textbook JSON.
- Preserve empty blanks, source-defined option order, and illustration dependencies. If a required figure is unavailable, warn and do not claim a complete exercise.
- Track answers independently in IndexedDB, keyed by exercise ID, with timestamps and rubric/provenance version where relevant.

### 5.4 Public/internal retrieval interfaces

Implement these TypeScript functions or an equivalent `CorpusRepository`:

```ts
getLesson(bookId: string, lessonNumber: number): Promise<Lesson>
getAppendix(bookId: string, appendixId: string): Promise<Appendix | null>
getSection(sectionId: string): Promise<Section | null>
getExercise(exerciseId: string): Promise<ExerciseItem | null>
lookupVocabulary(hanzi: string, lessonNumber?: number): Promise<VocabularyEntry[]>
searchGrammar(term: string): Promise<GrammarIndexEntry[]>
searchSentences(query: string): Promise<SentenceIndexEntry[]>
```

The HTML directory lists `scripts/corpus_lookup.py` as the Python lookup implementation. Confirm that path and its actual function signatures in the working repository; if a different filename is present, record the deviation rather than inventing a tool. Implement equivalent TypeScript semantics against canonical JSON and indexes. Do not shell out to Python on each HTTP request.

If HTTP endpoints are implemented, return consistent envelopes:

```json
{
  "schema_version": "1.0.0",
  "corpus_revision": "<deterministic-build-id>",
  "data": "<canonical record or bounded result set>",
  "coverage": {"extraction_status": "<actual-record-status>"}
}
```

Here, the angle-bracket values are **illustrative API placeholders, not source data**. Implement typed real values and sensible HTTP codes. Return 404 for unknown IDs and 400 for malformed requests. Make coverage metadata reflect actual corpus status rather than hardcoding `"partial"`; an appendix can be partial while a lesson reports completed extraction, and any individual section/item may still have verification issues. Apply access control before serving private copyrighted corpus data on remotely accessible deployments. Search endpoints require bounded response sizes, length limits, and deterministic ordering.

## 6. Mobile-first user experience

### 6.1 Main navigation

Design for phones first (approximately 360 to 430 CSS pixels), then tablets and desktops. Preferred navigation:

1. **Home:** Continue learning, downloaded lessons, due reviews.
2. **Lessons:** All actual available lessons (the viewer lists L01 to L15), per-item verification status, ordered sections, and an entry to the partial appendix.
3. **Writing:** Select character from available vocabulary/character-writing records.
4. **Review:** Due vocabulary/character cards, if review module enabled.
5. **Settings/Downloads:** Offline storage, export, practice preferences.

Provide thumb-accessible bottom navigation on mobile. Maintain scroll position across lesson sections and preserve user input during ordinary navigation.

### 6.2 Lesson reader

- Readable Hanzi typography using an appropriate Chinese-capable font and fallbacks. Use original printed pinyin with tone marks and `ü`; do not silently transform to numbered tones.
- Tap a vocabulary entry to open a bottom sheet with pronunciation as *printed*, source meaning, part of speech, example occurrences when available, and **Practice writing**.
- Tap individual Chinese characters in a vocabulary item to launch stroke practice, if geometry exists. Preserve original vocabulary IDs and character context.
- Optional reveal/hide controls for source-supplied pinyin and meanings. Hide controls if the underlying field is missing.
- Accessible tabular grammar content with horizontal scroll on narrow screens.
- Responsive audio control **only when actual licensed audio is supplied**. Do not present browser speech synthesis as textbook audio.
- Page/source provenance is available in a details panel without dominating the main learning experience. Provide optional technical detail for `extraction.status`, `verification.status`, `source_origin`, and recorded issues; avoid claiming all viewer-listed records are human verified.
- Use loading skeletons, empty states, and error boundaries for malformed or unavailable data.

### 6.3 Touch and accessibility

- Prefer touch targets of at least 44 by 44 CSS pixels; adjust for device and interaction density.
- Apply `touch-action: none` only to the actual interactive stroke-writing region so the rest of the page scrolls normally.
- Provide visible feedback on correct strokes, mistakes, hints, and completed attempts without relying on color alone.
- Label interactive controls, expose textual feedback for screen-reader users, maintain keyboard navigation for standard exercises, respect reduced motion, and use proper Chinese `lang` attributes where appropriate.
- Avoid excessive animated transitions and long blocking operations on entry-level phones.

## 7. Hanzi Writer implementation

### 7.1 Core component

Create `StrokePractice.tsx` as a browser-only client component. Initialize Hanzi Writer inside an effect after DOM mount using a `ref`; do not instantiate it during server rendering. When the active character changes, cancel an active quiz, reset the target container, and dispose/replace the instance using the library's supported API and safe React lifecycle behavior. Guard asynchronous character load races when switching rapidly.

**Minimum controls:** Animate, Practice, Hint/Show Outline, Retry, Previous Character, Next Character. Show stroke progress and error count. Use responsive square practice canvas/SVG with legible guidelines.

Implement the library's documented quiz callbacks `onCorrectStroke`, `onMistake`, and `onComplete`; normalize their events into a `WritingAttempt` record. Do not confuse handwriting accuracy with textbook exercise grading or fluency.

Suggested application-level model (separate from corpus):

```ts
type WritingAttempt = {
  id: string;
  character: string;
  sourceItemId?: string;
  startedAt: string;
  completedAt: string;
  totalMistakes: number;
  totalStrokes: number;
  mode: 'guided' | 'quiz';
  hintCount: number;
  completed: boolean;
  strokeDataRevision?: string;
};
```

Only persist metrics that are actually available or reliably measured. `totalStrokes` and `hintCount` may require explicit tracking or source data. Never fill with guessed values.

### 7.2 Character data

- Use Hanzi Writer's `charDataLoader` to load only the requested character's stroke JSON from an **owned local, license-compliant asset path** such as `/hanzi-data/<encoded-character>.json`, or load a similarly bounded locally cached module. Validate which characters are supported and report unsupported characters cleanly.
- Do not bundle `all.json` or an entire stroke dataset into the initial JavaScript bundle.
- For offline lessons, download the geometry for **unique supported characters** used by that specific lesson, or explicitly offer a **text-only offline mode** when geometry download is unavailable. The updated working-ground snapshot lists 15 extracted lessons; do not compute character coverage from Lesson 4 alone.
- Break multi-character vocabulary into individual Unicode characters for stroke practice; do not pass an entire word to an API intended for one character. Respect Unicode and avoid treating punctuation or Latin characters as Hanzi.
- Store the stroke dataset version and source attribution separately from the textbook's `character_writing` records.
- Do not claim Hanzi Writer's animation exactly reproduces the source textbook's printed stroke diagrams. Those diagrams may be missing or use different conventions.

**Licensing:** Hanzi Writer code is MIT licensed, while its stroke data uses an Arphic Public License inherited from Make Me a Hanzi. Include required notices and review redistribution terms before shipping assets. This is independent of textbook licensing.

### 7.3 Test cases

- Single character writing quiz from mobile touch input.
- Multi-character word such as `汉语` opens separate character sessions.
- Rapid switching between characters does not leak old events or overwrite the wrong attempt.
- Unsupported character displays an honest fallback and leaves app navigation usable.
- Writing region does not scroll the page while drawing; normal page scrolling remains available outside it.
- With a previously downloaded lesson and character geometry, animation and quizzes work in airplane mode.

## 8. Local data model and future migration

Implement Dexie with **versioned migrations**, using browser-only module boundaries.

Suggested stores:

| Store | Key | Data |
| --- | --- | --- |
| `lessonDownloads` | `bookId:lessonNumber` | Exact validated lesson JSON, corpus revision, downloaded timestamp. |
| `lessonProgress` | `lessonId` | Last section ID, completed sections, updated timestamp. |
| `exerciseAttempts` | Unique attempt UUID | Exercise ID, entered answer, completion state, timestamp, grading provenance. |
| `writingAttempts` | Unique attempt UUID | Character, source item ID, actual mistake/hint/complete metrics. |
| `reviewCards` | Stable local review card ID | FSRS state, linked canonical ID, due date, algorithm parameters/revision. |
| `reviewLogs` | Unique log UUID | Immutable review history including selected rating and timestamp. |
| `preferences` | Setting ID | Font size, pinyin visibility, quiz preferences. |
| `assetInventory` | Asset key | Character geometry version, cached/available state. |

A record must carry the relevant **stable canonical ID**, not a mutable array index or display text. Use namespaced review card IDs such as `vocab:<canonical-vocabulary-id>:recognition` and `character:<Unicode-codepoint>:writing` to keep context and direction of recall distinct. Do not combine identically written vocabulary entries from different lessons without an explicit product decision.

Provide a JSON export of app data (with a schema version) and tested import/restore validation. Browser storage can be evicted; avoid describing it as a guaranteed durable backup.

## 9. Offline-first and PWA contract

### 9.1 Distinguish app shell from textbook payloads

Use Serwist to cache the application shell, appropriate static assets, and a stable offline fallback. **Lesson content** is explicitly saved and versioned in IndexedDB by the application's download manager. **Stroke geometry** is saved/cached through an intentional download and version strategy.

Do not depend on live Next.js Server Component rendering for offline navigation. Make `app/study/page.tsx` an offline-safe client shell that resolves a downloaded lesson using a query parameter such as `/study?lesson=4` or the saved last lesson. Precache this shell with the service worker and verify it is loadable on a cold offline restart. Online `/lessons/[lessonNumber]` can remain server-rendered.

A download action should:

1. Fetch one authorized lesson (or a supported appendix payload) and validate it.
2. Save the canonical payload in Dexie with a deterministic corpus revision/hash.
3. Enumerate referenced supported Hanzi, determine which stroke assets to acquire, and download them with visible progress.
4. Record missing assets and failed downloads without falsely marking the lesson ready for complete offline handwriting use.
5. Verify that the offline shell, lesson record, and selected character data are available before showing **Ready offline**.

Treat download and storage failures as recoverable; provide retry and deletion controls. Respect storage quotas and use storage-estimate information only where supported.

### 9.2 Updates and data compatibility

- Compute a deterministic corpus revision from canonical data or build artifacts. Never use a random revision for normal content comparison.
- When revised corpus data is available, prompt before replacing downloaded lesson data. Persist progress keyed by canonical IDs and reconcile deleted IDs instead of silently discarding user work.
- Use atomic-ish Dexie transactions for relevant record updates. Version and test database migrations.
- Avoid serving private authenticated HTML or personalized APIs from a public service-worker cache. For a single-user private prototype, retain a clear separation between generic static shell caching and authorized lesson payload storage.
- Test service-worker updates and cache invalidation after deployments, especially where Next.js build output changes.

### 9.3 Browser tests

Must be tested on **Android Chrome and iOS Safari**, including their add-to-home-screen modes where available. Validate online first-load, installability, download, airplane-mode restart, lesson reading, character animation, offline progress writes, reconnect, and app update. The exact browser restrictions differ; document tested versions and any limitations honestly.

**Important Serwist caveat:** Its integration differs depending on whether Next.js uses webpack or Turbopack. Follow the integration guide that matches the pinned build configuration, and verify a real production build rather than assuming development mode proves service-worker behavior.

## 10. Optional spaced repetition module

Implement after lesson rendering, handwriting, and offline storage are functioning.

- Use `ts-fsrs` as the scheduling engine. Persist its card data, review logs, algorithm version/configuration, and due timestamps.
- Make rating a transparent user action (Again, Hard, Good, Easy). Do not mechanically map each Hanzi Writer mistake count to FSRS ratings without a tested rubric and explicit product choice.
- Support vocabulary recognition and separate character-writing cards. Keep their progress distinct.
- Generate cards only from valid source records and an explicit user action, or an opt-in lesson enrollment flow.
- When a source vocabulary entry is later corrected, retain the linked card ID and show a revision indication as needed.
- The module must work offline and update Dexie immediately.

## 11. Application API and security

For a local-only application, the corpus may be read from the Node.js server filesystem. For deployment:

- Keep the source textbook PDF, private original scans, and canonical corpus out of `public/` and out of freely browsable static export paths.
- Add access control **before** publishing any original textbook-derived content to a remotely accessible host. Public deployment is blocked until rights and required permissions have been checked.
- Avoid calling confidential corpus APIs from arbitrary web origins. Validate route parameters and bound search queries.
- Do not put service secrets in `NEXT_PUBLIC_*` variables.
- Validate any future user-generated answers or annotations before displaying as HTML. Escape or sanitize rich content and avoid unsafe HTML insertion.
- Keep the Hermes integration optional: a future authenticated tool can request a lesson, section, vocabulary entry, grammar matches, or sentence matches by stable IDs. No whole-book prompt injection, vector store, or embeddings are needed.

## 12. Implementation phases and gates

### Phase 0: Source audit and setup

**Tasks:** Set up Next.js, TypeScript, Tailwind, shadcn/ui, linting, tests, pin dependencies; mount/copy the **actual** viewer-described corpus into the project unchanged; inspect all 15 lesson JSON files and the partial appendix; run Python validation and index generation; compare actual index counts and statuses with the HTML viewer's 15 / 501 / 54 / 334 / 174 snapshot; read schemas, verification issues, exact nested Lesson 4 phonetics structure, and the actual Python lookup file; implement the source licensing warning in documentation. Write a corpus reconciliation note that lists every mismatch. If only the HTML was provided, block corpus-dependent tasks until the actual JSON files are available.

**Gate:** Next.js builds, the mounted corpus passes structural validation (or any failures are recorded and escalated), counts/status differences from the viewer are reported, schema discriminators and nested exercise shapes are understood, and private source assets are not shipped publicly.

### Phase 1: Corpus adapter and first complete vertical slice

**Tasks:** Define generated TS types/schema validation; implement manifest/book/lesson/appendix/section lookup; create the catalog for all actual L01 to L15 records; implement the nine-type section renderer registry, including nested phonetics exercises demonstrated by the viewer; render Lesson 4 in source order using its actual `completed`/verification metadata; render any other populated lessons; expose the explicitly partial appendix; provide vocabulary bottom sheet and stable-ID navigation. Missing-content states must be driven by actual records.

**Gate:** Lesson 4 and at least one other populated lesson render their stored sections in original order, all nine section renderers exist, nested phonetic exercises display correctly, the appendix is labeled partial, no textbook fields are synthesized, and any empty-state example is based on an actually empty/missing record rather than the old assumption about Lesson 5.

### Phase 2: Mobile handwriting practice

**Tasks:** Integrate Hanzi Writer; create individual-character selection from vocabulary and character-writing records across all available lessons; implement animate/quiz/retry/outline; handle touch input and mobile layout; store practice attempts in Dexie; add unsupported-data and loading fallbacks.

**Gate:** User can open writing practice from Lesson 4 vocabulary and complete a valid touchscreen quiz; mistakes and completion events persist correctly; rapid character changes are safe.

### Phase 3: PWA and offline lessons

**Tasks:** Implement Serwist with the project's build tool; build offline-safe `/study` shell; implement per-lesson download and character asset downloads for any verified available lesson, not just Lesson 4; cache/install/version logic; create Downloads screen and data export/import; test with simulated network loss and actual mobile airplane mode. Offer offline appendix reading if supported by the same validated-payload mechanism.

**Gate:** Cold open of an installed application in airplane mode can access a downloaded lesson, perform a cached character quiz, and retain progress after restart. Non-downloaded content clearly reports its offline unavailability.

### Phase 4: Exercises and vocabulary search

**Tasks:** Render typed source exercises and nested phonetics drills; provide input widgets for complete prompts; persist responses; prevent unsupported auto-grading; implement vocabulary/grammar/sentence lookup from deterministic indexes with limited results; show source verification and provenance. Test against the populated multi-lesson indexes, with viewer counts used only as a discrepancy check.

**Gate:** A source-complete supported exercise accepts an answer without inventing its correctness. An incomplete or answer-key-free exercise accurately reports its limitations. Search result IDs resolve to canonical records.

### Phase 5: Review scheduling and usability polish

**Tasks:** Implement opt-in FSRS review cards; due-card queue; review log; separate recognition and writing outcomes; preferences; mobile accessibility; application performance profiling; edge-case and data-revision testing.

**Gate:** The app schedules and retrieves cards offline, survives refresh and app restart, and never modifies canonical corpus files.

### Phase 6: Release readiness

**Tasks:** Full test suite, real-device checks, privacy/security review, production build, documentation, installation instructions, storage/caching guidance, and project handoff. If copyright permissions are unresolved, release only locally/privately or with licensed test data.

**Gate:** All acceptance scenarios below pass and remaining limitations are reported precisely.

## 13. Acceptance tests (required)

Implement automated coverage where reasonable, plus a short manual mobile test checklist:

1. All actually mounted lesson records (expected L01 to L15 from the HTML) are listed with their real extraction statuses and available content; no Lesson 16 to 30 appears as extracted.
2. Lesson 4's `sections[]` render in original order, including repeated types and nested `phonetics.content.exercises[]`, using canonical IDs.
3. A lesson that is actually populated renders its content; a lesson with actually empty/unextracted `sections[]`, if any, displays the appropriate unavailable-content message. Lesson 5 is **not** assumed empty.
4. No autogenerated translation, pinyin, source figure, answer key, audio, or HSK level appears where the corpus has no such field.
5. Vocabulary lookup `汉语`, scoped to Lesson 4, returns the canonical stored entry or explicitly reports absence if the corpus changes.
6. Tapping a multi-character vocabulary item permits single-character stroke practice without conflating source vocabulary and geometry data.
7. Hanzi Writer callbacks record actual mistakes and completion; aborted attempts are not recorded as complete.
8. Touch writing works on tested mobile browsers; normal vertical scrolling still works outside the writing region.
9. User can download Lesson 4 and one other populated lesson, each with its supported character geometry, reopen the offline shell without network, read the lessons, and practice writing.
10. A non-downloaded lesson accurately states it is unavailable offline.
11. Exercise `answer: null` never triggers fabricated correct/incorrect grading.
12. `getSection`, `getExercise`, and search results resolve to canonical IDs, or return a documented not-found state.
13. Offline progress survives reload/restart and is exportable and importable without duplicating review logs.
14. Canonical JSON files are byte-identical before and after running Next.js, UI tests, and local learning interactions.
15. Python corpus validator runs in CI; actual structural errors fail CI while source extraction warnings remain visible. The reconciliation audit compares current indexes and lesson statuses against the HTML snapshot without treating its `VALIDATED (PASS)` badge as independent evidence.
16. New corpus revisions can be ingested without loss of learning records for unchanged stable IDs.
17. Responsive views tested at 360px, 390px, tablet width, and desktop width have no unusable horizontal overflow.
18. Production PWA build, service worker update, cache behavior, and private-content exposure are explicitly tested.
19. Appendix page/route displays `language-points-01-partial.json` as partial, without treating the missing remainder as present.
20. Lesson 4 displays its stored title/pinyin, its phonetics `audio.track_indicator: "4-1"`, and unavailable audio accurately, provided the live JSON matches the HTML excerpt.
21. If `corpus_lookup.py` is present, the TypeScript adapter's lookup results agree with its actual semantics for representative IDs; if not, the discrepancy is documented instead of calling an invented path.
22. The app records and exposes an audit of any difference between the viewer snapshot (15 lessons; 501/54/334 index entries; 174 page records) and the mounted corpus.

Suggested technical checks (adjust package scripts to implementation):

```bash
# Corpus root:
cd corpus/chinese-corpus
python -m pip install -r requirements.txt
python scripts/build_indexes.py
python scripts/validate_corpus.py
python -m unittest discover -s tests -v

# Next.js root:
cd ../..
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
```

Set up the Next.js scripts `lint`, `typecheck`, `test`, `build`, and `test:e2e` accordingly. If a command is not applicable, update the documentation rather than leaving a nonfunctional instruction.

## 14. Required deliverables

1. A runnable Next.js codebase using the specified stack and the supplied corpus.
2. Nine typed section renderers, a working lesson reader, and accurate extraction/verification UI for both complete and partial records.
3. Working touch-friendly Hanzi Writer practice integrated with eligible corpus characters and a local stroke-data loader.
4. IndexedDB schema, migrations, persisted learning attempts, and export/import.
5. Installable PWA with verified offline shell and explicit per-lesson/stroke-asset download workflow across the populated corpus.
6. Typed corpus retrieval functions for lessons, appendix, sections, items and bounded searches; internal API endpoints where needed.
7. At least one working interactive exercise, plus a safe read-only/missing-answer fallback for incomplete items.
8. Automated tests and mobile-device acceptance checklist.
9. README covering setup, environment variables, corpus regeneration, licensing limits, offline operation, test commands, deployment constraints, and an HTML-vs-canonical-corpus reconciliation report.
10. A final status report listing what is finished, what is intentionally deferred, test evidence, issues, and actual offline/browser support.

## 15. Work protocol and change controls

- Work in the phase order above and report gate completion. Phase 0 MUST reconcile the viewer with the actual corpus first. Avoid building advanced features before source adapter and mobile writing work reliably.
- Verify exact library APIs and supported Next.js bundler configurations against current official docs before coding. Pin working package versions.
- Keep `corpus/chinese-corpus/books/`, `schemas/`, and `generated/` unchanged during app feature development. If an actual schema problem is discovered, describe it and propose a separate versioned corpus migration rather than silently editing it.
- Do not represent a passed JSON validator as evidence of faithful page transcription.
- Prefer straightforward, maintainable React components and TypeScript modules. Avoid unnecessary abstractions or infrastructure.
- Handle absent data as an expected state, not an exception that causes the application to crash. Treat the HTML's claim of fully extracted lessons as a snapshot assertion, and derive runtime statuses only from actual canonical JSON.
- If the whole plan cannot be implemented in one run, provide the last passing milestone with runnable code, next exact tasks, and a precise limitations report. Do not claim that the full app is complete unless all required gates are met.

## 16. Official references to consult

- Next.js PWA guide: https://nextjs.org/docs/app/guides/progressive-web-apps
- Serwist Next.js integration: https://serwist.pages.dev/docs/next/getting-started
- Hanzi Writer documentation: https://hanziwriter.org/docs.html
- Hanzi Writer data/license: https://github.com/chanind/hanzi-writer-data
- Dexie React integration: https://dexie.org/docs/Tutorial/React
- ts-fsrs documentation: https://github.com/open-spaced-repetition/ts-fsrs
- Corpus working-ground overview: the user-supplied `corpus_viewer.html` (static; source of directory/coverage snapshot, not a substitute for canonical JSON).
- Local source contract: `corpus/chinese-corpus/README.md`, `schemas/`, `reports/extraction-audit.md`, `scripts/corpus_lookup.py` if present (confirm actual filename).

**End of handoff.**
