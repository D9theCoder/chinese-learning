# Chinese learning application

Private Next.js learning app built from
[nextjs_chinese_learning_app_handoff.md](./docs/kanban/reference/nextjs_chinese_learning_app_handoff.md).
The study interface is a practice copybook: indigo ink on ruled paper, Kai
Hanzi with original printed pinyin, English controls, and step-by-step
interactive study in Express Learn beside a paged textbook reader. See [implementation status](docs/kanban/reference/implementation-status.md)
for completed work and remaining release checks.

[PRODUCT.md](PRODUCT.md) records the confirmed product context.
[DESIGN.md](DESIGN.md) and `.impeccable/design.json` record the built visual system.

For contributions, read [AGENTS.md](AGENTS.md) and the
[commit-message convention](docs/kanban/reference/commit-conventions.md). An optional editor
template is available in [.gitmessage](.gitmessage).

To add another textbook or organize HSK 2, HSK 3, and later collections, see
[Importing HSK content](docs/kanban/reference/importing-hsk-content.md) for JSON formats,
generation commands, and the current multi-book integration requirements.

## Run locally

Requires [Bun](https://bun.sh) **1.4.4 or newer**, Python 3, and Python `jsonschema`.
Dependencies are pinned in `package.json` and `bun.lock`. `bunfig.toml` makes
every `bun run` command use Bun, including tools that ask for Node.js.

```bash
bun ci
bun run dev
```

Open <http://127.0.0.1:3000>. The corpus is read from this repository root.
For another private mount, copy `.env.example` to `.env.local` and set an absolute
`CHINESE_CORPUS_ROOT`. Canonical files stay outside `public/` and are read-only.

Use the production build for the installed app; the service worker is disabled in
development:

```bash
bun run build
bun run start
```

The build first validates the corpus and reconciles generated indexes on a temporary
copy. It does not rewrite canonical data, indexes, or historical reports.

## Install as an app

Open **Settings → Install Chinese learning** on the production site over HTTPS.
When Chrome, Edge, or Brave offers a native install prompt, choose **Install app**
and confirm in the browser. The app opens from your home screen or desktop in a
standalone window, without the usual browser toolbar.

If the button is absent, expand **Install from your browser menu**:

- Android Chrome/Brave: browser menu → **Install app** or **Add to Home screen**,
  if offered.
- iPhone/iPad: open in Safari → **Share → Add to Home Screen**; enable **Open as
  Web App** if shown.
- Desktop Chrome/Edge/Brave: use the address-bar install icon or browser menu.

The browser decides whether installation is available; installed apps, private
browsing, device policy, and browser support can affect the offer. Loopback
(`localhost`/`127.0.0.1`) is suitable for local checks; an HTTP LAN address is
not a secure installation origin.

For protected deployments, sign in in the same browser before installing. The
manifest link includes existing authentication cookies and also works without
cookies if the deployment is later made public; no PWA-specific configuration
switch is needed. This does not bypass authentication or change the separate
corpus-hosting access policy. The browser must still be able to load the manifest,
icons, and app shell.

Installation does not bulk-download lessons. Search and Express retain bounded
source-response caches for faster return visits, including previously loaded
content when a request cannot reach the server. Learning records remain in
separate browser storage; export backups independently. Safari home-screen apps
may use separate storage from browser tabs, so export/restore when moving records.

## Study workflows

- Start or resume a lesson from the home page; read sections in their original order.
- Open vocabulary to see the source meaning and practice individual characters.
- Save personal exercise responses, explicitly ungraded where answers are unavailable.
- Use Writing for animation, outline hints, touch practice, and recorded attempts.
- Enroll vocabulary or writing cards explicitly; reveal and rate cards in Review.
- Set reading preferences and export/restore a local backup in Settings.

Uncached Search/Express material and server-rendered lessons need a connection.
Search downloads one compact index (about 200 KB compressed) and then answers on
the device; the server answers until the index is ready. Search and Express reuse
successful responses for five minutes. An older copy is shown at once and
refreshed behind it, unless it came from another release of the app; without a
connection, retained responses work for up to seven days. The separate
IndexedDB cache holds at most 100 responses or 10 MiB and discards mismatched
corpus/curation revisions when new responses arrive. Settings clears cached study
content without deleting progress or backups. Cached content can remain readable
after sign-out; private hosting and authentication for new requests remain.
The installed shell and offline notice do not guarantee every route works offline.
Learner records can be evicted, so keep exported backups independently.
Restore validates a selected backup before a
transaction; matching record IDs are replaced only after confirmation. Backups written
before the download system was removed still restore learner records; their download
and geometry-cache entries are ignored.

### Microphone

The app has no speaking exercises or voice input. Camera, microphone, and
geolocation permissions remain disabled by `Permissions-Policy`.

## Source and API

| Route | Purpose |
| --- | --- |
| `/api/health` | Local application status |
| `/api/corpus/items/dc2-ec1-l04-v010` | Canonical item lookup |
| `/api/corpus/search?kind=vocabulary&language=all&q=学习&lesson=4&limit=30` | Bounded source search |
| `/api/corpus/characters` | Complete practice-character inventory with each first source word |

Search also supports `grammar`, `sentences`, and `all`; `all` merges every index
and tags each result with its `index_type`, which the page groups by source type.
The search page uses tabs for source type and language: Hanzi, Pinyin, English,
or All. Pinyin searches ignore tone marks and accept `v` for `ü`, so `xuexi` and
`lvshi` match printed `xuéxí` and `lǜshī`.

Envelopes carry schema version, coverage, and a source-wide SHA-256 revision.
Private APIs remain `private, no-store` and are not
service-worker cached. Each server repository lazily caches its parsed indexes
and path/schema/identity-checked lessons, including in-flight loads. Search fields,
printed-pinyin lookup forms, vocabulary grouping keys, ordering, and canonical
section/record membership are prepared once and reused. Cached source objects are
immutable; learner data and query results are not retained in these caches.
Failed loads can be retried after the source is repaired.

Source revisions are immutable for a server process: regenerate derived indexes
and restart after an intentional corpus change. Use a production build to measure
search latency; the first development request may also compile its Next.js route.

See [corpus reconciliation](docs/kanban/reference/corpus-reconciliation.md) for source counts,
missing exercise IDs, and defects preserved for separate review. Structural
validation does not establish transcription accuracy. No invented translations or
absent lessons are supplied. The HSK 2 and HSK 3 recordings are private files in
`assets/audio/`, outside Git; their word-bank exercises use answers marked as
AI-suggested, because the books print no key.

## Generated application assets

```bash
bun run corpus:types
bun run hanzi:prepare
```

These generate application types, standalone validators, and selected local stroke
assets. The 446 character files use Hanzi Writer Data / Make Me a Hanzi / Arphic
Technology geometry and retain the [Arphic Public License](public/hanzi-data/ARPHICPL.TXT).
They are independent of printed textbook diagrams. No CDN is used. Application
icons use the same attributed character geometry.

The locally served syllable recordings retain their
[attribution](public/phonetics/ATTRIBUTION.md) and
[Unlicense](public/phonetics/LICENSE). Study screens omit repeated provenance and
license disclaimers; these documents and the original license files remain part
of the application. The syllable clips under `public/phonetics/syllables/` (phonetic contrasts)
are from [audio-cmn](https://github.com/hugolpz/audio-cmn) by Chen Wang, CC BY-SA; see
their [attribution](public/phonetics/syllables/ATTRIBUTION.md) and
[licence](public/phonetics/syllables/LICENSE).

## Checks

```bash
bun run lint
bun run typecheck
bun run test
python3 tests/test_lookup.py
bun run build
bun run playwright install chromium
bun run test:e2e --project=api --project=mobile-chromium
```

`bun run test` includes the property tests in `tests/properties/`. The optional
`bun run prove` proves a few invariants for every input with the Z3 solver;
`scripts/prove-invariants.py` says how to install it. See
[docs/invariants.md](docs/invariants.md) for what is proved, what is only tested,
and which test covers each past bug.

Both `lint` and `build` run `bun run ui:check`: upstream shadcn registry-integrity
checks plus the AST-based feature-component policy. Feature code must use the
owned `Button`, `Input`, Radix-backed `Select`, `Textarea`, and dialog/tab/checkbox
primitives instead of raw controls or hand-rolled widget roles. `NativeSelect`
is removed and its imports are rejected. Native links, disclosures, fieldsets,
source tables, audio, and product-specific character-picker semantics remain
intentional.

Typography roles and the shared Chinese-capable font stack live in
`app/globals.css`; Tailwind sans and portaled controls use the same stack.
The policy rejects inline font overrides, arbitrary font sizes, and alternative
font-family utilities in feature code. Computed styles, dynamic class strings,
and responsive layout still require browser inspection. Study-specific Sheet
Escape behavior lives in `components/ui/study-sheet.tsx`, leaving the upstream
Sheet primitive unchanged.

The browser suite uses a production server and covers source order, vocabulary focus,
ungraded response persistence, explicit review, touch quizzes, saved progress, and
backup export/restore. Chromium emulation is not physical-device acceptance.
Set `PLAYWRIGHT_WEBKIT=1` to include the optional WebKit project; install its
browser and required host libraries first. See
[mobile acceptance](docs/kanban/reference/mobile-acceptance.md).

## Maintenance scripts

- `bun run assets:icons` regenerates `public/icons/icon.svg` and the 192/512 PNG
  icons with origin sidecars from the attributed character geometry.
- `bun run assets:hub-glyphs` bakes the hub-tile brush and seal marks into
  `components/ui/hub-glyphs.generated.ts`, caching the pinned OFL font sources
  under `node_modules/.cache/hub-glyphs`.
- `bun run quiz:context <lesson>` prints the chapter vocabulary, source
  sentences, allowed earlier words and characters, and answer spellings for quiz
  authoring.
- `bun run quiz:merge <lesson> <patch.json> [--dry]` merges authored quiz
  items into `lib/quiz/bank/l<lesson>.json`; `--dry` validates without writing.
- `bun run perf:measure [output.json]` samples pages, taps between screens, and APIs
  against a running production server (`PERF_BASE_URL`, default
  `http://127.0.0.1:3100`) and writes a JSON report.

## Private use

Local development and production commands bind to loopback. Remote corpus access
is blocked by default. The owner confirmed authorization for private hosting on
2026-10-15; public textbook distribution remains outside that authorization.
The `chinese-learning` Vercel project uses Vercel Authentication for all deployments.
Previews opt in with `CHINESE_VERCEL_PROTECTED_PREVIEW=1`. Production uses
`CHINESE_VERCEL_PROTECTED_PRODUCTION=1` and the explicitly configured hostname
`CHINESE_VERCEL_PRODUCTION_HOST=chinese.kevinpurnomo.my.id`. The app also checks
Vercel's runtime, environment, and deployment hostname. Keep Deployment Protection
enabled: these flags rely on Vercel Authentication and do not authenticate requests
themselves.

`vercel.json` installs the Python corpus validator at build time. Server traces
include the private corpus and Express catalog inputs for page and API functions;
these files remain outside `public/`. Deployment uploads exclude environment files
and local tool configuration. See [private Vercel hosting](docs/kanban/reference/vercel-deployment.md).
The runtime dependency audit is clean; five development-tool findings remain documented
in [implementation status](docs/kanban/reference/implementation-status.md#dependency-audit).

---

# Chinese Textbook Verified JSON Corpus

Source-faithful, validated, multi-file JSON corpus extracted from:
**《发展汉语（第二版）初级综合（I）》**  
*Developing Chinese (2nd Edition) Elementary Comprehensive Course 1*  
Published by Beijing Language and Culture University Press.

---

## 1. Corpus Architecture & Design Principles

This repository provides a verified, structured, multi-file JSON representation of Chinese textbook lessons for consumption by:
1. **Interactive Chinese Learning Applications:** Web or mobile frontends rendering structured lessons, phonetics drills, vocabulary cards, dialogues, grammar explanations, character stroke order, and interactive exercises.
2. **Hermes Agent & LLM Integrations:** Deterministic, low-latency, tool-based retrieval of specific lessons, vocabulary, grammar points, or exercises without injecting the entire textbook into context windows.

### Core Architectural Decisions
- **Deterministic Indexes over Vector Databases / RAG:** No vector embeddings, similarity search, or vector databases are used. Content retrieval is deterministic and indexed by exact IDs, Hanzi, pinyin, or grammar topic keys.
- **Canonical vs. Generated Data Separation:** All lesson files in `books/dc2-ec1/lessons/` and appendices in `books/dc2-ec1/appendices/` are canonical and source-authoritative. All files in `generated/` (`vocabulary-index.json`, `grammar-index.json`, `sentence-index.json`) are programmatically derived and reproducible.
- **Stable ID Scheme:** Every entity carries a globally unique stable identifier:
  - Lessons: `dc2-ec1-l01` .. `dc2-ec1-l15`
  - Sections: `dc2-ec1-lXX-sYY`
  - Vocabulary: `dc2-ec1-lXX-vZZZ`
  - Dialogue Turns / Sentences: `dc2-ec1-lXX-tZZZ`
  - Grammar Points: `dc2-ec1-lXX-gZZZ`
  - Exercises: `dc2-ec1-lXX-exZZ`
  - Classroom Expressions: `dc2-ec1-lXX-expZZ`
- **Source Fidelity:** No silent modernizations, paraphrases, translations, or missing content insertions. Unanswered exercise items have `answer: null` with `answer_status: "not_provided"`.
- **Unicode NFC Normalization:** All Chinese characters and pinyin diacritics are normalized to Unicode Form C (NFC).

---

## 2. Source Provenance & Coverage Boundaries

- **Source File:** `pdf-developing-chinese-2nd-edition-elementary-comprehensive-course-z-library_compress_261010145400.pdf`
- **Source SHA256:** `82fe4dc0a94481de7e58d1f880c68d2895c233afa752722502fbaebcf18abede`
- **Physical Page Count:** 174 pages (scanned image raster; 0 pages of embedded digital text layer).
- **Page Number Invariant:** Printed page 1 corresponds to PDF page 4. Across the entire volume (PDF pages 4–174), the relation is:
  $$\text{printed\_page} = \text{pdf\_page} - 3$$
- **Available Lessons:** Lessons 1 through 15 (PDF pages 4–173, printed pages 1–170).
- **Available Appendices:** Summary of Language Points (I) — Interrogative Sentences (PDF page 174, printed page 171). Marked as **`partial`** because the scanned PDF volume terminates at page 174.
- **Explicit Scope Exclusions:** Lessons 16 through 30, Summaries II–IV, the final vocabulary index, and the China map are **omitted from this PDF file**. No placeholder or guessed files are created for absent lessons.

---

## 3. Repository Layout

```text
chinese-corpus/
├── README.md
├── manifest.json
├── books/
│   ├── dc2-ec1/
│   │   ├── book.json
│   │   ├── lessons/
│   │   │   ├── l01.json
│   │   │   ├── l02.json
│   │   │   ├── ...
│   │   │   └── l15.json
│   │   ├── appendices/
│   │   │   └── language-points-01-partial.json
│   │   └── assets/
│   │       ├── illustrations/
│   │       └── character-writing/
│   ├── hsk2-course/                 # 15 lessons, appendices, audio map
│   └── hsk3-course/                 # 18 lessons, appendices, audio map
├── schemas/
│   ├── manifest.schema.json
│   ├── book.schema.json
│   ├── lesson.schema.json
│   ├── appendix.schema.json
│   └── common.schema.json
├── scripts/
│   ├── inspect_source.py
│   ├── build_indexes.py
│   ├── validate_corpus.py
│   └── corpus_lookup.py
├── generated/
│   ├── vocabulary-index.json
│   ├── grammar-index.json
│   └── sentence-index.json
├── tests/
│   └── test_lookup.py
└── reports/
    ├── page-inventory.json
    ├── extraction-audit.md
    └── validation-report.json
```

---

## 4. Data Contract and Section Schemas

Every lesson (`books/dc2-ec1/lessons/lXX.json`) implements a strict schema validated by `schemas/lesson.schema.json`:

```json
{
  "schema_version": "1.0.0",
  "id": "dc2-ec1-l04",
  "book_id": "dc2-ec1",
  "lesson_number": 4,
  "title": { "zh": "你学习法语吗", "en": "Do You Study French", "pinyin": "Nǐ xuéxí Fǎyǔ ma" },
  "source": {
    "source_id": "dc2-ec1-pdf",
    "pdf_page_start": 30,
    "pdf_page_end": 41,
    "printed_page_start": 27,
    "printed_page_end": 38
  },
  "extraction": { "status": "completed", "method": "manual_transcription_from_rendered_page_images", "extracted_date": "2026-10-10" },
  "sections": []
}
```

### Supported Section Types
| Section Type | Content Model |
| :--- | :--- |
| `phonetics` | Discriminated phonetic drills, tone sandhi tables, spelling rules, audio track references |
| `vocabulary` | Ordered list of vocabulary entries: `hanzi`, `pinyin`, `part_of_speech`, `definitions`, `group` (`main`/`supplementary`/`proper_name`), exact page source |
| `text` | `subtype` (`passage` or `dialogue`), line/turn array with optional printed speaker, pinyin, and comprehension questions (`Wèntí`) |
| `grammar` | Numbered rules, formulas (e.g. $S+V+O$, $S+Adv+V+O$), syntactic tables, and analyzed examples |
| `exercise` | Subtype (`fill_in_the_blank`, `matching`, `rewriting`, `table_completion`, `dialogue_completion`, `speaking`, `drills`), options, blanks, and unprovided answer provenance |
| `character_writing`| Basic stroke taxonomy, stroke order rules with example character diagrams, target practice characters |
| `classroom_activity` | Group drills, substitution drills, roleplay prompts, sample dialog models |
| `other` | Classroom expressions (`Classroom Expressions` / `Daily Expressions`) with audio track markers |
| `summary` | Consolidations such as appendix summaries of language points |

---

## 5. Retrieval Integration Contract (Hermes & Web Frontends)

The corpus provides a Python module and CLI in `scripts/corpus_lookup.py` that implements fast, targeted lookups without parsing the entire corpus:

### Python API
```python
from corpus_lookup import (
    get_lesson,
    get_section,
    lookup_vocabulary,
    search_grammar,
    search_sentences,
    get_exercise
)

# 1. Retrieve a full lesson
lesson = get_lesson("dc2-ec1", 4)

# 2. Retrieve a specific section
section = get_section("dc2-ec1-l04-s03")

# 3. Fast vocabulary lookup by Hanzi (with optional lesson filter)
vocab_items = lookup_vocabulary("学习", lesson_number=4)

# 4. Search grammar points by keyword or grammatical formula
grammar_points = search_grammar("S+V+O")

# 5. Search dialogue sentences and examples
sentences = search_sentences("法国留学生")

# 6. Retrieve a specific exercise without loading full lesson
exercise = get_exercise("dc2-ec1-l04-ex02")
```

### Command Line Interface (CLI)
```bash
# Look up a lesson
python3 chinese-corpus/scripts/corpus_lookup.py lesson --book dc2-ec1 --number 4

# Look up vocabulary
python3 chinese-corpus/scripts/corpus_lookup.py vocab 学习 --lesson 4

# Search grammar
python3 chinese-corpus/scripts/corpus_lookup.py grammar "S+V+O"

# Search sentences
python3 chinese-corpus/scripts/corpus_lookup.py sentence "法国"
```

---

## 6. How to Validate Corpus & Rebuild Indexes

### Step 1: Rebuild Derived Search Indexes
To regenerate `generated/vocabulary-index.json`, `generated/grammar-index.json`, and `generated/sentence-index.json` from the canonical lesson files:
```bash
python3 chinese-corpus/scripts/build_indexes.py
```

### Step 2: Run Full Corpus Validator
To validate all JSON files against Draft-07 schemas, verify global ID uniqueness, verify page boundaries against `reports/page-inventory.json`, and check index referential integrity:
```bash
python3 chinese-corpus/scripts/validate_corpus.py
```
Outputs `reports/validation-report.json` with comprehensive summary statistics.

### Step 3: Run Test Suite
To run automated unit tests verifying the retrieval operations:
```bash
python3 chinese-corpus/tests/test_lookup.py
```

---

## 7. Copyright and Publishing Restrictions

- **Source Copyright:** The underlying textual content, pedagogical structure, and character writing diagrams are copyright © Beijing Language and Culture University Press.
- **Licensing Status:** Marked as `unverified` in `books/dc2-ec1/book.json`.
- **Usage Policy:** This corpus is structured strictly for non-commercial educational research, internal linguistic analysis, and local agent assistance. Public distribution of the proprietary textbook content without authorization is prohibited.
