# Official shadcn registry health and remediation

All 16 shared component files are now installed from the official `@shadcn`
registry using shadcn CLI 4.21.4 and this project's `new-york` configuration,
which resolves to the Tailwind 4 `new-york-v4` sources.

Fourteen files match the retrieved source byte for byte. `dialog.tsx` and
`field.tsx` differ only in import paths rewritten by the official CLI from
registry paths to `@/components/ui/`. The installed registry implementations
are unchanged.

## Registry evidence

The configured shadcn MCP was connected through a stdio client. The audit used
`get_project_registries`, `view_items_in_registries`, and `get_audit_checklist`.
Its metadata confirmed the initial 15 names and the subsequently requested Select
exist in `@shadcn`. The current MCP returned
item metadata without source bodies, so the official CLI's read-only `view`
command supplied the full sources for comparison before installation with `add`.
This follows the [official MCP workflow](https://ui.shadcn.com/docs/mcp).

Evidence is saved under [shadcn-registry-health-2026-10-14](../../shadcn-registry-health-2026-10-14/):

- `mcp-registries.json`, `mcp-items.json`, and `mcp-audit-checklist.json` contain the tool results.
- `before-comparison.json` records the pre-installation local implementations and missing exports.
- `after-comparison.json` records the installed component exports and source hashes.
- `browser-acceptance.json` records rendered contrast, error states, navigation geometry, canvas bounds, and console errors.
- `mcp-select.json` and `select-comparison.json` record the subsequent official Select installation and its identical upstream/installed hashes.

[registry-sources.json](../../../components/ui/registry-sources.json) records every
registry item, source path, upstream SHA-256, installed SHA-256, and CLI alias
rewrite. Run the offline integrity check with:

```bash
npm run ui:registry:check
```

The check compares the installed snapshot with its recorded hashes. An intentional
registry update requires fetching and reviewing new sources and recording their
new hashes.

## Drift corrected

| Component | Pre-installation gap | Final state |
| --- | --- | --- |
| Alert | Custom implementation and study severity extensions inside the base file | Full official Alert; study severity is a separate composition |
| Badge | Reduced variants; destructive styling referenced an undefined class | Full official variants, including outline, ghost, link, and destructive |
| Button | Missing link variant, standard sizes, and variant/size attributes | Full official variants, sizes, attributes, and Slot composition |
| Card | Rewritten base with a custom `asChild` API | Full official Card family; reading sections compose Card inside semantic section wrappers |
| Checkbox | Custom base included a learning preference wrapper | Full official Checkbox; preference wrapper is separate |
| Dialog | Direct primitive aliases and a reduced footer API | Full official wrappers and footer close-button support |
| Empty | Missing `EmptyMedia` | Full official Empty family |
| Field | Missing seven helpers, orientation variants, grouping semantics, and error rendering | Full official Field family and semantics |
| Input | Simplified local replacement | Official source with external theme styles |
| Label | Simplified local replacement | Official Radix Label source |
| Native Select | Missing option/group components and the standard size API | Full official NativeSelect, NativeSelectOption, and NativeSelectOptGroup |
| Select | Owner requested replacing the native menus | Full official Select; all five feature selectors use its trigger, value, content, and item components |
| Separator | Simplified local replacement | Official Radix Separator source |
| Sheet | Custom Dialog aliases omitted the `side` API and Sheet-specific wrappers | Full official Sheet with all four sides and its own slots |
| Skeleton | Simplified local replacement | Official source with themed loading surfaces |
| Textarea | Simplified local replacement | Official source with external theme styles |

## Application composition and theme

`labeled-field.tsx`, `checkbox-field.tsx`, and `study-alert.tsx` contain the study
app's compositions. Their distinct filenames keep the official base APIs intact.
Feature code now uses standard Button props, official Select menus,
and a vocabulary composition of `SheetContent side="bottom"` and `SheetClose`.

The app's CSS supplies semantic color aliases and themes registry data slots:
teal/mint colors, flat cards and overlays, visible focus, 44px controls, accessible
placeholder colors, and severity feedback. Vocabulary-specific responsive
geometry stays on `vocabulary-sheet`; it does not remove the Sheet side API.
The installed `tw-animate-css` stylesheet supports the registry's state animations,
as described in the [official setup](https://ui.shadcn.com/docs/installation/manual).

## Select replacement

The owner subsequently requested the official Radix-backed Select. Settings text
size, vocabulary search type, writing character, download lesson, and reader
section navigation now use it. Visible labels are associated with each trigger;
source IDs, option order, printed labels, and persistence callbacks are retained.
The unused official NativeSelect base remains available in the shared library.

Menus use the app's flat white surfaces, mint focus highlight, teal text, 44px
options, and a 320px maximum height bounded by the available viewport. Triggers
truncate long labels to keep the reader toolbar stable; menu options show the full
labels. An unavailable download catalog disables the trigger and shows a
placeholder without introducing an invalid empty-valued SelectItem.

An explicitly chosen reader section now remains active while it intersects the
reading area. Pending automatic tracking cannot overwrite that choice with a
nearby section; normal tracking resumes when the reader scrolls away.

## Validation

- Registry integrity: all 16 component files match the recorded official installation.
- Export comparison: the original 15 components have no missing exports; Select matches its full upstream source byte for byte.
- ESLint and TypeScript passed.
- Production build passed, including corpus validation and index reconciliation.
- Unit/component tests: 28 passed across four files.
- Production API and Chromium E2E: all six passed.
- Select checks: keyboard selection and focus restoration, text-size persistence/reload/reader application, search-type requests and result reset, character/source URL context, source section choice and resumed tracking, lesson choice before downloading, unavailable-catalog disabling, and offline reader menu operation passed.
- Source order, checkbox label activation/persistence, vocabulary dismissal/focus restoration, ungraded response persistence, equal review-rating appearance, touch handwriting, writing review enrollment, rapid switching, downloads, cold offline restart, and backup export/restore passed.
- Browser measurements: placeholders 5.97:1; search control 47.59px high; cards had no shadow; backup input capped at 448px; canvas stayed above navigation at 390x600, 320x568, and 700x390; no page errors recorded.
- Desktop, tablet, phone vocabulary/writing, and failure-state screenshots were visually inspected in one batch.
- Select menus were visually inspected on phone and desktop: `.impeccable/review/mobile-select-writing.png` and `.impeccable/review/desktop-select-settings.png`.

Safari/WebKit remains opt-in at the owner's request. Browser emulation does not
establish physical-device acceptance. Canonical corpus files, local storage
schemas, staged document versions, and existing historical critique evidence
were retained. The working-tree Select policy in DESIGN.md was updated to reflect
the owner's request. No commit or public deployment was performed.
