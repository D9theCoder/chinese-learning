# Static UI audit: primitives and base styles

Date: 2026-11-18. Read-only. No edits, builds, servers or renders.
Repo: /home/kevin/coding/chinese-learning

Scope: components/ui/*.tsx, app/styles/{ui,base,tokens,theme,tutor}.css, components/icons/icons.css.
Spec: DESIGN.md (Colors 291-331, Elevation 580-588, Shapes 590-601, Components 605-745, Cards 749-753, Inputs 755-757, Buttons/Chips 731-739, Do/Don't 1224-1258).

Method: read the source; computed WCAG contrast from the hex values in the `:root` (base.css:13-136) and dark (base.css:143-211) blocks. Checked whether each unlayered rule in base.css (lines 475 onward sit at brace depth 0, so they are unlayered) overrides the Tailwind utilities that shadcn components carry. "Latent" below means the primitive source still carries the value but a later unlayered rule overrides it at render.

Severity: P0 broken or unusable; P1 visible spec break in a shipped state (dark theme counts); P2 spec deviation or real affordance/touch/focus gap; P3 hygiene, latent, or doc wording.

Contrast pairs (dark theme unless noted):
| Pair | Ratio |
|---|---|
| control-edge #0a0908 vs surface #1d1c19 | 1.17 |
| control-edge vs ground #141311 | 1.07 |
| control-edge vs muted #26241f (segment track, choice hover) | 1.28 |
| control-edge vs vocabulary-hover #25231f (list-card hover) | 1.27 |
| accent-edge #0e2419 vs accent #1a3d2c | 1.36 |
| area-lessons-edge #0e2419 vs surface #1d1c19 | 1.04 |
| danger-edge #1f0e10 vs danger-background #3b1e21 | 1.23 |
| success-edge #0b1f18 vs success-background #16352a | 1.29 |
| success-edge vs surface | 1.01 |
| primary-edge #a8a399 vs primary #e8e5df | 2.00 (acceptable) |
| border #35322c (secondary button, Bubble hairline) vs surface | 1.33 |
| control-border #888378 vs surface | 4.52 (ok) |
| surface #1d1c19 vs ground #141311 | 1.09 |
| night #1e2538 vs ground | 1.22 |
| light: control-edge #68635a vs white | 5.96 (ok) |
| light: accent-edge #3f8f6b vs accent #cfe9da | 3.05 (ok) |
| light: danger-edge #c96a6e vs #fff0ef | 3.29 (ok) |
| light: success-edge #3f8f6b vs #e1f2e6 | 3.37 (ok) |
| light: border #cfcfc8 (secondary button) vs white | 1.57 (fails 3:1) |

## Headline findings

1. P1 (dark). Secondary buttons lose their boundary. base.css:553 sets `border-color: var(--border)` for `[data-variant="secondary"]`, not `--control-border`. Dark `--border` is #35322c (1.33:1 on surface) and the bottom edge is #0a0908 (1.17:1). The DESIGN text at Buttons (DESIGN.md:733) and DESIGN.md:325 say secondary and outlined buttons use `control-border`. Light is also short: #cfcfc8 on white is 1.57:1 (P2 in light).
2. P1/P2 (dark). Every 3px pressable bottom edge that paints on a dark surface is nearly invisible (table in section 3). Cards and choice tiles keep their 1px `control-border` (4.52:1), so they stay bounded, but the depth cue is gone. Selected and correct/incorrect states lose their edge too.
3. P2. Featured Home hub tile is a clickable card with no 3px edge and no press-down: hub-tile.tsx:248-249 renders `NightPanel as={Link}`, and `.night-panel` is a flat static class (ui.css:54-62). No `:active` rule covers `[data-featured]` (ui.css:426-431 excludes it).
4. P2. Focus rings deviate from the 3px focus-blue / 4px offset rule (DESIGN.md:735) in at least six places (section 6).
5. P2. Shadows: `box-shadow` is used as a 2px pressable edge on the segmented thumb (ui.css:141, 144), which DESIGN.md:580 forbids ("There are no box shadows") and does not document as an exception.
6. P2. Touch targets under 44px: segmented options default to `min-height: 40px` (ui.css:152); tutor resize button is 22px (tutor.css:99-102); Settings switches are bare 42x24 Radix switches with no 44px row target (SettingsPage.tsx:328-351, ui.css:211-212).
7. P2. Sheets have no radius: `[data-slot="sheet-content"]` (base.css:475-482) sets no `border-radius`, so `SheetContent` is square, against DESIGN.md:595 ("sheets ... take 16px corners"). The vocabulary sheet is explicitly `rounded-none` (components/source/VocabularyList.tsx:47).
8. P2. Dark-only theme branches in component CSS: ui.css:75, ui.css:937, base.css:483-485 (section 2).

---

## 1. Hard-coded colours (primitives and CSS)

No `#hex`, `rgb()`, `white`, `black` or Tailwind palette classes appear in components/ui/*.tsx except the items below. Every one is overridden at render by an unlayered rule, so each is latent.

- components/ui/dialog.tsx:42 `bg-black/50` on `dialog-overlay`. Overridden by base.css:957-961 (`background: var(--sheet-overlay)`, unlayered). Renders the indigo overlay in both themes. P3 latent. The source disagrees with DESIGN.md:325 (sheet-overlay token) and would break if base.css:957 were ever scoped away.
- components/ui/sheet.tsx:38 `bg-black/50` on `sheet-overlay`. Same override (base.css:957-961). P3 latent.
- components/ui/button.tsx:13 `bg-destructive text-white` (solid red, white text). Overridden by base.css:572-576 (pale `--danger-background`, `--destructive` text), which matches DESIGN.md:733 ("pale red with destructive text"). P3 latent. The primitive's own source contradicts DESIGN.md:733.
- components/ui/badge.tsx:15 `bg-destructive text-white` with `dark:bg-destructive/60`. No override exists in base.css for `[data-variant="destructive"]`, so this renders as written. The variant has no usage in the app (grep: 0 `<Badge variant="destructive">`). Contrast if used would be fine in both themes (white on the dark 60% blend is about 5.1:1), so P3 latent.
- ui.css:86 `background: #ffffff;` on `[data-tone="gold"]:hover`. Night-panel button only; night is the same in both themes, so the literal is harmless. P3.
- ui.css:399 `--hub-seal-ink: #fff;` (featured hub seal ink). P3.
- ui.css:493 `--hub-flood-deep: #0c111d;` (study hero). Night-only surface, so P3.
- ui.css:577-578 `rgb(255 255 255 / 0.12)` and `rgb(255 210 122 / 0.45)` on the inked area tile. The flood is always night in both themes, so these are safe; P3 (should be tokens).
- ui.css:71 `rgb(255 255 255 / 0.22)` night-panel printed frame. Documented decoration (DESIGN.md:616). OK.
- ui.css:101, 176, 274, 627-630 `rgb(255 255 255 / …)` on night surfaces. Night is theme-invariant, so OK; P3 hygiene.
- tutor.css:91, 108 `rgb(255 255 255 / 0.12)` hover on tutor head buttons; tutor.css:277 `rgb(227 181 79 / 0.28)` in a keyframe. P3.
- theme.css:28-144 literal sky palette. DESIGN.md:601 keeps the theme switch round as an illustration; the palette is art, so OK. theme.css:6-7 says "Scene colors are … the same in both themes", but theme.css:143-144 set dark-only cloud fills (`#1d4c54`, `#2b5d65`). P3 doc/code mismatch.

Token coverage: every colour token in the light `:root` has a dark counterpart except `--gold`, `--gold-deep`, `--glow` (base.css:80-82; shared on purpose, base.css:73-74) and `--header-grid` (base.css:71; intentional per comment). `--night-edge` exists only in dark (base.css:197). Light fallback is `transparent` (tutor.css:15), so the tutor launcher has no light border. P3.

## 2. `dark:` variants and theme branching

`dark:` classes in components/ui (source; all latent or overridden unless noted):
- components/ui/button.tsx:13, 15, 19 (`dark:bg-destructive/60`, `dark:focus-visible:ring-destructive/40`, `dark:bg-input/30`, `dark:hover:bg-input/50`, `dark:hover:bg-accent/50`). Overridden by base.css:508-571 for every variant used. P2 (spec forbids; the Tailwind utilities would apply if the unlayered rules were removed).
- components/ui/badge.tsx:15 (`dark:bg-destructive/60`, `dark:focus-visible:ring-destructive/40`). Not overridden; variant unused. P3.
- components/ui/input.tsx:10, 12; components/ui/textarea.tsx:9; components/ui/checkbox.tsx:16; components/ui/select.tsx:39. Overridden by base.css:698-722 and 802-815. P3 hygiene.
- components/ui/input-group.tsx:17, 30, 139, 155. Overridden by base.css:1106-1113, 1132-1142. P3.
- components/ui/tabs.tsx:75, 76, 77 (`dark:data-[state=active]:bg-input/30`, `dark:…text-foreground`). Default variant is overridden by ui.css:157 and 171-173; the `line` variant is unused. P3.
- components/ui/field.tsx:120 `dark:has-data-[state=checked]:bg-primary/10`. `Field` has 0 app usages. P3.

Theme branches in CSS (component-level, outside the token block):
- base.css:143 `:root[data-theme="dark"]:not(:has([data-world-screen]))`. The dark token block is skipped whenever any `[data-world-screen]` exists in the document, so the whole `:root` reverts to light tokens and `color-scheme` drops to light. This is a global side effect, not scoped to the world. DESIGN.md:438 says world palette is the same in both themes, so the intent is documented, but the implementation changes the whole document (header, tutor, scrollbars). P2, verify in a render.
- base.css:483-485 `:root[data-theme="dark"] :is([data-slot="card"], [data-slot="sheet-content"], [data-slot="dialog-content"])` adds an inset highlight. DESIGN.md:580 documents it for sheets and dialogs only; it also applies to `card`. P3 doc gap.
- ui.css:75 `:root[data-theme="dark"] .night-panel { border: 1px solid var(--night-edge); }`. Adds an outline to a static panel. DESIGN.md:580 says "Static cards (`Card`, `NightPanel`, `.quiz-resume`) … have no outline at all". Undocumented theme branch. P2.
- ui.css:937 `:root[data-theme="dark"] .setting-group { box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.04); }`. Undocumented shadow on a static settings panel; DESIGN.md:580 exempts only sheets and dialogs. P2.
- theme.css:36-150 (sky scene, dark-only); theme.css:164-166 (reduced motion). Art, documented as an illustration (DESIGN.md:601). OK.

## 3. Dark tokens and edges: where the 3px bottom edge paints

Light tokens are fine (every edge is at least 3:1 on its surface). Dark edges are the problem.

Dark edge tokens (base.css:150-201) and their painters:
- `--control-edge` #0a0908 (base.css:165). Painters:
  - base.css:554, 560 (secondary and outline buttons). Surface (1.17:1), ground (1.07:1). Secondary's side border is `--border` (1.33:1), so the whole boundary is faint (P1, headline 1).
  - ui.css:313 `[data-slot="list-card"]` default (surface, 1.17:1). The 1px `control-border` remains (4.52:1), so the card has a side outline and no bottom depth. P2.
  - ui.css:414 `.hub-tile[data-area]:not([data-featured])` (surface). Same. P2.
  - ui.css:802 `[data-slot="choice-tile"]` default (surface). Same. P2.
  - ui.css:215 `[data-slot="switch"]` 2px bottom (surface). P2.
  - ui.css:141, 144 segmented thumb inset 2px (surface thumb on muted track, 1.10:1; the thumb itself is faint). Selected state is also carried by weight 650 (ui.css:171-173), so it is not colour-only. P2.
  - base.css:1228 `.lesson-map-link` 3px (surface). P2.
- `--accent-edge` #0e2419 (base.css:156). ui.css:832 `[data-state="selected"]` choice tile over accent #1a3d2c (1.36:1). The selected tile keeps `selected-border` (#5fb58c) and bold text, so it still reads. P2.
- `--success-edge` #0b1f18 (base.css:174). ui.css:839 choice correct (1.29:1 over success-background). base.css:1185-1196 `[data-study-action="studied"]` (1.29:1). base.css:1229 `.lesson-map-link[data-state="perfect"]` if the cell sits on surface (1.01:1; cell background not checked). P2.
- `--danger-edge` #1f0e10 (base.css:169). ui.css:846 choice incorrect (1.23:1); base.css:575 destructive button (1.23:1). P2.
- `--area-lessons-edge` #0e2419 (base.css:201). ui.css:332 `[data-started]` list-card on surface (1.04:1). The started card's border is `selected-border` (ui.css:331), so the card still reads; the edge does not. P2.
- `--primary-edge` #a8a399 (base.css:150). Default button (base.css:545) and checked switch (ui.css:225) over #e8e5df (2.00:1). Visible. OK.
- `--on-night-edge` #b8b4ab (base.css:196) and `--primary-edge`, both themes. OK.

Surface-level flatness in dark: `--surface` #1d1c19 vs `--background` #141311 is 1.09:1. Static `Card`, dialogs and sheets depend on the 0.04 white inset highlight (base.css:483-485). That is what DESIGN.md:580 specifies, so it is documented, but it is very faint. Muted wells (#26241f) vs surface are 1.10:1. P2 (documented, but the ground-to-paper separation is near zero).

## 4. Radius, border, shadow and size deviations

Radius scale (DESIGN.md:592-597): 0 cells and seals; 16 surfaces; 12 pressable controls; 8 nested inside a control or tag.

- ui.css:866 `.choice-tile-key` radius `var(--radius)` (16px) on a 24px tall key (line 864). At 16px on 24px it reads as a capsule. DESIGN.md:596 puts key hints at 8px; base.css:1126 `.key-hint` uses 8px, so the two key hints disagree. P2.
- tutor.css:16 `.tutor-launcher[data-slot="button"]` radius 16px, min-height 52px, no 3px edge (lines 7-19). A pressable control at a surface radius; DESIGN.md:597 and 609 say 12px and 3px. P2.
- tutor.css:191-195 `.tutor-chip-remove[data-slot="button"]` `border-radius: 50%` at 26px. A circle on a pressable button; DESIGN.md:601 allows only "small dots", and DESIGN.md:1251 bans pill shapes on pressable buttons or tiles. The tap extension (`::before inset -9px`, tutor.css:198) brings the target to 44px. P2.
- tutor.css:132-134 10px dot `border-radius: 50%`. Documented small dot (DESIGN.md:601). OK.
- theme.css:19 `border-radius: 999px` on `.theme-toggle`. Documented (DESIGN.md:601). OK.
- ui.css:260 `[data-slot="progress"]` radius 12px on a 6px bar (ui.css:259), a capsule. Not pressable, so P3.
- base.css:748 `[data-slot="select-content"]` radius 12px; base.css:989 `[data-slot="popover-content"]` radius 16px. The two floating menus differ, and DESIGN.md:595 names only Bubble popovers at 16px. P3 doc gap.
- base.css:475-482 `[data-slot="sheet-content"]` sets no radius, so `SheetContent` is 0px. DESIGN.md:595 says sheets take 16px. P2. Same mismatch in components/source/VocabularyList.tsx:47 (`rounded-none`, explicit) for the vocabulary sheet.
- components/ui/checkbox.tsx:16 `rounded-[4px]` (literal px). base.css:810 overrides it to 12px, so the rendered corner is 12px and the source says 4px. `scripts/check-ui-foundation.mjs:5` excludes components/ui/**, so the literal is never flagged. DESIGN.md:599 says literal px radii are rejected by that checker; in practice only feature code is checked. P3.
- components/ui/badge.tsx:7 `rounded-full` (pill class). Overridden to 8px by base.css:609. DESIGN.md:596 documents tags at 8px. P3 latent.
- `.hub-icon` (ui.css:532, 34px cell, radius 8px inside a 16px card). DESIGN.md:610 says "34px copybook icon cell"; the 8px corner is undocumented for a non-control. P3.
- ui.css:603-626 `.hanzi-cell` radius 0 (ui.css:622 `var(--radius-cell)`). Correct. Also `.seal` 0 (ui.css:644). Correct. `.status-mark-cell` 0 (ui.css:674). Correct.
- tutor.css:83-89 `.tutor-seal` radius 12px (`var(--radius-control)`). A seal-named glyph with 12px; DESIGN.md:594 says seals are square. Decorative brand glyph, so P3.

Borders and shadows:
- ui.css:141, 144 segmented thumb uses `box-shadow: inset 0 -2px 0 var(--control-edge)`. Not a border, not a documented exception, and only 2px where DESIGN.md:609 says 3px. P2. Contrast: see section 3.
- base.css:778 input focus halo `0 0 0 1px var(--primary), 0 0 0 4px var(--accent)`. Matches DESIGN.md:757 (documented). DESIGN.md:580 says "There are no box shadows" and is contradicted by the halo and the inset highlight (see DOC-4).
- base.css:520 `[data-slot="button"] { box-shadow: none; }` and other `box-shadow: none` resets (base.css:479, 610, 721, 751, 984; ui.css:158, 316, 415, 700, 806, 900; tutor.css:184) confirm the default is flat. OK.
- Shadcn `shadow-xs`, `shadow-sm`, `shadow-md`, `shadow-lg` in components/ui (button.tsx:15, card.tsx:9, popover.tsx:32, sheet.tsx:62, input.tsx:10, textarea.tsx:9, input-group.tsx:17, select.tsx:39, checkbox.tsx:16, tabs.tsx? none) all neutralised by base.css (479, 520, 721, 751, 984, 1112, 1140). Latent. P3.
- Border: base.css:712 inputs `1.5px` ✓ (DESIGN.md:757); base.css:802-815 checkbox 1px control-border ✓.
- Border on Bubble: ui.css:896 `border: 1px solid var(--border)` ✓ (DESIGN.md:614 "1px neutral border hairline").

Size:
- base.css:508-516 `[data-slot="button"]` min-height 44px and `height: auto` override the shadcn sizes h-6..h-10 (button.tsx:23-31). All Button sizes render at ≥44px, so `xs`/`sm` are dead variants. P3.
- Skeleton: skeleton.tsx:7 `bg-accent` (grid-green in both themes) is overridden by base.css:1294-1298 (`background: var(--skeleton)`, `height: 22px`). ExpressWorldGrammar.tsx:313-314 passes `h-9` and `h-12`, which the unlayered `height: 22px` silently defeats. P3, verify the intended height.

## 5. Documentation contradictions

DOC-1. Pressable card edge. DESIGN.md:751 "Cards never take the pressable bottom edge: a card that is a link … shows it with a vocabulary-hover tint … never an edge or a lift." vs DESIGN.md:610 "Pressable cards (ListCard, Home HubTile, quiz mode tiles and score tickets)… 3px control-edge bottom edge" and DESIGN.md:580 "clickable cards (ListCard, Home HubTile …) carry a 1px control-border and a 3px control-edge bottom edge" and DESIGN.md:1234 "raised 3px-edge pressable surfaces … for clickable cards". Code follows 610 (ui.css:312-313). P1 doc (agents will follow the wrong rule).

DOC-2. ListCard border. DESIGN.md:751 "`Card`, `ListCard`, `Sheet`, `Dialog`, … carry no border" vs DESIGN.md:580 and 610 (1px control-border on ListCard) and ui.css:312 (`border: 1px solid var(--control-border)`). P2 doc.

DOC-3. Top rule on area cards. DESIGN.md:329 "never a top accent rule" and DESIGN.md:610 "(no top accent rule)" vs DESIGN.md:588 "Clickable cards adopt … an area-coded top rule / icon cell". Code follows 329/610 (corner wash, ui.css:283-302). P2 doc.

DOC-4. "No box shadows". DESIGN.md:580 "There are no box shadows." in the same paragraph as the dark inset highlight (`inset 0 1px 0 rgb(255 255 255 / 0.04)`), and DESIGN.md:757 (input focus halo as `0 0 0 1px primary, 0 0 0 4px accent`). Code also has the segmented 2px inset shadow (ui.css:141, 144) and ui.css:937. P2 doc. Suggest "no drop shadows; the listed inset/halo exceptions".

DOC-5. Switch edge and radius. DESIGN.md:609 "Pressable controls … carry a 3px solid bottom edge" and DESIGN.md:592 "Three-step radius scale" vs DESIGN.md:612 Switch "2px bottom edge" and "16px thumb with 4px corners" (ui.css:215, 239). P3 doc.

DOC-6. Badge role. DESIGN.md:596 "tags (`Badge`, the dialogue speaker name)" at 8px vs DESIGN.md:688 "`Badge` (counts only)" and DESIGN.md:743 "`Badge` remains for true counts only … Corpus field names … are never printed as pills". Code uses Badge as labels: components/express/GrammarIndex.tsx:121 ("English learning aid"), components/express/ExpressLessonRunner.tsx:763 ("Name in source"), :819. P2 doc and code.

DOC-7. Focus treatment. DESIGN.md:735 "All interactive elements share a (3px) focus-blue outline offset by (4px)" vs DESIGN.md:757 (inputs keep the outline outside the halo) and code: base.css:781 and 1145 use `outline-offset: 6px` for inputs and input groups, and DESIGN.md:325 says `focus` identifies keyboard focus. P3 doc (add the input carve-out to 735).

DOC-8. Secondary button border. DESIGN.md:733 "Secondary buttons use white with `control-border` and `control-edge` bottom edges" and DESIGN.md:325 "control-border … reserved for … outlined buttons" vs base.css:553 (`--border`, the quiet divider). Code contradicts the doc (see headline 1). P1 in dark.

DOC-9. Sheets. DESIGN.md:595 "sheets … take 16px corners" and DESIGN.md:580 "sheets and dialogs have no outline" vs base.css:475-482 (sheet has no radius) and VocabularyList.tsx:47 (`rounded-none`). P2 doc/code.

DOC-10. Overflow. DESIGN.md:1246 "Don't make a modal, sheet or dialog scroll … Scrolling inside a dialog is a layout defect" vs base.css:1038 `overflow: auto` on dialog-content and VocabularyList.tsx:47 `overflow-auto`. DESIGN.md:601 caps the vocabulary sheet at 85dvh, which is not the same as allowing scroll. P3 doc/code.

DOC-11. Floating menus. DESIGN.md:595 names Bubble popovers at 16px and says nothing about select menus; base.css:748 gives select menus 12px and base.css:989 gives popovers 16px. P3 doc gap.

DOC-12. Radius lookup. DESIGN.md:599 "literal pixel radii are rejected by scripts/check-ui-foundation.mjs" vs scripts/check-ui-foundation.mjs:5 (scope excludes components/ui/**) and components/ui/checkbox.tsx:16 (`rounded-[4px]`). P3 doc.

DOC-13. Scope of the world palette. DESIGN.md:1243 "No blue or purple on UI surfaces" is Express-only, while DESIGN.md:316-318 uses informational blue for notices app-wide. Not a contradiction if read as scoped; P3 wording.

DOC-14. Sky colours. theme.css:6-7 comment says the scene colours are the same in both themes; theme.css:143-144 set dark-only cloud fills. P3 code comment.

## 6. Missing states, focus and touch targets

Focus:
- Global `:focus-visible { outline: 3px solid var(--focus); outline-offset: 4px }` at base.css:274-277 (unlayered) covers every element that does not override it. Matches DESIGN.md:735.
- Overrides away from spec:
  - ui.css:433 `.hub-tile:focus-visible { outline: 2px solid var(--primary); outline-offset: 3px }`. P2.
  - ui.css:434 `.hub-tile[data-featured]:focus-visible { outline-color: var(--glow); outline-offset: -6px }` (gold, drawn inside). P2.
  - ui.css:78 `.night-panel :focus-visible { outline-color: var(--glow) }`. Gold on night, covers featured hub tile and night panels. P2.
  - ui.css:227-230 `[data-slot="switch"]:focus-visible { outline: 2px; offset 2px }`. P2.
  - theme.css:26 `.theme-toggle:focus-visible { outline: 2px solid var(--glow); offset 2px }`. P2 (header is night in both themes; glow is readable there, but the rule is not focus-blue).
  - tutor.css:21 keeps focus-blue (OK). tutor.css:93 `.tutor-head :focus-visible { outline-color: var(--glow) }`. P3.
  - tutor.css:174 `.tutor-field:focus-within { outline: 2px solid var(--focus); outline-offset: 2px }`. P3.
  - tutor.css:184 `.tutor-input[data-slot="textarea"]:focus-visible { outline: none; box-shadow: none }`. The focus indicator moves to the wrapper at tutor.css:174. P3.
  - base.css:781 and 1145 input and input-group offset 6px (see DOC-7). P3.
  - ui.css:315 `[data-slot="list-card"] { overflow: hidden }` may clip a 4px-offset ring on links that touch the card edge. Not rendered, so unverified. P3.
- Primitives that render focus through shadcn `focus-visible:ring-[3px]` (button.tsx:7, checkbox.tsx:16, input.tsx:10) are neutralised by `box-shadow: none` in base.css:520, 721, 814, 1140, so the ring is gone and the global outline applies. OK.

Disabled:
- Native `button:disabled { opacity: .55; cursor: default }` (base.css:283-286) covers Button, Checkbox, Tabs triggers, Radix Select triggers. Matches DESIGN.md:735. OK.
- Inputs and textareas disabled (base.css:788-793). Switch disabled (ui.css:231-234). Choice tile disabled (ui.css:849-852). OK.
- Select items have no disabled rule (base.css:753-764). Not verified whether any `SelectItem` is disabled. P3.

Reduced motion:
- Global `@media (prefers-reduced-motion: reduce) { *, *:before, *:after { animation: none !important; transition: none !important; } }` at base.css:1445-1451 covers seal stamp (ui.css:652), result band (ui.css:772-776 only under no-preference, so no motion), hub transitions, and tutor animations. OK.
- Press-down collapse is gated by `no-preference` in every painter: base.css:537-542, ui.css:337-342 (list-card, only when a `[data-lesson-row]` is active, see below), ui.css:426-431 (hub tile), ui.css:853-858 (choice tile). OK.
- ui.css:337-342 collapse for `[data-slot="list-card"]` is keyed on `:has([data-lesson-row]:active)`, not on the card. Only LessonRow sets that attribute (components/lessons/LessonRow.tsx). A generic ListCard does not collapse. P3.
- Featured hub tile: no collapse (no rule), see headline 3. P2.

Touch targets under 44px:
- ui.css:152 `[data-segmented] > button` default `min-height: 40px`. Segmented controls without `data-size` take this default. The `data-size="sm"` variant extends its hit area with `::after inset: -7px 0` (ui.css:190-194) to 44px; the default does not. P2.
- tutor.css:99-102 `.tutor-resize[data-slot="button"]` 22px × 22px (overrides base.css:516 `min-height: 44px` by specificity). No hit extension. P2.
- components/settings/SettingsPage.tsx:328-351 use bare `<Switch aria-labelledby>` in `SettingRow` (components/ui/setting-row.tsx), so the 42×24 track (ui.css:211-212) is the target. DESIGN.md:612 says `SwitchField` makes the whole row (44px) the target. P2.
- base.css:767 select scroll buttons `min-height: 32px`. P3.
- tutor.css:198 chip remove, 26px with `::before inset: -9px` = 44px hit area. OK.
- base.css:1029-1031 `.vocabulary-sheet .sheet-close` is 44px wide. OK. (The generic dialog close size was not checked.)

## 7. Verified OK (so the reader knows what was checked)

- base.css:516 `[data-slot="button"] min-height: 44px`; base.css:523 radius 12px; base.css:533-536 3px edges on default, secondary, outline, destructive, gold; base.css:543-547 default (primary-edge); base.css:572-576 destructive pale red (matches DESIGN.md:733).
- base.css:959-961 sheet/dialog overlay uses `--sheet-overlay`; base.css:1040 dialog radius 16px.
- base.css:712 input 1.5px `control-border`; base.css:778 focus halo matches DESIGN.md:757.
- base.css:1106-1113 input-group border and flat.
- ui.css:283-302 area tints are corner washes, no top rules (DESIGN.md:329, 610).
- ui.css:312-314 list-card border, 3px edge, 16px radius (matches DESIGN.md:610).
- ui.css:803-806 choice tile 12px, 44px min, 3px edge.
- ui.css:690-701 result band flat with 2px top border and no shadow (DESIGN.md:613).
- ui.css:893, 896-900 Bubble z-index 60, 1px `border` hairline, 16px radius, no shadow (DESIGN.md:614).
- ui.css:603-626 hanzi cells 0px; ui.css:638-653 seal 0px; ui.css:668-684 status marks 0px cells.
- components/ui/*.tsx: no `text-white` other than button.tsx:13 and badge.tsx:15; no hex or rgb literal in any primitive.

## 8. Component design issues outside the spec

These do not violate DESIGN.md as written. They are API, ownership and robustness problems a reviewer would flag. Only what was read in source is listed.

### 8a. Variant and size APIs that do not do what they say

- P2. components/ui/button.tsx:23-31 defines `xs`, `sm`, `lg`, `icon-xs`, `icon-sm`, `icon-lg` sizes. base.css:516-518 forces `min-height: 44px; height: auto` on every button, and base.css:577-583 forces every `data-size^="icon"` to 44px. base.css:586-590 forces every button svg to 22px, which cancels the `[&_svg:not([class*='size-'])]:size-4` and `size-3` classes at button.tsx:24 and 28. Result: `size="sm"` (41 call sites) renders identical to the default; `icon-xs` (1 call site) is 44px. Why: the API promises sizes that never render, and the reader cannot tell from the class strings. Fix: keep one touch size in the cva (`min-h-11`), delete the dead size keys, or give `sm` a real visual height and move the 44px rule behind a `touch` flag.
- P2. components/ui/select.tsx:28, 37, 39 expose `size="default" | "sm"` as `data-[size=default]:h-9 data-[size=sm]:h-8`. base.css:709-713 sets `min-height: 44px` and base.css:720 `height: auto`, so the prop is inert. Fix: remove the prop or have it drive a token.
- P3. components/ui/input.tsx:10 `h-9` and components/ui/checkbox.tsx:16 `size-4` (16px) versus base.css:711, 720 (44px min, auto height) and base.css:803-804 (checkbox 20px). The source and the render disagree on the same element. Fix: same as above; one sizing owner per primitive.
- P3. Two sizing vocabularies for fields: `data-size="search" | "compact"` on input-group (base.css:1116-1119) and a `size` prop on Select (select.tsx:28), with no size at all on Input. Fix: one `size` prop on every field primitive.
- P3. components/ui/dialog.tsx:64 sets `max-w-[calc(100%-2rem)]` and `top-[50%] left-[50%]` with translate arbitrary values, while base.css:1033-1041 sets `width: min(500px, …)`, `max-height: 85dvh`, `padding: 30px 24px` and `position: fixed` for the same element. Dialog geometry has two owners. Fix: put geometry in one place (the base rule or the cva).
- P3. components/ui/badge.tsx:7-19 has six variants; in the app only `secondary` is used (2 call sites). `destructive`, `outline`, `link`, `ghost` have no uses. Fix: keep the variants the product uses and delete the rest.

### 8b. Primitives restyled by other files through `data-slot` and attribute selectors

- P2. The look of each primitive lives in 3 to 5 files, not in the primitive. Button: base.css:508-591, ui.css:80-102 (`[data-slot="button"][data-tone="gold"]`), tutor.css:7-199 (about 20 `[data-slot="button"]` selectors, e.g. tutor.css:7, 90-108, 150-155, 185-199), theme.css:8-26, reader.css:39-41. Card, Dialog, Sheet, Popover, Input, Select, Checkbox, Tabs: base.css:475-1041. Fix: each primitive owns its styles in one file (or in its cva); feature CSS may place a primitive through a documented prop or class, never restyle its internals.
- P2. The Tailwind classes in these primitives are cancelled by unlayered rules, so the source does not describe the rendered component. Examples: card.tsx:9 `rounded-xl border bg-card shadow-sm` (all four cancelled by base.css:475-482), button.tsx:7 `rounded-md … focus-visible:ring-[3px] … shadow` (cancelled by base.css:523, 520, 274-277), badge.tsx:7 `rounded-full` (cancelled by base.css:609). DESIGN.md:1194 documents this as the escape hatch, but it is the default for every primitive. Fix: delete the cancelled utilities from the primitives, or move the look into the cva; add a check that flags unlayered `[data-slot]` rules in base.css so new ones are reviewed.
- P2. Popover content is styled twice: base.css:982-992 (`[data-slot="popover-content"]` border, radius, background) and ui.css:892-901 (`.bubble-content[data-slot="popover-content"]` border, radius, background, box-shadow). Fix: one rule, keyed on a variant class.
- P2. `tone` is a data attribute restyled in CSS, not a variant. ui.css:79 says so ("a tone, not a registry variant"); five feature call sites use `data-tone="gold"` outside components/ui. button.tsx has no `tone` key in its cva. Fix: add `tone` to `buttonVariants`.
- P3. Specificity-by-exclusion selectors: `:not(.search-filters-dialog [data-segmented])` and the matching `[data-slide-group]` form appear 18 times in ui.css (lines 109-194), and `[data-segmented][data-segmented]` doubling appears at ui.css:136, 146, 165, 177, 185 to win the cascade. Fix: put the variant on the group (`data-variant`) and select that, instead of excluding an ancestor.
- P3. components/ui/tabs.tsx:34 `line` variant is unused, and `data-segmented` is set only for the default variant (tabs.tsx:55), so `line` falls back to stock classes (tabs.tsx:75-77 with `dark:` and `text-foreground/60`). Fix: delete `line` or give it an owned rule.
- P3. components/ui/tabs.tsx:50 takes `ref` from `useSlidingIndicator`, and `{...props}` (line 58) is spread before `ref={ref}` (line 59), so a consumer's ref is silently dropped. Fix: merge refs instead of overriding.

### 8c. Overlay stacking, focus and dismissal

- P2. Z-index does not match DESIGN.md:580 (overlay 50, sheet 51). components/ui/sheet.tsx:62 gives `sheet-content` `z-50`, the same as its overlay (base.css:962); dialog-content is z-51 (base.css:1035). Select and Popover content are z-50 (components/ui/select.tsx:64, components/ui/popover.tsx:32), so a Select or Popover opened from inside a Dialog or Sheet paints under the dialog content. No such nesting was confirmed in source; Bubble (z-60, ui.css:893) is the only floating layer that clears it. Fix: define layer tokens (overlay 50, content 51, floating 60) in tokens.css and use them in all five primitives.
- P2. components/source/VocabularyList.tsx:486-491 overrides Radix's `onCloseAutoFocus`: it calls `preventDefault()`, returns early when `activeEntry` is set, and restores focus by hand with `trigger.current?.focus()`. The primitives provide no default restoration policy, so each caller reimplements it. Fix: have the primitive accept a `returnFocusRef` (or rely on Radix's default) and keep the escape hatch for the one case that needs it.
- P2. components/ui/study-sheet.tsx:23-38 attaches a document-level capture `keydown` listener for every mounted StudySheet, including when closed (the guard is `openRef`, line 25). Lines 28-33 construct a fake `KeyboardEvent` and pass it to `onEscapeKeyDown`, so the handler never sees the real event (no real target, `stopPropagation` ignored), and only `defaultPrevented` is mirrored back (line 34). The wrapper exists to beat Radix's attach timing. Why: fragile and dependent on Radix internals. Fix: pass the real event through SheetContent's `onEscapeKeyDown`, or move the early-dismiss logic to `onOpenChange`, and delete the synthetic event.
- P3. components/ui/dialog.tsx:73 and components/ui/sheet.tsx:77 use `focus:ring-2 focus:ring-ring` (`focus:`, not `focus-visible:`), so the ring also appears on pointer click. The two close buttons are copy-pasted with different icon sizing (sheet.tsx:78 `size-4`; dialog has none). Fix: one shared close button using `focus-visible:`.
- P3. components/ui/dialog.tsx:53 and components/ui/dialog.tsx:96 both name a prop `showCloseButton`, with different meanings (content close button vs footer close button). Fix: rename the footer prop.
- P3. The close button is appended after the children (dialog.tsx:70-78, sheet.tsx:76-81), so it is last in tab order and last for screen readers. Fine to keep; document it.
- P3. components/ui/select.tsx:55 defaults `position="item-aligned"`, which places the list over the trigger. DESIGN.md:661 asks for bounded scrolling menus on phones; base.css:746 caps height at `min(320px, …)` but does not stop item-aligned positioning from pushing the list off-screen. Fix: default to `popper` on small viewports.
- P3. components/ui/popover.tsx:57-65: `PopoverTitle` is typed `ComponentProps<"h2">` but renders a `div`, so consumers cannot get a heading level. Fix: render an `h2` (or accept `as`).

### 8d. Animations on layout properties

- P3. ui.css:30-35 `[data-slide-ready] > .slide-indicator` transitions `width` and `height` (layout properties) for 420ms alongside `transform`. ui.css:19-20 sets width and height from measured offsets. Fix: keep the indicator at a fixed size per group and move it with `transform`, or scale it, so only `transform` animates.
- P3. Hard-coded durations bypass the motion tokens: ui.css:271 (`600ms`), ui.css:482 (`260ms`), ui.css:568-570 (`220ms`), base.css:529-531 uses tokens (fine). Fix: use `--motion-*` tokens.
- Verified OK: the result band (ui.css:777-786) animates transform and opacity only; the progress fill (ui.css:270-272) animates transform; the seal (ui.css:652) animates opacity and `scale`; the switch thumb (ui.css:242-244) animates transform.

### 8e. States and ARIA

- P2. components/ui/choice-tile.tsx:46 `aria-description={ariaDescription ?? statusCue}`: a caller-supplied description silently removes the "Correct" / "Not quite" cue. DESIGN.md:611 requires the Check or X plus `aria-description` on checked states. Fix: join the two strings.
- P2. components/ui/choice-tile.tsx:26, 32, 34: three overlapping ways to express selection: the `state` prop, an `aria-pressed` prop that overrides it (`ariaPressed ?? …`), and role detection (`role === "radio"` or `aria-checked`). Precedence means `state="selected"` with `aria-pressed={false}` paints the selected style while announcing "not pressed". Fix: derive ARIA from `state` only; expose a separate radio variant.
- P2. components/ui/button.tsx has no `loading` or `aria-busy` state. DESIGN.md:680 lists "disabled and loading states" as required for `Button`. (Spec gap, noted here because it is an API gap.) Fix: add `loading` that sets `aria-busy`, disables the button, and shows an icon inside the same 44px box.
- P3. components/ui/skeleton.tsx:7 has no `role`, `aria-busy` or screen-reader text; 14 call sites. Fix: a `status` wrapper with `aria-busy="true"` and a visually hidden label.
- P3. components/ui/progress.tsx:8-22: `cells` (a boolean that changes the DOM), `cellStates` and `visited` (two ways to set the same state). DESIGN.md:617 documents both. Fix: keep `cellStates`, derive `visited` from it.
- P3. base.css:283-286 disabled is shown by opacity only (`button:disabled { opacity: .55 }`) and the primitive sets no `aria-disabled`. DESIGN.md:735 already permits opacity, so this is a note, not a violation. Fix: none required; keep the text-contrast check DESIGN.md:735 asks for.
- Verified OK: ChoiceTile correct and incorrect states carry an icon and bold text (ui.css:835-848, choice-tile.tsx:57-59), so they are not colour-only. Segmented selection adds weight 650 (ui.css:171-173). Switch checked state moves the thumb (ui.css:246-249).

### 8f. Ownership and dead components

- P3. Zero imports outside components/ui: alert, checkbox, field, label (grep of `ui/<name>"` outside components/ui). Dead primitives keep dark variants and literal values in circulation (field.tsx:120 `dark:`). Fix: delete or wire up.
- P3. components/ui/study-sheet.tsx is a 41-line wrapper whose only job is the Escape hack in 8c; once that is fixed it can be deleted in favour of `Sheet`.

## 9. Corrections to earlier sections (these supersede the text above)

- Section 8f "dead primitives" is WRONG. Alert, Checkbox, Field and Label are imported inside components/ui: study-alert.tsx imports `Alert`; checkbox-field.tsx imports `Checkbox` and `Label`; labeled-field.tsx imports `Field`; switch.tsx and field.tsx import `Label`. Retract the bullet. Likewise "`Field` has 0 app usages" (section 2, field.tsx:120) is misleading: `Field` is used through `LabeledField` (12 external imports).
- Headline 3 says "Featured Home hub tile". ui.css:476 calls the featured tile the Word list tile. Read it as "featured hub tile (Word list)". The finding itself stands: hub-tile.tsx:248-249 renders `NightPanel as={Link}`, with no 3px edge and no press-down.
- Headline 1 cites DESIGN.md:325 for secondary buttons. Cite DESIGN.md:733 for secondary (DESIGN.md:325 names outlined buttons only).
- Headline 8 lists base.css:483-485 as P2. Section 2 gives P3. Use P3.
- base.css:143 world-screen bullet (section 2, P2) is DOWNGRADED to P3, documented intent. world-chrome.css:2-6 states the header and tutor are not rendered and the palette is the same in both themes; world-chrome.css:7-12 sets `color-scheme: dark`, `--focus: var(--glow)` and the night-deep background. The global side effect is intended; no violation.
- Section 8a: `size="sm"` appears 16 times on the same line as `<Button`, plus 25 other `size="sm"` props outside components/ui. The "41 call sites" figure is not Button-only. The size-variant finding stands for the 16 Button uses and base.css:516-518.
- Section 8a Badge: `secondary` has 3 call sites in 2 files (GrammarIndex.tsx:121; ExpressLessonRunner.tsx:763, 819), not 2.
- Section 8c sheet close: base.css:1040-1058 (`[data-slot="dialog-close"]` and `[data-slot="sheet-content"] > button:last-child`) forces 44px min size and 22px svg on BOTH close buttons. The sheet's `size-4` (sheet.tsx:78) is cancelled. The ring-on-pointer-click finding (`focus:ring-2`, dialog.tsx:73, sheet.tsx:77) stands: no rule in base.css:1040-1058 removes box-shadow. The `> button:last-child` selector could restyle a caller's own last-child button in a sheet; not triggered in the two `showCloseButton={false}` sheets read (VocabularyList.tsx:482-504 ends with `{detail}`; ExpressWorldWords.tsx:516-520 places the close first).
- Skeleton (section 4): base.css:1294-1298 forces `height: 22px`, which defeats `h-9`/`h-12` (ExpressWorldGrammar.tsx:313-314) unless the element sits inside `.express-loading`, where express.css:17-18 sets `height: 90px`. Qualified, P3.
- Checkbox shape (new, P3, section 4): components/ui/checkbox.tsx:16 and base.css:803-810 give a 20px box a 12px radius. CSS clamps radii that sum above the box size, so the rendered checkbox is a full circle. DESIGN.md:597 asks for 12px on checkboxes, so the spec itself produces a circle. The same clamp applies to `.tutor-resize` (tutor.css:99-103, 22px box, 12px radius). Owner decision needed (P3).
- Dark-mode wiring (section 2): globals.css:48 `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *))`. The `dark:` utilities follow the APP theme (data-theme), not the OS. Where they are not overridden they are live theme branches, as stated.
- Advisor gaps closed: alert, label, field, checkbox were checked for imports (see above). Bubble and HubTile were read in part (below).

### 9a. NEW finding: Bubble close button loses its primitive styles (P2)

- components/ui/bubble.tsx:84-90 renders the close `Button` with `data-slot="bubble-close"`. components/ui/button.tsx:53-60 sets `data-slot="button"` first and spreads `{...props}` last, so the prop overwrites it. The close button therefore stops matching every `[data-slot="button"]` rule in base.css:508-591 (min-height 44px, border, radius, ghost hover, 22px icon) and ui.css:918 (`.bubble-close[data-slot="button"]`, which never matches). Why it hurts: the Study-tip close target can drop below 44px and lose its ghost hover, silently. Fix: remove the `data-slot` prop from the call site, or make the Button spread `data-slot` before props with a `slot` override. Same risk at components/express/CollectionPractice.tsx:133, components/vocabulary/SearchPage.tsx:63, components/lessons/LessonReaderHeader.tsx:42 (these pass the same value `"button"`, so they are harmless today). Verified by reading the spread order; not rendered.

## 10. Coverage ledger (for the next pass)

Status key: DONE = read in full for the audit scope; PARTIAL = read in part or grepped only; NOT DONE = not opened.

Audit categories (1-6 from the brief, plus section 8 component design):
- 1 Hard-coded colours: DONE for components/ui .tsx (grep, every file), ui.css, base.css, tokens.css, theme.css, tutor.css. PARTIAL for icons.css (grep only: no literals found).
- 2 dark: and theme branching: DONE (grep across components/ui, ui.css, base.css, tutor.css, theme.css; globals.css:48 checked).
- 3 Dark tokens and edges: DONE (base.css:13-211 diffed by script; every edge selector traced; contrast computed).
- 4 Radius, border, shadow, size: PARTIAL. Literal radii and shadows grepped across all styles; sizes checked for button, select, input, checkbox, dialog, sheet, sliding group. Not checked: tabs sizes, list-card hover geometry, icons.css geometry.
- 5 Doc contradictions: PARTIAL. DESIGN.md read at 256-420 (in part), 580-601, 603-617, 647-700, 731-757, 1224-1258. NOT read: DESIGN.md 420-580, 618-647 (partly), 700-730, 758-1223 (incl. 1163-1222 Tailwind rules, beyond the sections checked).
- 6 Missing states and touch targets: PARTIAL. Focus overrides, disabled, reduced motion and touch sizes checked for ui.css, base.css and tutor.css. Not checked: input-group geometry in a render, dialog close hit area beyond base.css:1040-1058.
- 8 Component design (section 8 of the report): PARTIAL.

Files:
- app/styles/tokens.css: DONE.
- app/styles/ui.css: DONE (all 971 lines read).
- app/styles/base.css: PARTIAL. Read 1-136, 137-211 (dark), 212-223, 270-277, 278-300, 440-600, 600-700 (section headings), 696-800, 800-860, 955-1060, 1100-1150, 1180-1197, 1224-1230, 1292-1300, 1445-1451. NOT read: 300-440, 600-696 (partly), 860-955, 1060-1100, 1150-1180, 1197-1224, 1230-1292, 1300-1445, 1451-1502.
- app/styles/theme.css: PARTIAL (lines 1-30 read; colour and dark-branch lines grepped).
- app/styles/tutor.css: PARTIAL (lines 1-24, 78-103 read; radius/border/size grepped; the rest not read).
- components/icons/icons.css: PARTIAL (grep only: no colour literals; stroke and animation lines grepped; reduced-motion count 2). NOT DONE for geometry.
- components/ui/button.tsx: DONE. badge.tsx: DONE. card.tsx: DONE. dialog.tsx: DONE. sheet.tsx: DONE. popover.tsx: DONE. select.tsx: PARTIAL (lines 1-100 read; 100-189 not). tabs.tsx: PARTIAL (lines 1-99 mostly). input.tsx, textarea.tsx, checkbox.tsx, input-group.tsx: PARTIAL (class strings only; input-group addon/text sections not read). switch.tsx: PARTIAL. choice-tile.tsx: PARTIAL (lines 1-60). progress.tsx: PARTIAL (lines 1-50). sliding-group.tsx: DONE for measurement logic (lines 1-68 read; render 68-116 not). study-sheet.tsx: DONE. bubble.tsx: PARTIAL (lines 1-98). hub-tile.tsx: PARTIAL (grep only). result-band.tsx: PARTIAL (grep only). night-panel.tsx, seal.tsx: DONE. list-card.tsx: DONE. skeleton.tsx: DONE. setting-row.tsx: PARTIAL (grep only).
- NOT DONE: alert.tsx, label.tsx, labeled-field.tsx, field.tsx (read by grep only), pinyin-text.tsx, empty.tsx, separator.tsx, checkbox-field.tsx, status-mark.tsx, study-alert.tsx, input.tsx (class string read via grep only).

Open items for the next pass: the Bubble close bug (9a) is the highest-value item; confirm by render at 390px. Then read base.css 1300-1445 and DESIGN.md 420-580 for categories 5 and 6.

## Remaining scope gaps (superseded by section 10)

- No browser render. Contrast is computed from hex values; no in-app screenshot.
- components/ui/sliding-group.tsx, labeled-field.tsx, study-alert.tsx, pinyin-text.tsx, progress.tsx and select.tsx were checked only through their CSS hooks and class strings, not read line by line.
- components/icons/icons.css was not audited in depth (no colour or radius literals found in grep).
