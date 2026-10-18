# Express Learn implementation and acceptance

Implemented on 2026-10-15 from [the implementation plan](express-learn-plan.md),
[PRODUCT.md](../../../PRODUCT.md), and [DESIGN.md](../../../DESIGN.md). The owner confirmed the
proposed Home, Read, Express, Write, Review phone navigation. The primary session
implemented UI and backend code; a GPT-6 Luna curriculum pass produced reviewed
source-reference metadata. No deployment or commits were requested or performed.

## Delivered behavior

The `/express` hub offers exactly Word list, Grammar, and Specialized HSK topics,
with Search source after those choices. Nested Express destinations retain the
selected navigation state. Vocabulary stays available on the secondary desktop
rail; phone source search has a visible return to Express.

- Word list discovers mounted books and chapters through manifest/book references.
  All 501 vocabulary occurrences across the current 15 chapters are available in
  source section and entry order. Supplementary section titles and proper-name
  labels remain visible. A chapter selector and scoped search retain URL scope.
- Grammar presents 22 Word, 17 Phrase, and 15 Sentence grammar points. All 54
  current canonical points have one reviewed app category. Detail pages preserve
  Chinese explanations, supplied English, existing attributed aids, examples,
  tables, and nested analysis. Early `topic_en` values containing printed pinyin
  stay pronunciation text rather than being treated as English.
- HSK 1 contains 12 everyday topic groups and a separate collection of exactly
  40 distinct essential source utterances, each with printed pinyin and an exact
  existing English aid. Required previous source turns accompany contextual
  replies. HSK 2 and HSK 3 say Upcoming without fabricated study material.
  Alignment remains explicitly unverified.
- Independent pronunciation controls sit beside word and sentence reading groups
  and eligible actual grammar examples. Bare patterns have no sound action.
  Discovery accepts compatible local Mandarin voices only, with no remote
  fallback, microphone, or autoplay. Only one utterance is active; Stop, failures,
  delayed voice discovery, unavailable voices, recheck, and route cancellation
  have explicit behavior.
- Existing vocabulary sheets retain source details, focus restoration, individual
  character practice, explicit enrollment, duplicate checks, and source-revision
  checks. Opening original source selects that reader mode at the canonical
  section anchor. Express browsing does not write lesson completion or enroll
  cards. No Dexie schema or backup-format change was needed.
- Meaning, printed-pinyin, and Chinese-text-size preferences apply to Express.
  Filters live in URLs; ephemeral session storage restores visited list position.
  Loading, no results, unavailable source, stale cursor, and retry remain distinct.

## Source and service boundary

App curation lives under `lib/express/curation/` and contains references and
editorial metadata, without copied Chinese learning content. See
[curation evidence](../reference/express-curation.md). The private server resolves each
locator through the validated canonical repository. Source English wins; exact
lesson-specific app English remains separate, attributed, and unable to replace
canonical nulls.

`scripts/build_express_catalog.py` discovers books and lessons and emits
`generated/express-catalog.json`. It validates its separate app schema, duplicate
membership, referenced records/context, essential distinctness and pinyin, and
course availability. Generation is deterministic and never rewrites source
indexes. Its output binds the source-byte revision and hashes its curation,
generator, schema, and English-aid inputs. Runtime rejects stale source joins,
changed app inputs, or altered catalog content.

Read-only endpoints are `/api/corpus/express`, `/words`, `/grammar`,
`/grammar/[category]/[pointId]`, `/topics/[courseId]`, and
`/topics/[courseId]/[topicId]`, under that same API prefix. Scoped lists default
to 50 results and accept 1 through 100; opaque cursors bind position, scope,
query, language, and Express revision. Envelopes keep `corpus_revision`,
`express_revision`, response `content_sha256`, and coverage separate. Successful
responses and failures use private/no-store headers. Request values never become
filesystem paths. Source errors omit private paths.

To regenerate for the current checkout:

```sh
npm run express:build
```

For another mounted root, generate offline into an explicit separate artifact,
then point `CHINESE_EXPRESS_CATALOG` at that output:

```sh
python3 scripts/build_express_catalog.py --corpus-root /private/corpus --output /private/derived/express-catalog.json
```

Production requests never generate or write the catalog. Restart the process
after intentional source/curation changes. Reading still needs a connection.
Express payloads and curation remain outside public assets and service-worker
precache. The Express shell replaces removed Downloads/Study precache entries.

## Validation evidence

| Level | Evidence |
| --- | --- |
| Type/style | ESLint and strict TypeScript passed. |
| Unit/component | 66 tests across 11 files passed. Eight focused Express backend/speech tests were also rerun after the final generator change. |
| Corpus | Temporary-copy reconciliation passed with zero validation errors/warnings and unchanged vocabulary, grammar, and sentence indexes. Six Python lookup tests passed. |
| Shared components | Registry check passed for all 18 installed official primitives. |
| Production | Final webpack/Serwist build passed, including TypeScript and route generation. |
| Browser/API | 13 production Chromium/API checks passed across the full run and two targeted reruns. The full confirmation run had 11 passes and two test-selector failures; async controlled-checkbox waiting and the Next route-announcer alert selector were corrected, and both interaction tests then passed. |
| Responsive | One initial batched capture and one confirmation batch covered hub, words, grammar, topics, and essential sentences at 320, 390, 760, 768, 820, and 1280 CSS pixels. The final batch added larger Chinese text at 320px. No horizontal document overflow was detected. |
| Review | The fresh Impeccable reviewer returned `ship` for all three scored material fixes: actual grammar heading/eligible audio placement, grammar meaning visibility/language attributes, and hub search reading order. This is a fix-scoring verdict. |
| Public/precache boundary | Built client chunks and service worker contain no Express catalog filename, curated course ID, or selected canonical sentence-ID markers. Source files and derived curation remain server-side. |

Browser checks cover actual private projections, membership, invalid scopes,
revision-bound paging, complete sentence collection, upcoming levels, chapter
search/no-results, vocabulary focus, source anchors/mode, preferences, source
failure/retry, synthetic local-voice interaction, cancellation, and list-position
restoration. Existing learning, handwriting, review, and backup checks also pass.
Offline tests exercise synthetic future chapter/book discovery and a chapter
with more than 50 words, without editing frontend constants.

Screenshots are local, ignored artifacts under `.impeccable/review/express/`.
The initial capture test reached its 30-second limit after its 30 main captures;
the bounded final test completed with a larger timeout and CSS-pixel screenshots.

## Android device-speech locale correction

Chromium's [Android speech bridge](https://github.com/chromium/chromium/blob/main/content/public/android/java/src/org/chromium/content/browser/TtsPlatformImpl.java)
enumerates voice languages using Java `Locale.toString()`. The previous
Mandarin matcher accepted hyphenated BCP 47 tags only, so a compatible local
`zh_CN` voice was incorrectly reported as unavailable.

The shared adapter now normalizes underscore-separated locales and Java script
forms such as `zh_CN_#Hans` before matching and setting the utterance language.
It retains the original voice object, mainland-Mandarin preference, local-only
requirement, Cantonese exclusion, explicit playback, and existing discovery bound.
This applies to Express, Lessons, and Writing without changing their controls.

Verification: eight new locale/selection regressions failed before the fix;
all 26 focused speech, study-pronunciation, Express-component, and recorded-example
tests passed afterward. Strict TypeScript and focused ESLint passed.
A running development-app Chromium smoke at a phone viewport exercised empty
voices becoming available through a delayed `voiceschanged`, no autoplay,
explicit Hanzi playback with `zh-CN`, Stop, remote/Cantonese rejection, and manual
recheck/playback with `zh_CN_#Hans` normalized to `zh-Hans-CN`.
The smoke used synthetic voice objects; it does not establish audible output
or physical Android Chrome/Brave acceptance.

## Mixed Hanzi/pinyin speech correction

The shared device-speech adapter removes Latin-letter pinyin and English
annotations before constructing an utterance. For example,
`爸爸 (bàba, dad)、妈妈 (māma, mom)。` is spoken as `爸爸、妈妈。`, rather
than repeating the words with a device-dependent English accent. Parenthesized
Hanzi remains available when pinyin comes first. Hanzi, sentence punctuation,
and unannotated numbers remain in the speech input; displayed source text and
canonical records are unchanged.

This is Chinese-text playback, not a pinyin pronunciation engine. Standalone
Latin-letter examples within explanations are omitted, not converted to guessed
Hanzi. The recorded phonetic-example controls are unchanged.

Verification: seven mixed-text regressions failed before the correction.
Afterward, all 35 focused speech, study-pronunciation, Express-component, and
recorded-example tests passed; strict TypeScript and focused ESLint passed.
A Node runtime smoke fed all 13 mixed Hanzi/Latin strings from Lesson 6 through
the actual speech adapter with a synthetic Android-locale voice. Every request
retained its source Hanzi sequence, contained no Latin letters or combining
marks, and used normalized `zh-CN`. The currency explanation produced
`人民币有三个单位：元、角、分，口语中分别读做：块、毛、分。`.
This verifies utterance construction, not audible physical-device output.

## Limits and future work

Physical iOS Safari and Android Chrome pronunciation have not been tested.
Mocked voices establish control behavior; they do not establish audible output,
installed voice availability, polyphonic accuracy, or physical-device acceptance.
No textbook recording or verified official HSK alignment is claimed.

Synthetic fixtures establish multi-book discovery and Express browsing. Existing
lesson-reader and writing/source-item routes still target the mounted current
book. A source-link helper deliberately returns no original-reader link for a
different book until its reader routes and existing practice APIs are migrated.
Review that integration before publishing a second book.

No design tokens or shared primitive source were changed. Pre-existing
DESIGN.md/sidecar freshness drift was reported and left unrepaired; the added
prose records implemented compositions rather than introducing a new system.
Canonical corpus files and learner migrations remain unchanged.
