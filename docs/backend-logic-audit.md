# Backend logic audit

Reviewed on 2026-11-03. Scope included corpus API handlers and repository loading,
Search and Express filtering, index generation and Python retrieval, source
caching, IndexedDB storage and backup restoration, review scheduling, exercise
scoring, and quiz deck and session logic. Learner data is stored locally; this
application has no backend database or cloud synchronization.

The following defects were confirmed with failing regression tests and fixed.
Each has priority P2 because it can produce incorrect results, lose saved
workflow state, or prevent a normal operation from completing.

| Area | Confirmed defect | Fix |
| --- | --- | --- |
| Corpus search | Grammar and sentence limits were applied before rejecting stale source locators, so an invalid first hit could hide a valid later match. | Apply the result limit after canonical membership validation. |
| Express search | Grammar filtering omitted printed pinyin stored in headings, English topic titles, and nested example fields. | Search the relevant source fields under their language filters, including example translations and existing learning aids. |
| Source loading | Failed corpus, Express catalog, book, and lesson initialization promises could remain cached and prevent recovery after source repair. Corpus revision loading also started eagerly during module import. | Load lazily and evict rejected promises while retaining successful source snapshots. |
| Review enrollment | Concurrent enrollment could pass both existence checks and then fail with a duplicate-key error. | Check and add each recognition or writing card in one IndexedDB write transaction. |
| Review sessions | An implicit session with an empty timestamp could overwrite a session saved by another tab. | Compare the persisted session with the observed session inside the rating transaction; preserve intentional filter changes when that observation remains current. |
| Pinyin scoring | Strict normalization detached tones from their vowels, accepting `nǐ hao` and `ni hǎo` as equivalent. Internal neutral tones were also handled inconsistently. | Normalize numeric tones to their vowel positions and preserve tone positions in strict comparisons. Bump the evaluator version to `v2`. |
| Quiz choices | Different vocabulary records with the same English meaning could produce duplicate distractor options. | Deduplicate the displayed distractor values before selecting three. |
| Quiz recovery | Reloading after the last lost life but before Continue rejected the saved feedback state and restarted the run. | Resume that terminal feedback state so Continue can finish and save the result. |
| Source cache | A failed request could serve an old in-memory fallback after another tab had cleared the persistent cache. | Read row and generation consistently; recheck the persistent generation, row, and retention age before network-failure fallback. |
| Backup reminders | Completed quiz history was exported but excluded from changed-record counts, so quiz activity alone never triggered a backup reminder. | Count quiz results by their indexed completion timestamp. |

Canonical corpus files and the learner database schema were preserved. Existing
exercise scores retain their original evaluator version and remain visible;
older per-item correctness is treated as stale when revisiting an exercise.

Validation passed: 342 unit/component tests, 21 Python retrieval/validation tests,
52 production API/Chromium browser tests, TypeScript checking, the production
build (including corpus and quiz-bank validation), and linting of the active
codebase. Browser checks used mobile emulation, not a physical device.

Validation commands:

- `npm test`
- `python3 tests/test_lookup.py`
- `npm run typecheck`
- `npx eslint . --ignore-pattern '.claude/worktrees/**'`
- `npm run build`
- `PLAYWRIGHT_PORT=3107 npm run test:e2e`

The ordinary lint command scans the pre-existing untracked `.claude/worktrees/`
directory and reports errors there. The active codebase was linted with that
directory excluded. An initial production build was blocked by sandbox process
restrictions, then encountered a stale Webpack cache; moving the disposable
`.next/cache` aside allowed the production build to complete.
