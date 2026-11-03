# Handoff: Tailwind componentization (phase 2)

Branch: `feat/tailwind-migration` (uncommitted; nothing pushed). Phase 1 (CSS → Tailwind, visuals identical) is done and verified. This handoff covers phase 2: replace class-string constants and marker classes with components, and settle the CSS layering. Behaviour and visuals must stay identical.

## Current state (phase 1, verified)

- Lint (incl. `ui:foundation`, `css-ownership`), `tsc`, vitest (43 files / 327 tests), `python3 tests/test_lookup.py`, build, and `PLAYWRIGHT_PORT=3200 npm run test:e2e` (51 tests) all pass.
- Computed-style diff vs a build of `master` (14 routes × 390/1280 × light/dark): only benign diffs (zero-width separator border, `end` vs `flex-end`, sub-pixel widths, two extra `<script>` chunk tags on `/offline`, `/`, `/quiz`).
- Seal sparks ("chips") removed from `hub-tile.tsx` / `ink-carve.ts` / `ui.css`.
- `.claude/agents/haiku-worker.md` shows as deleted in git status; not part of this work.

## Architecture as it stands

- Tokens: `app/styles/tokens.css` (`@theme inline`). Entry: `app/globals.css`.
- **Layering rule that matters:** feature CSS is *unlayered*; only 13 bare-element resets in `base.css` sit in `@layer components`. Unlayered CSS beats Tailwind utilities regardless of specificity. So a utility on a `Button`, `NightPanel`, or `.pinyin` element loses to `[data-slot="button"]`, `.night-panel`, `.pinyin`, etc. Current workaround: `!` utilities (`justify-between!`, `p-7!`) or keeping a CSS rule (`.vocab-row`, `.character-chip[data-slot="button"]`, `.character-picker-trigger[data-slot="button"]`, `.status`, `.reader .dialogue-line`).
- Do **not** wrap `ui.css` or the `[data-slot="button"]` primitive in a layer as a quick fix: tried twice, it changes tabs, field-set and every Button's geometry.
- Class constants live in `components/ui/class-names.ts` (shared) and next to components (local). Marker classes kept for CSS/test hooks: `study-state`, `vocab-row`, `lesson-row`, `character-chip`, `vocabulary-entry`, `express-word-row`, `dialogue-line`, `reader`, etc.
- Guards: `scripts/check-ui-foundation.mjs` (no arbitrary `text-[…]` sizes; use `text-(length:--type-x)`), `scripts/check-css-ownership.mjs` (`.night-panel`, `.hub-tile`, `[data-segmented`, `[data-slot="progress"]`, `[data-slot="list-card"]` styled only in `ui.css`; use `<NightPanel>`, `<ListCard>`, `<HubTile>`, `<Progress>`).

## Goals

1. Promote recurring class constants to small components (props, not strings):
   - `studyEmptyClass` → `<StudyEmpty>` (wraps `Empty`; 14 call sites).
   - `lessonRowClass` / `lessonEntryClass` → `<LessonRow>` / `<LessonEntry>` (`LessonCatalog`, `app/lessons/page.tsx`).
   - `studyStateClass` + `data-[state=…]` chains → a `cva` `studyState` variant (`neutral | perfect | practiced`) used by `StudyStateBadge`, character chip, writing cue/status, picker trigger.
   - Hub/menu rows (`hubRowClass`, `expressMenuClass`), `headerSettingsClass`, `vocab` rows as needed.
2. Move remaining legacy rules into `@layer components` (or onto components) so `!` modifiers can be dropped. Do this one rule family at a time with the style-diff harness.
3. Replace marker classes with `data-*` attributes / roles; update e2e selectors (`.lesson-row`, `.reader.font-large`, etc.) in the same change.
4. Dissolve `class-names.ts`: each constant moves next to the component that owns it.

## Rules for every change

- Visual identity is the contract: no design changes. Read `PRODUCT.md` and `DESIGN.md` before touching UI; do not edit `DESIGN.md`.
- Match style: 2-space indent, double quotes, semicolons, `@/` imports, PascalCase component files. Local Prettier works: `npx prettier --print-width 110 --write <files>` on changed files only.
- Preserve corpus fidelity; do not touch `books/`, `manifest.json`, `schemas/`, `generated/`.
- Tailwind v4 facts: `text-(length:--var)` for font sizes (`text-(--var)` parses as colour); `hover:` is wrapped in `@media (hover:hover)`; `translate-*` uses the `translate` property, not `transform`; a compiler/regex that rewrites tokens must never touch string *values* (a past bug turned `"large"` into a class name in `LessonReader.tsx`).
- No commits unless the user authorizes. When authorized: branch only (never `master`), commit format `<type>(<scope>): <imperative summary>` ≤72 chars, end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; PR via `gh`, squash-merge, PR body ends with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
- Next.js here has breaking changes; read `node_modules/next/dist/docs/` before touching routing/config.

## Verification loop (run after each batch)

```bash
npm run lint && npm run typecheck && npx vitest run
npm run build
PLAYWRIGHT_PORT=3200 npm run test:e2e        # port 3000 may be held by the user's dev server; do not kill it
```

Visual parity (baseline = `HEAD`/`master` build):

```bash
git worktree add --detach <tmp>/base master && ln -s $PWD/node_modules <tmp>/base/node_modules
(cd <tmp>/base && npm run build && setsid nohup npm run start -- --port 3101 &)
npm run build && setsid nohup npm run start -- --port 3100 &
# computed-style diff script (Playwright): compare every element's computed props, both ports,
# routes / /learn /practice /lessons /lessons/1 /lessons/3 /appendices/1 /express /vocabulary /writing /review /settings /quiz /offline,
# widths 390 and 1280, light and dark. Zero-width borders, align-items start/flex-start, route-announcer are benign.
```

Restart the 3100 server after every rebuild (it serves stale CSS otherwise). Free ports with `fuser -k 3100/tcp` (never `pkill -f next`).

## Subagent plan (faster development)

Constraints (from project memory): Haiku only — **never Opus**; effort `low`, `medium` (default) or `high` by task; avoid `xhigh`/`max`. Agents must not run builds concurrently (they share `.next`) and must not touch ports 3000/3101.

Past failure: long free-form tasks on large files overflowed Haiku's context ("Autocompact is thrashing"). Keep each agent to ≤3 files, give an exact before/after recipe, and tell it to report in ≤10 lines.

Split the work so agents edit **disjoint files** and the lead owns shared files (`class-names.ts`, `globals.css`, `base.css`, `ui.css`):

| Wave | Who | Work | Effort |
| --- | --- | --- | --- |
| 0 | Lead | Create the new components (`StudyEmpty`, `LessonRow`, `StudyStateBadge` cva, etc.) and the style-diff script; define exact call-site recipes. | — |
| 1 | Haiku ×N, parallel, one per file group | Swap call sites to the new components. Groups: (a) review/ + quiz/, (b) express/ + vocabulary/, (c) lessons/ + app/lessons, (d) writing/ + progress/, (e) settings/ + home/ + layout/. Each agent edits only its group. | medium |
| 2 | Haiku, single | Run `lint`, `typecheck`, `vitest` only (no build). Report failures with file:line. | low |
| 3 | Lead | Run build, restart servers, run style diff; fix real diffs. | — |
| 4 | Haiku, single | Run `npm run test:e2e` (`PLAYWRIGHT_PORT=3200`) and report failing test names + first error lines. | low |
| 5 | Haiku ×N, parallel | Replace marker-class selectors in `tests/e2e/*.spec.ts` and `tests/components/*` with roles/`data-*` (disjoint test files). | medium |
| 6 | Lead | Layering pass: move one rule family at a time into `@layer components`, drop its `!`, re-run style diff. Not parallelizable (shared CSS). | — |
| 7 | Haiku, single, last | `prettier --print-width 110 --write` on changed files, then `tsc` + `eslint`; revert any edit that breaks them. | low |

Agent prompt template:

> In `/home/kevin/coding/chinese-learning`, edit ONLY these files: `<list>`. Replace `<exact old pattern>` with `<exact new pattern>` (import from `@/components/...`). Do not change class tokens, logic, tests, CSS, or any other file. Do not run `npm run build` or touch ports 3000/3100/3101. After editing run `npx tsc --noEmit` and `npx eslint <files>`; revert any edit you broke. Report in ≤10 lines: files changed, tsc/eslint status.

Lead reviews every agent diff (`git diff -- <files>`) before the next wave; agent reports are claims, not evidence.

## Known benign diffs / traps

- `button.inline-flex` / Button overrides: a utility that sets a property `[data-slot="button"]` also sets (display, gap, padding, font, radius, white-space, min-height) will lose unless `!` or a CSS rule is used. Check with the style diff before assuming a conversion is safe.
- `.pinyin`, `.zh`, `.small`, `.muted` are sanctioned global semantic classes (unlayered); utilities on those elements lose.
- `rem`-based utilities scale with 200 % text; the e2e "reflow at 200 percent text" test caught `max-md:w-11`; use `px` where the legacy CSS used `px`.

## Definition of done

- No class-string constants for recurring UI patterns; they are components or `cva` variants.
- No `!` utilities introduced for layering; no marker classes used only as test/CSS hooks.
- Lint, typecheck, vitest, build, e2e (51) pass; style diff shows only the benign list above in light and dark at 390/1280.
- This file updated with what changed; changes left uncommitted unless the user authorizes a commit.

## Progress log

Worktree `claude/tailwind-componentization-handoff-b775e9` (based on `feat/tailwind-migration`, uncommitted).

Done (lint, typecheck, vitest 327, build, e2e 51 all pass; computed-style diff **not** re-run):

- `<StudyEmpty>` (`components/ui/StudyEmpty.tsx`) replaces `studyEmptyClass` at all 14 call sites.
- `<LessonEntry>` / `<LessonRow>` (`components/lessons/LessonRow.tsx`) replace `lesson-row-styles.ts` (deleted).
- `studyState` cva (`components/ui/study-state.ts`, `surface: filled | bare`) replaces `studyStateClass` and the inline copies in `LessonReader` and `CharacterPicker`.

Second batch (same checks pass: lint, typecheck, vitest 327, build, e2e 51):

- `class-names.ts` dissolved (goal 4): `LearningTranslation`, `SessionHeading`/`StudyFilterRow` (`components/review/SessionHeading.tsx`), `LessonSectionShell`, `WordListCard`, plus local `HubRow` (StudyHub), `HeaderSettingsLink` (AppShell) and `ExpressMenu` (ExpressPage). Marker classes (`meaning`, `learning-translation`, `session-heading`, `lesson-section`, ...) are still emitted by these components.

Third batch (lint, typecheck, vitest 327, build, e2e 51 pass; computed-style diff vs the phase-1 commit `8ea0eb7`, 14 routes x 390/1280 x light/dark: zero real diffs; the only output is a `/writing` auto-margin flip between runs, which is timing noise):

- `StudyProgress` writing cue/status strings now use `studyState` (`surface: "bare" | "filled"`); only the character-chip chain keeps its own string (it adds border/pressed/hover).
- `.night-panel` base rule moved into `@layer components`; `p-7!`, `lg:p-9!`, `py-5.5!`, `px-6!` dropped from `StudyHome` and `QuizSetup`.
- Marker classes `lesson-row` and `learning-translation` (used only by e2e) replaced by `data-lesson-row` / `data-learning-translation`; specs updated.

Style-diff harness (Playwright, compares computed layout/paint properties of every element on two servers) lives outside the repo; rebuild it from the "Verification loop" section when needed.
