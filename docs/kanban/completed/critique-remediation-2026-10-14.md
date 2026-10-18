# Critique remediation review, 2026-10-14

Compared the working tree, including its untracked UI components, with
[the critique](../../../.impeccable/critique/2026-10-14T05-26-28Z__components-layout-appshell-tsx.md).
Existing staged documentation and historical critique evidence were retained.

The subsequent [official registry audit and remediation](shadcn-registry-health-2026-10-14.md)
restored the full upstream component implementations and moved study-specific
compositions into separate files. The table below describes the final implementation.

## Existing implementation

The incoming changes already replaced the custom icons with Lucide, stacked the
home layout below 1040px, added shared route matching, compacted character
navigation, reduced lesson-row metadata, gave review ratings equal emphasis,
improved placeholder contrast, and capped the backup file input. Those changes
remain the foundation of this remediation.

## Gaps completed

| Gap in the incoming changes | Completed correction |
| --- | --- |
| Features imported custom controls from `form.tsx` and `surface.tsx`, while the corresponding shadcn files were unused. | Features import the canonical per-component UI files. Removed both duplicate modules. `LabeledField` composes `Field`, `FieldLabel`, and `FieldDescription`; `CheckboxField` composes the Radix checkbox and its associated label. |
| Generated defaults used shadows, 36px controls, and unresolved theme tokens. | Official registry files remain intact. External theme CSS supplies flat surfaces, teal/mint colors, 44px fields, visible focus, and severity feedback. Registry dependencies, including `cn`, are installed; app compositions use the existing utility. |
| The vocabulary sheet used the generated right-side drawer defaults rather than the app's phone sheet. | Vocabulary composes official `SheetContent side="bottom"` and `SheetClose` with responsive theme CSS. The full official Dialog and Sheet APIs remain available. Character links use the standard Button outline variant with a character-chip class. |
| Some reading/search panels and the navigation divider bypassed shared components. | Lesson and search sections compose official Card inside semantic section wrappers, preserving source IDs and order. Navigation uses Separator. |
| Writing setup was shorter, but starting practice did not bring the canvas into view. | Starting or restarting practice scrolls the canvas into view. Canvas size also respects viewport height for shorter phones and landscape use. |
| Writing loading/save failures still used ordinary status text, and drawing colors repeated theme values. | Failures use the shared error Alert. Normal stroke feedback remains a quiet status message. Hanzi Writer reads the shared theme tokens. |
| Loading cards/downloads could show empty-state instructions before IndexedDB resolved. | Shared Skeleton loading states are distinct from confirmed Empty states. |
| Search failures lacked severity and recovery states; changing search type could allow an old request to update the new selection. | Shared Alert, Skeleton, and Empty handle search outcomes. Changing type aborts the old request. Missing downloaded vocabulary has an explicit reconnect/retry message. |
| Audio availability explanations repeated before reading sections. | App-generated audio availability notes sit inside Source & verification. Canonical source content and section headings remain intact. |
| Six mobile labels crowded the bar at narrow widths. | Phone labels are Home, Read, Search, Write, Review, and Offline; accessible destination names, desktop labels, route matching, and active states are retained. |
| A newly invalid backup selection could leave a previously selected backup ready to restore. | Clear the pending backup whenever the file selection changes. |
| Browser checks could assess a tablet loading shell or skip review-rating verification. | Tablet checks wait for lesson content. Rating checks use an explicitly enrolled card. Checkbox label/persistence, Escape focus restoration, narrow navigation spacing, and canvas placement after starting practice are exercised. |

The field composition follows the [shadcn Field model](https://ui.shadcn.com/docs/components/field),
with owned styling and a small application composition for visible labels and
help text. Following the owner's subsequent request, all five selection controls
now use the official shadcn Select with bounded menus and touch-sized options.

## Validation

Final verification results are recorded with browser evidence in
[final-acceptance.json](../../../.impeccable/review/final-acceptance.json).

- ESLint passed.
- Standalone TypeScript checking passed, and production builds passed their TypeScript check.
- `npm test`: 28 tests passed across four files.
- Final production Playwright run: all six API and mobile Chromium tests passed,
  including Select keyboard operation, persistence, source context, explicit
  section selection and resumed scroll tracking, unavailable-catalog handling,
  and offline menu operation.
- Production builds validated the source corpus and reconciled all generated indexes.
- Chromium exercised source order, checkbox label activation and persistence, vocabulary dismissal/focus restoration, ungraded response persistence, equal review ratings, touch handwriting, writing review enrollment, rapid character switching, unsupported geometry, cold offline restart, downloads, backup export/restore, and responsive navigation.
- Search and exercise placeholder contrast measured 5.97:1 on white. Search fields exceeded 44px height. Cards had no shadow. The desktop backup input measured 448px wide.
- Complete canvases remained above phone navigation at 390x600, 320x568, and 700x390. Responsive home checks include 760px, 768px, and 820px widths after lesson content appears.

WebKit could not launch because host libraries are missing, including GTK 4,
Graphene, GStreamer, and related dependencies. Its application checks remain
unexecuted. The owner deferred Safari validation; default Playwright runs now
include API and Chromium only. Set `PLAYWRIGHT_WEBKIT=1` to include WebKit again.
Browser emulation does not establish physical-device acceptance.
The existing app on port 3000 was retained; verification used temporary production
servers on ports 3002 and 3003.

Screenshots are under `.impeccable/review/`, including `mobile-vocabulary.png`,
`mobile-writing.png`, `tablet.png`, `phone-navigation.png`,
`desktop-settings-error.png`, and `mobile-search-error.png`.

The original critique score, timestamp, source fingerprint, and staged document
versions were not refreshed. DESIGN.md has a narrow working-tree update for the
owner's requested Select policy. This report records implementation and validation;
it is not a new heuristic critique or public deployment acceptance.
