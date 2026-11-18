# UI Audit Fix Report — Lane G1 (Accessibility & Touch Targets)

Branch: `fix/ui-audit-g1-a11y`  
Target port for before/after renders: `3133` (`390x844` and `1280x800`, light and dark)  
Impeccable setup note: `/impeccable:impeccable` did not resolve as a slash command in this harness, so `SKILL.md` and `reference/craft-floor.md` were read in full and the `impeccable` CLI (`context`, `detect --json`) was run directly.

## Fixes Implemented

| Issue | Change | Files Edited |
|---|---|---|
| **C1** Touch targets & labels (`<= 44px` controls, programmatic `Switch` labels) | Linked all 8 Settings switches to real `<label htmlFor>` elements via `id="setting-<key>-control"` and added `cursor-pointer` on `SettingRow` labels; expanded `Switch` interactive hit area to `44x45px` via `::after` (`after:-inset-x-[2px] after:-inset-y-[12px]`) around its `42x24` copybook track; raised `CharacterPicker` search `<InputGroupInput>` height from `42px` to `44px` (`min-h-11!`). | `components/ui/switch.tsx`, `components/ui/setting-row.tsx`, `components/settings/SettingsPage.tsx`, `components/writing/CharacterPicker.tsx`, `tests/components/settings-navigation.test.tsx` |
| **C2** Focusable locked HSK cards | Removed `tabIndex={0}` from locked HSK 2–6 `<li>` cards so non-interactive cards are no longer keyboard tab stops while retaining descriptive text. | `components/lessons/LessonCatalog.tsx`, `tests/components/lessons-catalog.test.tsx` |
| **C3** Flat heading hierarchy on `/lessons/[lessonNumber]` | Promoted chapter `<h1>` from `--type-section` (`18px`) to `--type-lesson-title` (`32px` / `2rem`) so `<h1>` visually dominates part `<h2>` (`22px`) cleanly at 390px and 1280px without horizontal overflow. | `components/lessons/LessonReaderHeader.tsx`, `tests/components/lesson-reader.test.tsx` |
| **C4** `Bubble` close button loses `Button` rules | Preserved `data-slot="button"` on the close `<Button>` by moving the marker to `data-bubble-close=""` (keeping `.bubble-close` class), restoring `44x44px` icon sizing, `12px` radius, `box-shadow: none`, `.bubble-close[data-slot="button"]`, and shared focus ring. | `components/ui/bubble.tsx`, `tests/components/bubble.test.tsx` |
| **C5** Unstable accessible names on `aria-pressed` toggles | Kept stable accessible names (`Mark studied`, `Flag for later`, `Play this section (device voice)`, `Play {syllable}`, `Play {first} then {second}`, `Play a test sentence`) paired with `aria-pressed` state instead of mutating button labels (`Studied · undo`, `Remove flag`, `Stop playing...`). | `components/lessons/LessonSection.tsx`, `components/lessons/SectionRenderer.tsx`, `components/lessons/PhoneticContrasts.tsx`, `components/settings/VoiceSetting.tsx`, `tests/components/lesson-reader.test.tsx`, `tests/components/phonetic-contrasts.test.tsx` |
| **C6** `SettingsIcon` looked like the Day/Night sun | Replaced the six-ray sun with a closed 6-tooth mechanical gear outline + punched open axle bore (`r="2.7"`) on the 24-unit grid with 2px round `currentColor` strokes, one `var(--icon-accent)` (`stroke="none"`, `fillRule="evenodd"`) shape, and preserved `<g data-part="gear">` for the `60deg` hover/focus turn. Verified visually at `22px` and `16px` in light & dark. | `components/icons/SettingsIcon.tsx`, `tests/components/icons.test.tsx` |
| **C7** Focus-ring deviations in G1-owned files | Enforced shared `3px solid var(--focus)` with `outline-offset: 4px` on `Switch`, removed shadcn blurry ring/outline utilities from `TabsTrigger`, enforced shared focus ring over `--selected-border` on keyboard-focused `CharacterPicker` options, and applied shared focus ring on non-featured paper `HubTile` links (keeping night-panel `--glow` on `[data-featured]`). | `components/ui/switch.tsx`, `components/ui/tabs.tsx`, `components/ui/hub-tile.tsx`, `components/writing/CharacterPicker.tsx`, `tests/components/settings-navigation.test.tsx`, `tests/components/sliding-group.test.tsx` |

## Before / After Measurements (`getBoundingClientRect` & Computed Styles)

Data captured via `node docs/ui-audit-18-11-2026/fixes/g1/measure.mjs` across `390x844` & `1280x800`, light & dark (`before-measurements.json`, `after-measurements.json`):

| Metric | Before | After |
|---|---|---|
| Settings `Switch` `<label htmlFor>` count | `0 / 8` (`aria-labelledby` only; clicking label did not toggle) | `8 / 8` (`id="setting-<k>-control"`; clicking label toggles `aria-checked`) |
| Settings `Switch` hit target (`::after` padding-box) | `42 x 24px` (no pseudo hit-box) | `44 x 45px` (`elementFromPoint` hits switch at top `-8px` & bottom `+7px`) |
| `CharacterPicker` search `<input>` rect | `196 x 42px` (390px) / `230 x 42px` (1280px) | `196 x 44px` (390px) / `230 x 44px` (1280px); `0` controls under `44px` |
| Locked HSK 2–6 cards tabbable | `5 / 5` (`tabIndex="0"`, `isFocusableInTabOrder: true`) | `0 / 5` (`tabIndex: null`, `isFocusableInTabOrder: false`) |
| `/lessons/1` `<h1>` vs `<h2>` size | `18px` vs `22px` (inverted) | `32px` vs `22px` (Lesson 15 longest title also `32px` vs `22px`, `overflowX: 0`) |
| `Bubble` close `getBoundingClientRect` & attrs | `36 x 36px`, `data-slot="bubble-close"`, blurry `box-shadow` halo | `44 x 44px`, `data-slot="button"` + `data-bubble-close`, `boxShadow: none` |
| `Bubble` close focus ring | `3px`, `offset: 3px`, `boxShadow: ...2.98px...` | `3px solid var(--focus)`, `offset: 4px`, `boxShadow: none` |
| `Mark studied` / `Flag for later` names on toggle | `"Mark studied"` -> `"Studied · undo"` / `"Flag for later"` -> `"Remove flag"` | `"Mark studied"` -> `"Mark studied"` (`aria-pressed="true"`), `"Flag for later"` -> `"Flag for later"` (`aria-pressed="true"`) |
| `SettingsIcon` (`[data-icon="settings"]`) | `22 x 22px`, 6 unstroked rays + filled orb (`["body","gear"]`) | `22 x 22px` & `16 x 16px`, closed 6-tooth cog + open `r="2.7"` bore (`["body","gear"]`) |
| `Switch` focus ring (light / dark) | `2px solid rgb(50,111,228)` / `rgb(122,165,255)`, `offset: 2px` | `3px solid rgb(50,111,228)` / `rgb(122,165,255)`, `offset: 4px`, `boxShadow: none` |
| Selected `CharacterPicker` option focus ring | overridden by `2px solid var(--selected-border)`, `offset: -2px` | `3px solid var(--focus)`, `offset: 4px`, `boxShadow: none` |

## Needs Owner (Out-of-Lane Files Not Edited by G1)

The following files belong to other lanes (`S1`, `S2`, `G2`, or shared e2e tests) and were **not** modified by G1. Where G1 applied Tailwind utility overrides in owned `.tsx` files, these CSS rules should still be simplified cleanly by their owners:

1. **`app/styles/ui.css` (Owner: S1)**
   - Lines `206-230` (`[data-slot="switch"]` & `[data-slot="switch"]:focus-visible`): Move the `44x45px` `::after` hit-box (`position: relative;` already set; add `[data-slot="switch"]::after { content: ""; position: absolute; inset: -12px -2px; }`) into `ui.css` if desired natively, and change `[data-slot="switch"]:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }` to remove the override (inheriting `3px solid var(--focus); outline-offset: 4px;` from `:focus-visible`).
   - Line `433` (`.hub-tile:focus-visible`): Change `outline: 2px solid var(--primary); outline-offset: 3px;` to `outline: 3px solid var(--focus); outline-offset: 4px;` (keeping `.hub-tile[data-featured]:focus-visible` night-panel `--glow` intact).
2. **`app/styles/base.css` (Owner: S1)**
   - Line `1134` (`[data-slot="input-group"] input[data-slot="input-group-control"]`): Update `min-height: 42px` to `min-height: 44px` so all `InputGroupInput` instances meet C1 without per-caller `min-h-11!`.
   - Line `1221` (`.character-picker-grid .character-picker-option[aria-selected="true"]`): Scope to `:not(:focus-visible)` (`.character-picker-grid .character-picker-option[aria-selected="true"]:not(:focus-visible)`) so keyboard focus does not compete with selection outline.
3. **`components/progress/StudyProgress.tsx` & `tests/e2e/*` (Owners: S2 / G2)**
   - `components/progress/StudyProgress.tsx:96`: Still uses `{mark?.studied ? t("Studied · undo") : t("Mark studied")}` with `aria-pressed={Boolean(mark?.studied)}`. Kept untouched as outside G1-owned files.
   - `tests/e2e/mobile-learning.spec.ts:576,780` & `tests/e2e/mobile-redesign-coverage.spec.ts:112`: Assert `{ name: "Studied · undo", exact: true }` on `#dc2-ec1-l01-s01` and `#dc2-ec1-l15-s01`; should be updated to `{ name: "Mark studied", exact: true }` paired with `toHaveAttribute("aria-pressed", "true")` to match the C5 reader fix.

## Verification

- `impeccable detect --json` on `/lessons/1`, `/lessons`, `/settings?section=reading`, `/quiz`, `/writing?character=你&source=dc2-ec1-l01-v001`: exit `0`, 0 error/warning findings (advisories only for body copybook grid & pre-existing Data hint wrapping).
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run ui:check`, `npm run i18n:check`, `npm run build`: all pass cleanly.
