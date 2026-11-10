# Study progress, bookmarks, and search audit

> **Evidence note:** the screenshots and JSON files this document cites were removed from the repository on 2026-11-10 to reduce its size. They remain in git history at commit `d291546` under `docs/evidence/`; the descriptions below are kept as written.

Date: 2026-10-15. Implementation and production-browser acceptance completed
locally; no deployment or commit performed.

## Verdict

The requested search grouping, lesson indicators, bookmarks, and shared writing
status are implemented. No blocking or major issue was found in this bounded
review. The remaining findings below include one measured improvement opportunity
in the new lesson catalog and existing platform issues.

Implementation integrity passes: the additions use the established shadcn/Lucide
foundation, preserve canonical content and source order, retain existing reading
progress, and derive writing completion from saved Hanzi Writer quiz outcomes.
Automatic Impeccable edit scans reported no deterministic design-quality issues
in the new UI. This is a technical and visual review, not a WCAG certification.

| Dimension | Score | Evidence and limit |
| --- | ---: | --- |
| Accessibility | 3/4 | Status text, descriptions, pressed states, keyboard controls, and contrast verified; no assistive-technology session |
| Performance | 3/4 | Production paint timings and long tasks observed; catalog status hydration shifts rows |
| Theming | 4/4 | Existing light theme preserved; shared semantic status tokens and Lucide icons |
| Responsive design | 3/4 | No page overflow in 44 route/viewport observations; existing brand link below the design's 44px target |
| Implementation integrity | 4/4 | Local persistence, source fidelity, explicit study/review actions, and shared character status agree with the specifications |
| **Total** | **17/20** | **Good; limited follow-up work remains** |

Outstanding findings: **0 P0, 0 P1, 3 P2, 5 P3**. Scores are review judgments,
not automated conformance scores.

## Implemented behavior

- Search groups equivalent vocabulary occurrences before applying the result
  limit. Exact Hanzi, printed pinyin, definitions, part of speech, and measure
  words identify an equivalent result. The grouped sheet links every original
  canonical occurrence; distinct senses remain separate. Canonical lookup,
  indexes, chapter lists, and corpus files remain source-derived.
- Lesson section headings and the section map show explicit studied/flagged
  states. Map links save the reading position, and its Flagged only action makes
  return visits quicker. Catalog rows show actual saved studied and flag counts.
- Lesson core completion remains in `lessonProgress.completedSectionIds`.
  Optional writing and reference material do not become required reading work.
- Express grammar points and sentences can be marked studied explicitly.
  Vocabulary and handwriting completion require actual finished stroke practice.
  Bookmarks are independent of both kinds of completion.
- The latest **finished** writing attempt determines each character's status:
  green for zero mistakes, yellow for one or more, neutral when no attempt has
  finished. An interrupted repeat retains the last finished result. A multi-Han
  word stays unfinished until all its distinct Han characters have finished.
- Lesson vocabulary, lesson character-writing links, Express vocabulary and
  sentence practice, the writing summary, and the picker share this derivation.
  A flag uses an independent red symbol/border in the picker, preserving writing
  status colors. A flagged lesson tile keeps its Studied label when applicable.
- Schema version 4 adds `studyMarks` without rewriting existing learner records.
  New backups include flags and Express studied marks; old backups without the
  new table remain importable. Mark toggles commit in a transaction, and controls
  wait for saved marks to load before permitting a toggle.
- Scoped IndexedDB queries use character indexes and primary-key bulk lookup.
  Progress derivation makes one pass over attempts. Express word groups and
  interleaved topic words share page-level progress subscriptions rather than
  adding two queries for every word.

## Specification cross-check

Reviewed [PRODUCT.md](../../../PRODUCT.md), [DESIGN.md](../../../DESIGN.md), their source
implementations under `app/`, `components/`, `lib/`, the Express catalog builder,
and relevant tests. Read-only code reviews covered corpus/API behavior, all
learning surfaces, persistence, writing/review, and performance patterns. Browser
coverage is route- and interaction-based; it does not exercise every source item
or every possible error state.

| Contract | Result |
| --- | --- |
| Canonical IDs, printed pinyin, nulls, source order, partial coverage | Preserved; corpus rebuild reconciliation passes |
| Actual mounted material and HSK claims | 15 chapters, 501 vocabulary records, 54 classified grammar points; future levels Upcoming; alignment remains unverified |
| Curated essential sentences | Existing 40 distinct source selections and their context remain intact |
| English learning aids and pronunciation | Source precedence, app attribution, explicit synthetic pronunciation, and unavailable voice handling retained |
| Reading versus handwriting versus review | Separate records and explicit enrollment; browsing cannot complete practice |
| Local records and backups | Migration, round trip, old backup compatibility, malformed import atomicity, and concurrent mark toggles covered |
| Required core study | Optional/reference material excluded; resume behavior and original-source access pass existing browser regressions |
| Component foundation | Registry check passes for 18 owned official primitives; interface icons use Lucide |
| Responsive and motion behavior | Existing breakpoints and reduced-motion behavior preserved; writing touch remains restricted to its surface |

## Validation evidence

| Check | Result |
| --- | --- |
| `npm run build` | Pass, including corpus reconciliation and production compilation |
| `npm run lint` | Pass, no warnings |
| `npm run typecheck` | Pass |
| `npm test` | 75 tests pass across 12 files |
| `python3 tests/test_lookup.py` | 6 tests pass |
| `npm run ui:registry:check` | 18 primitives match recorded registry installations |
| `PLAYWRIGHT_PORT=3100 npm run test:e2e` | 16 tests pass against production, Chromium |
| `git diff --check` | Pass |

The three new browser regressions cover grouped `nimen` search with both original
lesson links; studied/flagged sections surviving reload and supporting map return;
and real touch strokes producing neutral → yellow → green writing status.
The handwriting regression also verifies an already-open lesson tab updates,
Express and picker status survive navigation, an interrupted repeat preserves the
finished result, and flag filters work. No completed writing record is injected
to substitute for actual stroke completion in that regression.

The existing browser suite also checks review enrollment, responses, backup
export/restore, original-source order, optional/core separation, resume paths,
keyboard menus, unavailable geometry/source, pronunciation cancellation, and
desktop/phone interactions. Existing Express responsive checks include 320, 390,
760, 768, 820, and 1280px plus enlarged Chinese text.

New status text/background contrast ratios: green **7.33:1**, yellow **6.29:1**,
flagged red **7.84:1**, neutral **5.00:1**. These calculations cover the status
token pairs, not every rendered color combination across the product.

## Production performance and responsive observations

An additional sequential Chromium pass inspected Home, Lessons, Lesson 1,
Express hub, chapter vocabulary, grammar listing, essential sentences, Writing,
Review, Settings, and source Search at four viewport widths. Production was
served locally on port 3100. Each width used a fresh browser context; routes
within that context reused browser/service-worker caches. CPU and network were
unthrottled. Measurements were collected after the route's content selector and
a 250ms settling window; they are initial-load lab observations, not field Web
Vitals or a simulation of a low-end phone. Real user INP was not measured.

| Viewport | Routes | FCP range | Observed LCP range | Maximum observed CLS | Page overflow | Observed tasks ≥50ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop 1440px | 11 | 28–140ms | 28–140ms | 0.0731 | 0 | 0 |
| Tablet 820px | 11 | 32–116ms | 32–372ms | 0.0962 | 0 | 0 |
| Phone 390px | 11 | 28–64ms | 28–364ms | 0 | 0 | 0 |
| Narrow phone 320px | 11 | 32–64ms | 32–372ms | 0 | 0 | 0 |

No uncaught page errors occurred. Initial Home JavaScript transfer was about
197KiB per fresh context; later zero-transfer resource entries reflect caches,
not zero-sized route bundles. No before/after platform speedup is claimed.
The status-query changes remove a verified source of repeated work; device-scale
history growth and storage eviction were not benchmarked.

Raw final observations are saved in
production measurements.
Local screenshots are in `.impeccable/review/study-progress/` and the existing
suite's `.impeccable/review/express/`. An earlier diagnostic run intentionally
blocked service workers and displayed the corresponding installation notice;
those observations are excluded from this table. The final run allowed normal
registration. This does not establish installed-PWA or service-worker-update
acceptance.

## Remaining findings

### P2 — Reserve catalog status space during hydration

Location: `components/lessons/LessonCatalog.tsx:46` and `:81`.
Category: Performance. Saved status rows appear after IndexedDB resolves while
the initial loading notice disappears. The tablet Lessons observation recorded
CLS 0.0962, with 0.0731 on desktop. This is below 0.1 in this local pass but is
close enough to justify reserving row space before considering the layout stable.
This finding concerns the newly added catalog statuses. Recommendation: keep a
stable status placeholder within each row and avoid removing a separate notice
above the list. Suggested command: `$impeccable optimize`.

### P2 — Header brand target is below the design's touch target

Location: `components/layout/AppShell.tsx:49`, `app/globals.css:496`.
Category: Responsive / Accessibility. The Home brand link renders 34px high at
all inspected widths. It is smaller than the documented 44px target, making it
harder to activate on a phone. This is a design-policy gap, not a claim that a
34px target alone fails WCAG 2.2 AA's smaller minimum. Recommendation: give the
brand link a 44px minimum hit area. Suggested command: `$impeccable adapt`.

### P2 — Home review count does not refresh as time passes

Location: `components/home/StudyHome.tsx:15`.
Category: Implementation integrity. `Date.now()` is evaluated inside a database
live query without a clock dependency. A card becoming due while Home stays open
will not update that count until a database change or remount. Recommendation:
reuse ReviewPage's minute-clock dependency. Suggested command: `$impeccable harden`.

### P3 — Global error recovery assumes textbook access failed

Location: `app/error.tsx:13`.
Category: Implementation integrity. The fallback directs the learner to check
textbook files even for failures from older raw IndexedDB subscriptions.
New progress hooks have their own storage error/retry surfaces. Recommendation:
use dependency-neutral recovery copy or a storage-specific boundary.
Suggested command: `$impeccable clarify`.

### P3 — Concurrent review enrollment can report a false save failure

Location: `lib/review/fsrs.ts:17` and `:64`.
Category: Implementation integrity. Separate existence checks and adds allow two
tabs to race. One add succeeds, while the other can report a primary-key error
despite the card existing. No duplicate card or data loss is implied.
Recommendation: transact the existence check and add. Suggested command:
`$impeccable harden`.

### P3 — Topic context validator does not prove a previous sentence

Location: `scripts/build_express_catalog.py:126` and
`lib/express/projection.server.ts:120`.
Category: Implementation integrity. Context IDs must exist in the book, but the
validator does not enforce sentence kind and earlier same-section order before
the UI labels them Previous source turn. All current references satisfy those
conditions; this is a guard for future curation edits. Recommendation: validate
kind, section, and order. Suggested command: `$impeccable harden`.

### P3 — Existing source-search errors omit private response headers

Location: `app/api/corpus/search/route.ts:15` and `lib/corpus/api.server.ts:17`.
Category: Implementation integrity. Success responses have private/no-store
headers; these fixed-message error responses do not. No source-content exposure
was observed. Recommendation: apply the existing shared headers consistently.
Suggested command: `$impeccable harden`.

### P3 — Existing Impeccable sidecar needs an explicit refresh

Location: `.impeccable/design.json` versus `DESIGN.md`.
Category: Theming documentation. The context/hook reported that the generated
sidecar predates the normative design document. The new status guidance is
recorded in DESIGN.md; no unrelated sidecar regeneration was performed during
this feature task. Recommendation: merge a deliberate sidecar refresh when
running `$impeccable document`, preserving the established identity.

## Follow-up order and acceptance limits

Address the P2 catalog stability, brand hit area, and Home clock issues first
with `$impeccable optimize`, `$impeccable adapt`, and `$impeccable harden`.
Then handle the narrower P3 recovery/validation/documentation items. Finish any
follow-up implementation with `$impeccable polish` and a bounded audit rerun.
These commands can be applied independently or together.

Chromium viewport emulation and CDP touch synthesis establish the reported
browser behavior. Safari/WebKit, physical phones, screen readers, installed PWA
upgrades, browser-storage eviction, and large historical attempt datasets remain
unverified. Voice availability in headless Chromium does not establish device
pronunciation quality. No official HSK alignment or independent source
transcription verification is claimed.
