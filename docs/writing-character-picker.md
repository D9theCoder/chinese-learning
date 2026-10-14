# Writing character picker

Developed in `/tmp/chinese-learning-writing-picker` on branch
`feat/writing-character-picker`, with a snapshot of the checkout's pending work.
Integrated using the feature-only patch onto `e42928f`, after the character
inventory API and removal of lesson downloads were committed. Integration keeps
that completed baseline and adds only the picker implementation, tests, and
documentation.

## Behavior

- A four-column Hanzi grid replaces the writing menu's single-column Select.
  Every tile is at least 44px wide and 52px high at the tested 320px phone width.
- Search accepts Hanzi, source words, printed pinyin with or without tone marks
  or spaces, and supplied English word meanings. `v` is accepted for `ü`.
- “Filter by lesson” starts off. Enabling it exposes lessons 1–15 and restricts
  results to vocabulary occurrences in that lesson. Reopening the picker keeps
  the lesson filter during the current page visit; reloading resets it.
- Each character retains all its vocabulary occurrences. A search/filter match
  carries the matching canonical source ID, source word, printed pinyin, and
  corpus revision into writing practice. The contextual source is preferred
  when it still matches. The original first-source inventory order is preserved.
- Pinyin and English are matched against source words containing the character.
  They are not invented individual-character readings or dictionary definitions.
- Previous/next navigation keeps its existing full-inventory sequence.
- Search receives focus on opening. Arrow Down/Up moves from search to results;
  grid arrow keys move one tile horizontally and four vertically. Home/End jumps
  to the first/last result. Enter/Space selects; Escape closes and restores focus
  to the trigger. Mouse/touch selection also restores trigger focus.

The feature uses the existing themed Button, Input, CheckboxField, LabeledField,
and NativeSelect components, Radix Popover for positioning/focus behavior, and
Lucide icons. Shared official registry components and DESIGN.md are unchanged.

## Scope and integration

The feature-only patch retained in the original development worktree contains
only the picker changes relative to the copied checkout snapshot. It excludes
the pre-existing API addition, inventory changes, and offline-removal changes.
Its applicability was checked against both that snapshot and `e42928f`. The
original feature worktree still holds copied pending work and is retained as
development evidence. The clean integration worktree and commit contain only
the feature diff relative to `e42928f`.

Implementation files:

- `components/writing/CharacterPicker.tsx`
- `components/writing/WritingPage.tsx`
- `lib/writing/character-options.ts`
- `lib/corpus/repository.ts`
- `app/globals.css`
- Search/source-fidelity unit checks and writing-picker browser checks.

## Validation

- Production build and corpus reconciliation passed.
- Typecheck, ESLint, and diff whitespace checks passed.
- Unit/component suite: 57 passed.
- Official UI registry check: all 16 existing components match their recorded
  installation hashes.
- Production browser suite: 9 passed, covering source order, persisted records,
  writing/review, backup restore, and lesson navigation alongside the new picker.
- Picker coverage checks four columns, popup viewport fit, and touch-target sizes
  at 320px and Pixel 7 widths and desktop 1440px; Hanzi, plain/tone pinyin, English,
  empty results, all 15 lesson filters, source context, keyboard grid movement,
  selection, and Escape/focus restoration.
- Desktop and phone captures were inspected together. One correction reduced the
  selection checkmark to 12px so it does not overlap narrow-screen Hanzi. The
  final production confirmation passed.

Screenshots are in `.impeccable/review/character-picker/` in the development and
integration worktrees. Phone
results use Chromium emulation and synthetic input. Physical-phone keyboards,
Safari, and Firefox have not been validated.

## Local preview

```sh
cd /home/kevin/coding/chinese-learning
npm run start -- --port 3103
```

Open `http://localhost:3103/writing`. Browser tests can use
`PLAYWRIGHT_PORT=3102 npm run test:e2e` after a production build.
