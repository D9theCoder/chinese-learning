# Connected study acceptance

> **Evidence note:** the screenshots and JSON files this document cites were removed from the repository on 2026-11-10 to reduce its size. They remain in git history at commit `d291546` under `docs/evidence/`; the descriptions below are kept as written.

Date: 2026-10-17. Branch: `feat/connected-study-workflow`. This covers all six
requests in the owner-supplied task, plus the subsequent Practice toolbar
alignment report. See [implementation contract](connected-study-plan.md).

## Persistent source response cache, 2026-10-18

The owner replaced the online-only restriction with a speed-first policy.
Search and Express cache successful source envelopes in
`chinese-learning-source-cache-v1`, separate from learner records and backups.
Cache keys include normalized query parameters. Responses are reused for five
minutes, then fetched again; a network failure may reuse a response up to seven
days old. Expired entries are not served. Source/curation revision changes purge
incompatible cached entries when a new response arrives. Fresh cache hits can
therefore lag source updates by up to five minutes.

The cache is bounded to 100 entries and 10 MiB of serialized response bodies,
evicting least-recently-accessed entries. Oversized responses are served without
being persisted. Concurrent same-resource requests share network work and each
consumer receives its own response body. Retry and same-term search resubmission
bypass cached responses. Clearing prevents older in-flight work from repopulating
storage, and never modifies learner stores. Storage failure falls back to the
normal network path. Authentication failures and redirects clear the source
cache and are not masked with cached success; HTTP errors are not cached.

Settings exposes Clear cached study content and explains persistence after
sign-out. This is opportunistic source-response caching, not bulk downloads or
guaranteed offline route navigation. Server-rendered lessons and uncached
material still require a connection. Existing installed clients must accept
the Update app prompt to replace an older service-worker shell.

Manual production smoke observed a repeated vocabulary search after reload with
zero search API requests and the expected source word. The cache control was
visually checked at phone and desktop widths without desktop horizontal
overflow. The policies in PRODUCT.md, README, current implementation status,
and the offline notice were updated; canonical corpus and learner schema are
unchanged.

Final verification: production build/corpus reconciliation, ESLint, strict
TypeScript, all 211 Vitest tests (31 files), and all 46 production Chromium
browser tests passed. Browser regressions cover persistent Search and Express
reuse with blocked source requests, cache clearing without preference loss,
source jumps, and navigation restoration. Cache boundary tests cover shared
requests, TTL, revision invalidation, authentication failures, oversized updates,
LRU eviction, and clearing during in-flight work.

The run also exposed a navigation-save race: ordinary destinations previously
waited for an unnecessary restore read, allowing a quick departure to cancel
their first save. Only explicit resume navigation now reads the old position.
Test seeders wait for learner-schema readiness rather than relying on visible
SSR controls. Catalog-change fixtures clear their earlier response cache before
asserting changed configuration.

No new deployment or cloud latency measurement is claimed. The prior
source-navigation/search fixes were committed separately as `17a00a2`; this
caching change remains separate.



## Source navigation and search correction, 2026-10-18

The deployed `41ade3f` source link retained its fragment but stayed at scroll
position zero without a highlight. Reapplying the fragment after content arrival
restored both. Reader navigation now resolves fragments after mount, opens
ancestor disclosures, and applies an explicit item highlight for streamed and
client-side navigation. Hash/history changes clear the previous highlight.
Changing the incoming lesson view remounts the reader rather than retaining a
stale initial view. Optional practice uses native disclosure state instead of
hydrating a controlled `open=false` over a browser-revealed disclosure.

Search, Express, and saved-item links now identify individual canonical records;
vocabulary rows expose matching anchors. Section bookmarks retain section targets.
A production-browser audit checked all 889 indexed records across all 15 lessons:
zero missing and zero duplicate exact-item targets.

Search query/selection changes use Next-integrated native history updates.
Submitting a different term no longer requests the previous term, while explicit
same-term resubmission and error retry remain available. A browser smoke observed
one search API request for the new term and no RSC navigation request. The audit
also corrected the false missing-selection warning for vocabulary-only results,
which do not include the all-scope `index_type` field.

`vercel.json` selects Singapore (`sin1`) for the next deployment, avoiding the
observed Singapore-to-US-East execution path. This is a single-region
[supported Vercel configuration](https://vercel.com/docs/functions/configuring-functions/region#project-configuration).
Corpus responses remain private and uncached by shared CDNs; process-local source
caches still require initialization on new instances. No deployment or measured
post-deployment latency improvement is claimed by these local changes.

Verification for this correction:

- Production build and corpus reconciliation passed.
- ESLint passed; Vitest passed all 203 tests in 30 files.
- Production Playwright suite passed all 44 tests, including exact item
  scrolling/highlighting, optional-section hydration, search request counts,
  Back/Forward, and clicking both grouped vocabulary source occurrences.
- Manual production-browser smoke confirmed a Chapter 7 vocabulary target at
  112px below the viewport top with the mint highlight. Vocabulary-only URL
  selection opened the correct sheet without a false missing-entry warning.
- Configured `vercel.json` properties validated against Vercel's published
  schema using its declared Draft 4 validator. Generic schema self-validation
  fails on upstream mixed-draft experimental-trigger definitions, which this
  configuration does not use.



## Requirement evidence

| Requirement | Implementation | Verification |
| --- | --- | --- |
| Resume across the app, retaining textbook continuation | Shared destination store/hook, Home continuation, reader/material/writing/review integration | Browser: Express practice resumes through Home; Express reading position and selected writing character restore. Existing optional/reference lesson resume regression passes. |
| Optional small Express practice sessions | Size selector, canonical references/revisions, explicit reveal and self-rating, saved progress, completion and repeat-again actions | Component: reload preserves reveal/ratings, changed source retains the prior session. Browser: eight-entry session finishes, one again entry can repeat, five-entry size works, no automatic enrollment or study completion. |
| Review management and bounded sessions | Search/type/status browser, pause/resume, confirmed removal, atomic undo, persisted session snapshot | Unit: stale writes/undo rejected and transaction failures roll back. Browser: manage/filter/pause/resume/remove/undo work, ten of twelve cards stop at the session boundary and reload preserves position. |
| Separate writing recall | Source-word meaning and original whole-word pinyin; hidden character/outline; explicit reveal; existing Guided mode | Unit: missing, mismatched and leaking cues rejected. Browser: hidden text and disabled reveal aids until requested, explicit reveal exposes ratings, Guided remains available. Existing real-stroke/touch tests pass. |
| One complete flag library | Home/Express entry points, private all-ID resolution, five content groups, unavailable references and explicit unflagging | Unit: late-book IDs and all groups resolve without collection paging. Browser: all groups and an unavailable item render; removing one flag persists without changing lesson/review progress. |
| Useful export status and reminders | Device-only last-export timestamp/dismissal, changed-record count, Settings status and Home reminder | Unit: count/threshold/dismissal/export baseline and exclusion of device metadata from backups. Browser: weekly dismissal survives reload; a download request updates the displayed date and resets the count. |
| Reported toolbar misalignment | Preserve shared button slot through Popover composition; center on the summary row | Browser: 320/390/1440px, collapsed/expanded tools; controls remain at least 44px tall and centers differ by less than 1px. |
| Existing records remain usable | Additive IndexedDB v5; optional new backup stores/metadata | Unit: v4 migration preserves marks, older backups accepted, new state round-trips, unsafe restore destinations rejected before writes. Existing backup preview/atomic restore tests pass. |

## Executed checks

- `npm run build`: passed, including corpus reconciliation and build TypeScript.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm test`: 200 tests passed in 30 files.
- `python3 tests/test_lookup.py`: six tests passed.
- `PLAYWRIGHT_PORT=3100 npm run test:e2e`: 42 tests passed, including eight new
  connected-study cases and all existing API/Chromium regressions.
- Impeccable component detector: empty findings array; edit hooks reported no
  deterministic issues in the changed UI.
- Desktop 1440×1000 and phone 390×844: seven representative states each, no
  horizontal document overflow and no uncaught page errors. Final images were
  captured with normal service-worker registration and settled content.

An initial browser regression exposed expanded practice setup pushing the first
material below phone navigation. The compact setup popover preserves the previous
first-material placement; all eight existing 320/390px speech-fixture checks now
pass. The owner's toolbar screenshot exposed the Popover trigger replacing the
shared button slot and falling back to 36px sizing. Restoring the slot fixes both
sizing and alignment. Final recorded center differences are 0px at 390/1440px
and 0.39px at 320px.

`docs/evidence/connected-study/` held representative screenshots, the complete
14-state visual metric report, toolbar metrics, and first-material measurements.
Additional local captures are under `.impeccable/review/connected-study/`.
Historical test-generated evidence files were restored after the suite; new
evidence is recorded separately.

## Existing limitations and checks

`npm run ui:registry:check` reports a pre-existing hash mismatch for
`components/ui/sheet.tsx`. Its HEAD hash is
`d998a8ec27bee6473a644501289d0e019a05e6c1799da796e65ccb468d6396b9` while the
recorded installation hash is
`ea473d38a26a9b0b879e5a13139899ad45e9782e896b3fa205c7763a6c506876`.
Both the component and receipt are unchanged by this feature branch.

The pre-existing DESIGN.md/sidecar freshness warning is recorded without
repairing unrelated design-system metadata. No tokens or shared primitives were
changed. The current textbook corpus is unchanged.

The sandbox prevents Next.js's TypeScript worker from spawning (`EPERM`, exposed
as empty `--showConfig` output). Production builds and local browser checks used
the permitted execution path; standalone lint and TypeScript checks also passed.

Browser evidence is Chromium and emulation, including the repository's touch and
200% reflow regressions. It does not establish physical-device, Safari/WebKit,
installed-PWA, or real Mandarin-voice acceptance. Core reading/practice continues
to require its private online source. Export initiation is not proof that a file
was retained. Existing application versions cannot read the new fields/stores in
new exports, though this version accepts older backups.

## Independent design review

The final independent Impeccable reviewer returned **ship**, with no material
fixes remaining after the Practice toolbar correction. The review covered the
desktop/mobile default surfaces, all 14 feature-state screenshots, and the
320/390/1440px toolbar captures, alongside source inspection of persistence and
the six requirements. The reviewer did not run browser automation or tests;
the executed checks above belong to the implementation verification.

- **Persistence:** saved destinations, explicit practice/review sessions,
  paused schedules, retained flags, and device-local export status keep their
  distinct meanings. Source references and revision checks support resuming
  without silently substituting new material.
- **Fidelity:** the extensions retain original Chinese, printed whole-word
  pinyin, canonical references, visible unavailable states, and separate learner
  actions. Recall ratings, handwriting results, flags, lesson completion, and
  review enrollment remain independent. Export wording describes a download
  request rather than a retained backup file.
- **Ceiling:** approval applies to the mounted six-feature scope and the
  toolbar report, within the browser/device limits above. Future imports may
  require collection-practice pagination review; current chapters, topics, and
  grammar categories remain below the 50-entry collection page size.
- **Material fixes:** none remain in the final review. The shared button slot
  and summary-row alignment are restored; the saved toolbar measurements show
  44px-or-taller controls and center differences below 1px at all three widths.
- **Keep:** generous Chinese with adjacent pinyin, the teal/mint palette, flat
  white surfaces, shared shadcn controls, Lucide icons, and the five-destination
  navigation. These features extend the existing Operate-mode application.

The separate documentation verification checked `PRODUCT.md`, `DESIGN.md`, the
implementation contract, the current stylesheet diff, Home/Express composition,
and representative practice, review-management, recall, flags, and export-status
components. It also inspected the retained desktop Home, phone practice, and
phone toolbar images, plus the visual, toolbar, and first-material metric files.
The component imports and added layout rules consume the incumbent system;
no new palette, type ramp, token scale, shared primitive, or visual world is
introduced. `DESIGN.md` and `.impeccable/design.json` were preserved, with no
documentation-only normalization of the existing system.

This documentation pass did not launch a browser or rerun checks. The existing
sheet installation-hash mismatch and design-sidecar freshness warning remain
recorded above; neither is canonized as a design rule or repaired by this work.
