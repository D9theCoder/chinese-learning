# Performance optimization, 2026-10-14

Measured production resource loading, warm corpus API latency, and IndexedDB
work before making changes. Implemented the confirmed improvements and validated
the learning flows without changing canonical content or shared UI primitives.

## Implemented changes

- The home page requests the downloaded-lesson count instead of deserializing
  every downloaded lesson payload.
- Downloads checks the offline shell once, collects the required geometry keys
  across saved lessons, and reads each asset once in a single IndexedDB batch.
  Geometry validity, source validation, missing assets, and stroke revisions
  remain part of readiness checks.
- The empty downloaded-study library defers the lesson reader until a lesson is
  opened. Offline English aids use one dynamic import per lesson. Online lessons
  receive only their own English aids from the server, preserving their initial
  rendered content. Serwist continues to precache the split JavaScript chunks.
- Next.js optimizes the `radix-ui` barrel imports. The official shadcn component
  files remain unchanged; their recorded registry hashes still match.
- The server reuses its source repository and schema compilation for its
  process-level corpus revision. Path, document schema, and identity validation
  still run when lessons are read. Learner and request state are not cached.
  Canonical corpus updates continue to require a server restart.
- Playwright accepts `PLAYWRIGHT_PORT` for an isolated production server beside
  an existing development server.

## Results

Raw observations: [before](../../performance-optimization-2026-10-14/before.json) and
[after](../../performance-optimization-2026-10-14/after.json).

| Measurement | Before | After | Change |
|---|---:|---:|---:|
| Empty `/study` loaded JavaScript, decoded bytes | 867,369 | 665,260 | 23.3% less |
| Lesson 4 loaded JavaScript, decoded bytes | 839,553 | 780,514 | 7.0% less |
| `/downloads` loaded JavaScript, decoded bytes | 780,925 | 771,068 | 1.3% less |
| Empty `/study` JavaScript requests | 18 | 12 | 6 fewer |
| Home downloaded-lesson query, returned JSON bytes | 372,708 | 2 | Count only |
| Downloads geometry query, returned JSON bytes | 15,291,930 | 1,019,015 | 93.3% less |
| Warm lesson catalog API, median round trip | 33.4 ms | 11.9 ms | 64.4% faster |
| Warm all-source search API, median round trip | 32.6 ms | 11.4 ms | 65.0% faster |
| Warm character inventory API, median round trip | 22.0 ms | 7.9 ms | 63.9% faster |

Geometry used 15 full-store scans before the change. Afterward, the batch issued
446 keyed reads in one transaction, without rereading shared assets for each
lesson. The fixture contains all 15 actual lesson payloads and all 446 licensed
geometry assets; it is confined to disposable browser storage. JSON byte counts
represent returned data, not physical IndexedDB storage or total process memory.

## Measurement limits

`scripts/measure-performance.mjs` uses production Next.js on localhost, fresh
Chromium contexts with Pixel 7 emulation, and 4x CPU slowdown. Page results are
medians of three navigations; API timings use seven requests after a warm-up.
There is no network throttling. JavaScript bytes are decoded resource bytes,
not compressed transfer sizes. The lesson comparison does not include the
additional per-lesson English-aid props in the HTML/RSC response.

Service workers were blocked to isolate route resource loading from installation
and precache traffic. This makes the registration component display its failure
alert. Consequently, the recorded LCP, FCP, CLS, and long-task values describe
that diagnostic state and are not normal-product Web Vitals acceptance results.
No material LCP improvement is claimed. There are no field INP measurements.

Writing's faster API response allowed character practice to initialize within
the after-run observation window. The before run ended with fewer DOM elements
and before that extra chunk loaded. Its page JavaScript and long-task values
are not comparable; no writing-page speedup or regression is inferred from them.

The home page's JavaScript size is effectively unchanged. Splitting offline aids
reduces route loading, but retains the complete aid set in the service-worker
precache so all saved lessons can open cold offline. These are local lab results,
not physical-device, slow-network, or real-user acceptance.

## Verification

- Production build and temporary-copy corpus reconciliation passed.
- Typecheck, ESLint, and `git diff --check` passed.
- Vitest: 50 unit/component tests passed, including per-lesson offline aid parity
  and readiness checks with different revisions and corrupt geometry.
- Python retrieval checks: 6 passed.
- UI registry check: all 16 tracked official components match.
- Production Playwright: 8 passed. Coverage includes desktop/tablet/phone layout,
  navigation and preferences, source order and English-aid labeling, saved
  progress, writing and rapid switching, review enrollment, cold offline study
  and writing, and backup restore.
- Reviewed the desktop home, phone home, and phone reader captures from normal
  service-worker-enabled acceptance. The established visual design is preserved.

## Reproduction

```sh
npm run build
npm run start -- --port 3100
```

In another terminal:

```sh
node scripts/measure-performance.mjs /tmp/chinese-learning-performance.json
PLAYWRIGHT_PORT=3101 npm run test:e2e
```

For a later performance pass, measure normal service-worker-enabled startup and
post-install study on a physical phone and a slow network. The reader still
renders thousands of source elements; profile section interactions before adding
memoization or virtualization. Final visual polish can use `$impeccable polish`.
