# Implementation status

Updated 2026-11-16. The learning prototype is implemented. Private Vercel preview
and Production hosting are configured; public distribution and physical mobile
release acceptance remain outside the completed work.

## EZ Chinese, round two, 2026-11-16

Built on `feat/ez-chinese` (packages A to H). This
section supersedes the copybook entry below where they differ.

- **Brand and header.** The product is EZ Chinese with the Ge-chan mark; from
  760px the header is a study bar (search, Today strip, theme at the far right; Settings is in the side navigation).
- **Ge-chan notes.** One shared note (`components/express/GeChan.tsx`) docks at
  the bottom edge instead of drifting across the page, always shows a dismiss
  button and leaves on its own. It carries the fun fact (about every 20 minutes
  of visits, a different fact each time; closing rests it 90 minutes), the
  reviewed study tip when the learner dwells on a grammar point, and a quiz
  clue (source pinyin on Choose the meaning, Easy and Medium only, after 12 s,
  or 6 s on the last lantern and in boss rounds; score unchanged). The fun fact
  setting is now the Ge-chan switch.
- **Icons and quiz art.** Home (swept roof, arched door) and Lessons (a leaf
  turning across the spine) are redrawn. All eight quiz mode illustrations
  share one 120:72 window and each plays a 3.2 second hover story (reduced
  motion and Celebrations off leave them at rest).
- **Topic sentences in Review (removed 2026-11-17).** Sentences marked studied in HSK topics queued
  as `sentence:<id>:recognition` cards (sentence in front, printed pinyin and
  English behind) through the smart queue; meaning choices draw only from other
  sentences.
- **Primitives.** An owned animated icon set replaces `lucide-react`; paper
  sheets without outlines replace framed cards; status marks replace badges;
  surfaces take 16px corners.
- **Lesson reader.** A compact top with a View popover; listening and exercise
  headings carry their own controls; provenance shows in development only.
  Phonetic contrasts play each syllable (`hugolpz/audio-cmn`, CC BY-SA).
- **Vocabulary sheet.** Built around examples from the corpus, with part of
  speech and measure words in the heading.
- **Search.** The field is the page, with result tabs carrying counts, a
  filter popover, as-you-type results, and a docked detail from 1040px.
  Search language is detected automatically, with a manual override.
- **Quiz setup.** A loadout panel and a trophy shelf of past runs.
- **Settings.** Grouped rows with new backed-up preferences (tone colours,
  resume, writing goal, quiz defaults, fun fact, play on open, celebrations).
- **Review.** Card management, adding a chapter and flagged material live in
  one Deck sheet behind a hero button.
- **Motion.** Canvas confetti in two tiers and a floating daily fun fact.

Validation on 2026-11-16: lint, typecheck, 751 Vitest tests, i18n, corpus
check, Python retrieval tests, production build and the Playwright suite in
Chromium mobile emulation. The final full run had 64 passed, 4 skipped and 1
failed: the late-fragment test in `mobile-source-navigation.spec.ts` missed its
viewport check under suite load and passed 4 of 4 when repeated alone. WebKit
is opt-in through `PLAYWRIGHT_WEBKIT=1` and was not run. Not established: the syllable clips
were not checked by ear, frame rate was not measured on a physical phone, and
logo clearance (required before public hosting) is open. The owner still has
two decisions to confirm: search language auto-detection and mascot scope.

## Copybook redesign, 2026-11-15

This section supersedes earlier entries below where they differ; those entries
are kept as the record of what was verified at the time.

- **Design.** The copybook: indigo ink, cool paper, printed grid-green rules,
  Kai Hanzi in practice cells, a cinnabar seal. Corners by role (0px cells,
  8px surfaces, 12px pressable controls) and a solid bottom edge on pressable
  controls. `DESIGN.md` is the authority.
- **Lesson reader is the book.** The Learning / Original source views are
  gone. `/lessons/<n>` shows the canonical lesson only, in a Paged (default)
  or Full page layout saved as a preference; older `learning` and `source`
  settings map to them. `?view=source#source-<id>` links still resolve.
  Listening sections offer tap-to-play device pronunciation.
- **Express Learn is the interactive page.** A by-lesson path
  (`/express/lessons/<n>`, optional `?item=<recordId>`) joins word lists,
  grammar (and, until 2026-11-17, HSK topics) on one step engine. Exercises check one prompt at a
  time and never reveal unattempted answers. App-authored study tips, tone
  notes and fun facts live in `lib/express/curation/study-aids/`.
- **Review.** Smart queue with a twenty-card target and round cap, a meaning
  check before reveal, grammar cards, and exercise misses as a queue signal
  (kept per device).
- **Speaking.** Recognition matching and tone scoring by pitch analysis
  (`lib/speech/`), a "Say it" step in lesson steps and a fifth quiz game.
  Unit-tested on synthetic input only; not yet tried with a real microphone
  or on a physical phone.
- **Tutor** is disabled unless `NEXT_PUBLIC_TUTOR_ENABLED=true` at build time.
- **Validation.** Typecheck, lint, unit and component tests, the production
  build, and the Chromium end-to-end suite pass. WebKit and physical devices
  were not run.

## Implemented

- Next.js 16.4.0 App Router, React 19, strict TypeScript, Tailwind 4, Radix/shadcn
  primitives, Bun 1.4 (runtime and pinned dependencies), ESLint, Vitest, and Playwright.
- Confirmed Impeccable product context and code-first preference. The selected
  bilingual exhibition direction uses a deep teal shell, original Chinese/pinyin,
  English labels, and one primary study action.
- Fresh Impeccable review completed. The reviewer requested explicit extraction
  labels and a writing action above the phone canvas. Both were applied together
  and scored resolved in the final `ship` verdict; this verdict covers that fix
  set. `DESIGN.md` and `.impeccable/design.json` record the resulting system,
  with matched color metadata and ten self-contained component examples.
- Home/resume, catalog, source-ordered reader, nine section renderer types, partial
  appendix, vocabulary sheet, source details, preferences, and empty/error states.
- Desktop chapter density: compact phonetics comparisons and source lists,
  aligned vocabulary columns and dialogue speakers, grouped chapter metadata,
  and tighter section/tool spacing. Phone vocabulary and dialogue retain their
  stacked layouts; canonical source content and section order remain intact.
- Mobile source-search filters use separate outlined choices with mint selection,
  14px option labels, and 44px touch targets. Language choices share one row;
  source choices retain two columns on narrow phones. Dialog-specific spacing
  removes inherited heading/description margins without changing desktop filters.
  Chromium checks covered 320×568, 357×606, 430×700, and 1280×900; narrow dialogs
  fit without internal scrolling or clipped option text. Filter URL updates,
  selection retention after Done/reopen, Escape, and trigger focus restoration
  were exercised. The scoped Impeccable detector returned no findings.
- Writing uses an icon-only flag beside the character/source summary, without
  the redundant Source word prefix or introductory instructions. Hanzi, printed
  pinyin, writing status, both pronunciation controls, and live stroke feedback
  remain. The picker keeps its accessible label; Animate, toggleable Outline,
  and Review share a compact action row. The square canvas adapts to viewport
  height while retaining a usable minimum; short screens, enlarged text, expanded
  voice setup, and long error messages may scroll rather than clip controls.
  Chromium smoke checks fit the full normal page without scrolling at 390×844,
  360×800, 1365×768, and 1089×720; contextual Back also fits at 390×844.
  Flag/unflag, outline toggle, animation, practice start, review enrollment,
  character picker, and voice-setup disclosure were exercised.
- Cross-page consistency pass: Writing and Review inherit the shared heading
  typography and main-content top spacing; compact practice rules apply only to
  `.writing-page`. Writing's shorter heading retains its phone fit. All Back
  navigation uses the shared Lucide ArrowLeft icon and flush-aligned, 44px link
  rows; character previous/next controls intentionally retain chevrons.
  Redundant boundaries were removed from completed review sessions, nested
  Express filters, optional-practice summaries, and dialogue/footer junctions.
  Word lists share a populated writing-status key rather than empty disclosures.
  Offline/not-found headings use the normal page inset, singular card counts
  agree across Home and Review, and the manifest background matches the app.
  Chromium checks covered primary routes at phone, tablet, and desktop widths;
  affected study/form surfaces had no horizontal page overflow at 320px and
  760px with 100% and 200% root text sizing. Completed-review fixture, expanded
  filters/status keys, vocabulary sheet, contextual Back, and collection return
  were exercised. TypeScript and ESLint passed. Impeccable's detector found no
  anti-pattern failures, with advisory notes about existing typography/radii.
  Physical-device acceptance and native installed-app splash rendering were
  not exercised.
- Speaking access and recovery: same-origin microphone access is allowed by the
  response policy while camera and geolocation remain disabled. Recording errors
  distinguish insecure origins, document-policy blocks, browser permission, and
  OS/device failures without requesting the microphone before an explicit action.
  Language-pack installation handles false results, rejected promises, synchronous
  exceptions, duplicate requests, disposal, and stale completions. Pending browser
  downloads retain a recheck action and show stalled guidance after two minutes;
  recognition can start again after a transcript without reloading.
- Shared-foundation enforcement: all four exercise selectors use the existing
  Radix-backed shadcn Select with visible labels, bounded menus, blank-selection
  semantics, and preserved saved answers/ratings. NativeSelect and its unused
  styles are removed. Vocabulary actions, writing badges, failure/success notices,
  and filtered empty states use the shared primitives. The Sheet Escape bridge
  is an owned composition; all 17 registry components match their recorded source.
  Lint and production builds run an AST policy check across 61 feature files,
  rejecting raw controls, NativeSelect imports, hand-rolled widget roles, inline
  font overrides, and arbitrary font-size or alternative font-family utilities.
  Native disclosures, source tables, links, and character-picker semantics remain
  intentional. Typography roles are centralized in CSS; controls and portaled
  menus share the Chinese-capable system stack, and incidental tiny helper text
  uses the existing label size without changing the documented learning hierarchy.
  Verification: lint, TypeScript, all 277 unit/component tests, production build
  with corpus reconciliation, and all 46 Chromium/API browser tests passed.
  A production smoke recorded and played back real MediaRecorder output using a
  synthetic Chromium microphone. A controlled browser recognition fixture exercised
  failed-install alerts, pending-download recheck, stale-result protection, and
  repeated listening. Phone Select menus stayed inside the 390px viewport; their
  computed font family matched body text and options retained 16px type.
  Browser-native Mandarin pack installation success, physical microphones, WebKit,
  and authenticated Vercel deployment behavior were not established by this pass.
- Curated Learning and complete Original source views across all 15 lessons.
  Missing-input/audio-only tasks and the known corrupt lesson-four example are
  withheld from core study; complete remaining items retain their canonical IDs.
  Optional practice/reference and mixed-section optional tasks do not count
  toward core progress. Saved source-only and optional positions still resume.
- Source search's **Open source section** opens Original source at the exact
  canonical sentence or grammar item and highlights its text in mint. Item-ID
  anchors distinguish repeated text; the highlight remains while that item is
  the URL target. Verified in Chromium at desktop and 390px phone widths with
  sentence and grammar navigation, including a grammar heading repeated in an
  earlier dialogue.
- 618 app-authored English learning aids in static per-lesson maps, separate
  from canonical corpus fields. Reading lines, comprehension questions, and
  missing-English grammar explanations are covered; source English wins.
  The Meanings preference hides aids, and Original source has no added overlays.
  Supplied measure words appear in vocabulary rows and details independently
  of English visibility. Source ambiguity is identified, not silently corrected.
- Read-only corpus repository with schema-generated types and standalone AJV
  validators, strict version/path checks, bounded deterministic search, canonical
  lookups, private no-store envelopes, source revision and payload SHA-256 hashes.
- Search reuses immutable, repository-scoped indexes and validated lessons,
  sharing in-flight reads across search kinds. Lowercase and pinyin lookup forms,
  vocabulary grouping keys, result order, and canonical section/record membership
  are prepared once; shared HTTP caches remain disabled. Failed source loads
  can recover after repair; publishing corpus updates still requires a restart.
  A throwaway before/after comparison matched all 960 combinations of search
  scope, language, term, lesson filter, and limit exactly. In local Node runs
  (25 warm samples), all-source `a` fell from 18.56 ms to 0.95 ms and empty search
  from 15.94 ms to 0.56 ms, with no warm index/lesson file reads. Production
  Chromium fetch medians were 8–11 ms across five sampled terms; a fresh-origin
  form submission displayed 律师 for `lvshi` in 66 ms. These are local timings,
  not deployed-network or physical-device acceptance.
  Snapshot regressions cover independent revisions, repaired failed loads,
  canonical membership, and mutation/order isolation. All 205 unit/component
  tests and 42 production Chromium/API browser checks passed, together with the
  production build, corpus reconciliation, and TypeScript checks. Existing
  review-copy assertions and writing-page selectors were corrected without
  changing those learning flows.
- Individual-character Hanzi Writer animation/quiz with locally bundled geometry,
  abortable event listeners, responsive touch target, normalized callbacks, and
  persisted attempts. Geometry is separate from textbook diagrams.
- Exercise responses under canonical IDs with three modes: ungraded free text
  where no key exists, deterministic client-side scoring for supplied keys, and
  self-rated or content-match speaking. Per-type controls cover fill-in,
  multiple blanks, matching pairs, token ordering, and table cells; scored
  attempts store score, per-item results, and evaluator and corpus revisions.
  Dexie v6 and the strict backup schema accept legacy ungraded attempts and
  round-trip scored and self-rated ones. The owner-supplied private key now
  enables 22 of 94 exercise-section records, with 140 stable item records and
  166 scoring units. The 72 unkeyed exercises and 31 phonetics records remain
  unchanged. Keys and annotated frames are source-backed; no absent word banks,
  ordering tokens, pinyin, audio, images, or derived answers were invented.
  Per-lesson evidence (`docs/evidence/answer-keys/` at commit `a8889a3`) records source
  locations, AI transcription review, edition limits, and remaining blockers.
  Local recording and on-device recognition never upload audio, and cloud
  recognition is refused. All exercise sections have canonical IDs and support
  saved responses; phonetics-only items remain read-only.
- Source-key acceptance uses the actual corpus rather than scored fixtures only.
  Saved scores and per-item results restore without silent rescoring; an older
  source/evaluator revision keeps its historical score without current-item
  correctness. Editing starts a separate draft. Numbered item labels and the
  prefilled table example are retained. Production score/save/reload and an
  exact Settings backup/restore round trip, final automated gates, and device
  limitations are recorded in `docs/evidence/answer-keys/README.md` at commit `a8889a3`.
- Initial scoring-pipeline acceptance on 2026-10-18, before the key import:
  248 unit/component tests, corpus
  validation, TypeScript, ESLint, and the production build pass. Playwright ran
  46 browser checks: 43 passed; the three synthetic-touch handwriting checks
  flaked, with the touchcancel failure reproduced on unmodified HEAD and the
  other two passing in isolation. Manual Chromium checks covered the self-rated
  speaking form, its persisted attempt, the legacy ungraded save, and source
  exercise order. At that point scored UI was proven only by component fixtures;
  corpus keys had not yet been supplied. On-device recognition is probed only
  after an explicit learner action: probing a missing Chromium speech service terminates
  that renderer.
- Dexie learning stores with non-destructive migrations, explicit FSRS enrollment,
  separate recognition/writing cards, immutable review logs, validated transactional
  backup export/restore, and browser-local preferences. Schema version 3 dropped the
  download and geometry-cache stores; older backups still restore learner records.
- Production Serwist worker with the app-shell precache and an offline notice.
  The removed bulk-download system remains absent. Owner-approved on 2026-10-18:
  Search and Express persist successful responses in a separate, disposable
  IndexedDB cache (100 responses/10 MiB, five-minute freshness, seven-day maximum
  fallback). Since 2026-12-29 an older copy from the same release is shown while
  it refreshes, and Search answers on the device from `/api/corpus/search/index`
  with the server's own code (`lib/corpus/search-index.ts`). Changed source/curation revisions evict old responses. Requests are
  deduplicated, explicit retry bypasses cache, and Settings clears source data
  without modifying learner records. Server-rendered lessons and uncached routes
  still need a connection; cached content can remain readable after sign-out.
- Browser installation in Settings: one-use native install prompts, cancellation
  and failure feedback, browser-menu/Safari instructions, and standalone-window
  detection. The manifest has a stable identity and 192/512px regular icons plus
  a maskable icon; iOS uses the Apple touch icon. Installation retains private
  authentication, browser-local records, and online-course requirements.
- Non-mutating corpus reconciliation; canonical source files, generated corpus
  indexes, Python scripts, and historical reports are preserved.

## Validation evidence

### Interface disclaimer cleanup (2026-10-15)

- Removed the Settings Source & licenses block and redundant translation helper;
  ready-state About device pronunciation, synthesis caveats, recording
  explanations/attribution disclosures; repeated lesson/Express translation
  banners; writing/diagram caveats; Express source, classification, and HSK
  alignment boilerplate; the installation footnote; and the generic transcription
  accuracy paragraph inside source details. Deleted obsolete styling and
  copy-pinning assertions.
- Kept canonical source details and issues, concise provenance labels, partial
  coverage/missing-content states, ungraded practice, backup/restore safeguards,
  offline/failure feedback, and voice setup/recheck when unavailable or failed.
  License/attribution files remain served and linked from the README.
- All 166 Vitest tests, strict TypeScript, focused ESLint, corpus reconciliation,
  and production build passed. The full production browser run passed 28 of 29
  scenarios; the search-tabs scenario timed out with All still selected instead
  of Grammar, then passed unchanged in isolation with one worker.
- Running production checks covered Settings, Lessons 1/15, Express hub/grammar,
  HSK topics/essential sentences, and Writing at 390px and 1280px with no
  horizontal overflow. A stale previous-build worker was cleared in the managed
  smoke browser before inspecting the new copy.
- Browser interaction also verified unavailable-voice setup, ready speech without
  an About disclosure, playback-error announcements, successful recheck, and
  recorded-example Play/Stop without a synthesis voice. All three existing
  stroke/recording attribution and license URLs returned 200.
- No design tokens, canonical content, learner storage, licenses, or attribution
  files were changed. Historical audit/design records remain historical; the
  current copy policy is recorded in PRODUCT.md.

### Authenticated/public installation metadata (2026-10-16)

- The root layout emits one same-origin manifest link with
  `crossorigin="use-credentials"`. An explicit static route replaces the automatic
  metadata-file link, which Next.js only credentialed for Vercel previews.
  `/manifest.webmanifest`, the manifest identity, and the start URL are unchanged.
- Production Chromium smoke observed one manifest link, a valid parsed manifest,
  no native installability errors, an active service worker, and the native
  Install app control in Settings.
- A cookie-gated manifest request sent the session cookie and passed native
  installability checks. The mobile-Chromium Playwright regression also passed
  after disabling the simulated authentication and clearing all cookies.
- Production build/corpus reconciliation, ESLint, all six existing installation
  component checks, and the focused mobile-Chromium regression passed.
- Vercel protection and corpus-access policy are unchanged. No deployment,
  physical Android installation, or WebAPK packaging result is claimed; the
  protected/public transition was checked locally without publishing the corpus.

### Browser app installation (2026-10-15)

- All 166 Vitest tests across 25 files passed, including six installation behavior
  checks. Strict TypeScript, focused ESLint, corpus reconciliation, and the
  production webpack/Serwist build passed.
- All 29 production Playwright API/mobile-Chromium scenarios passed.
- Running production Chromium returned no manifest or installability errors and
  supplied the native `beforeinstallprompt` event. The manifest, icons, Apple
  touch-icon link, and active production worker were observed.
- Synthetic prompt events exercised accepted/dismissed/error outcomes, one-use
  consumption, and installation confirmation in the actual Settings surface.
  The final build also passed dismissal/confirmation and 320/390/1280px overflow
  checks; phone/desktop captures retained the established controls and tokens.
- Native OS installation, physical Android Chrome/Brave, iOS home-screen
  installation, and protected deployment installability remain unverified.
  See [installation instructions](../../../README.md#install-as-an-app).

### Download system removal (2026-10-14)

- Removed the `/downloads` and `/study` routes, their components, the download
  manager, the `download` icon, the lesson download call to action, and the home
  download row. The installable shell, the service-worker registration, and the
  offline notice page remain; the manifest start URL is now `/`.
- Dexie schema version 3 deletes `lessonDownloads` and `assetInventory`. Verified in a
  Chromium profile that held version 2: the database reports the six learner stores
  and neither cache store, with progress, attempts, review records, and preferences
  intact.
- Backup export no longer writes download or geometry entries; import accepts and
  ignores them, so backups written before the removal still restore learner records.
- Failure states name the connection they need. A failed search shows one error alert
  with no contradicting empty state; writing and stroke-data loading follow the same
  shape, and writing still practices a source character when the character index is
  unreachable.
- Checks: ESLint and strict TypeScript pass; Vitest passes 46 tests across seven
  files; the six Python retrieval tests pass; corpus reconciliation reports zero
  errors; eight Playwright API/mobile-Chromium scenarios pass against a running
  server, including the rewritten backup export/restore scenario.
- Limits: the production build and the configured production-server Playwright run
  were not repeated in this pass because the development server owns port 3000.
  Offline behavior is now the app shell and the notice page only; no offline study is
  claimed, and the historical evidence below records capabilities that no longer
  exist.

Node.js 22.23.2, 2026-10-14:

- Corpus validation: pass, zero errors/warnings; all three rebuilt indexes match.
- Original Python retrieval tests: six pass.
- ESLint and strict TypeScript: pass.
- Vitest: 28 tests across four files pass, covering repository safety/order,
  source rendering, backup validation/migration, downloads/revisions, writing
  sessions, and separate review scheduling.
- Production webpack build: pass, including corpus reconciliation.
- Production Playwright API and mobile Chromium: five scenarios pass. The HTTP
  scenario covers actual source delivery, cache headers, error statuses, and Host
  rejection. Browser scenarios cover source order, sheet focus restoration,
  persisted ungraded responses/review, touch quiz attempts, character switching,
  unavailable geometry, explicit download, cold offline page/reload, offline saved
  writing, export/restore, and desktop/phone screenshots.
- Chromium touch strokes are dispatched through CDP using actual stroke medians;
  offline is browser network emulation. Neither is a physical-device result.
- Runtime dependency audit: zero findings.

### Chapter density verification

- Strict TypeScript and ESLint pass; Vitest passes 29 tests across four files,
  including canonical phonetics list grouping/order and source immutability.
- Chromium inspected lessons 1 and 6 at 1440px and 1280px desktop widths and
  390px emulated phone width; the 1040px desktop breakpoint also has no page
  overflow, including expanded chapter provenance.
- Lesson 1 at 1440×900: first section starts at 368px, sticky tools occupy 65px,
  the first phonetics section occupies about 2181px, vocabulary rows are 64px,
  and short dialogue turns are about 90px.
- Browser smoke exercised section selection, studied-state and pinyin-preference
  persistence across reload, and vocabulary-sheet focus restoration.
- Impeccable detector: no findings in the changed chapter components. This pass
  used the running development server; production build, offline behavior,
  Safari, and physical-device acceptance were not rerun.

### Course curation and English verification

- Pre-implementation checkpoint: `5e2e736` (`fix(lessons): compact chapter study layouts`).
- Strict TypeScript and ESLint pass. Vitest passes 43 tests in seven files,
  including all 15 lessons/200 sections, canonical immutability, source-order
  subsequences, unique section anchors, missing-input boundaries, valid personal
  prompts, person names versus countries, and the quarantined example.
- Translation regressions cover all untranslated course reading lines and
  comprehension questions, missing-English grammar explanations, supplied
  English precedence, nested source tables, and measure-word details.
- Production webpack build and corpus reconciliation pass with zero corpus
  errors/warnings; derived indexes still match their canonical inputs.
- All eight production Playwright API/mobile-Chromium scenarios pass, including
  curated/source switching, hideable English, optional-work completion exclusion,
  source-only and optional resume, ungraded response persistence, and cold offline
  reading with app-added English. Existing writing/download/backup flows also pass.
- Actual production-browser smoke confirmed saved core progress survives a
  source-only resume, Original source keeps all 12 lesson-15 sections without
  authored overlays, and Chinese classifiers remain visible when Meanings is off.
- Desktop (1440px) and emulated phone (390px/320px) surfaces were inspected;
  inspected pages have no horizontal overflow and view controls remain 44px tall.
  Impeccable detector reports no findings in the changed reader/vocabulary files.
- English aids were sampled for fidelity but are not independently validated
  textbook translations. No licensed audio, source images, answer keys, or
  transcription corrections were invented. Physical-device/Safari acceptance
  and public deployment remain outside this verification.

## Remaining acceptance

- WebKit launch is blocked by missing host libraries (GTK4, Graphene, GStreamer,
  libevent and related packages). No Safari result is claimed.
- Real Android/iOS touch, scrolling, PWA installation, installed cold launch,
  airplane mode, storage eviction/recovery, and OS-specific behavior remain unrun.
- Service-worker version rollover across two deployed builds is unverified.
- Corpus answer-key authoring, image assets, source listening audio, and cloud
  sync are not implemented. The authoring contract and AI extraction guide are
  in [the answer-key guide](exercise-answer-key-guide.md). Source
  corrections and missing audio/diagrams require their own source workflow. Automatic speaking comparison depends on a
  browser's on-device Mandarin language pack; real-device microphone,
  permission, and language-pack acceptance remain unrun.
- Browser exports are the backup mechanism; no guarantee against storage eviction.

See [mobile acceptance](mobile-acceptance.md) for the separate device checklist.

## Dependency audit

The full npm audit reports five high development-tool findings in
`eslint-config-next`, `@next/eslint-plugin-next`, `fast-glob`, `micromatch`, and
`braces` ([GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)).
The registry's latest braces 3.0.3 remains affected. npm proposes an incompatible
Next lint configuration downgrade to 14.2.35; it was not applied. Recheck when
patched tooling is available. `npm audit --omit=dev` reports zero findings.

## Privacy and source boundary

Local servers bind to 127.0.0.1. The owner confirmed authorization for private
hosting on 2026-10-15. The Vercel project requires Vercel Authentication for all
deployments. Explicitly enabled previews accept their Vercel deployment
hostnames. Production has a separate opt-in and custom hostname allowlist for
`chinese.kevinpurnomo.my.id`; other remote corpus access remains blocked. Public textbook
distribution is outside the authorization. See [private Vercel hosting](vercel-deployment.md).
Source-wide revisions are retained for a process lifetime; restart on intentional
corpus changes. No source anomalies were silently corrected.
