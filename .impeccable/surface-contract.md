# Learning application

Visitor mode: Operate. Personal phone study; English controls and canonical Chinese content.

## Direction contract

THESIS: The copybook supplies the look and the interaction is a game: one small step at a time in Express Learn, with the lesson reader as the canonical book. A source-backed current lesson leads; a metric grid does not organize the app.

OWN-WORLD: The copybook. Indigo ink shell, cool paper surfaces ruled in printed grid green, grid-green selection, Kai Hanzi in practice cells, a cinnabar seal on finished work, corners by role (0px cells, 8px surfaces, 12px pressable controls), precise Hanzi/pinyin alignment. Standard buttons and bottom navigation carry every task.

STORY: Start or resume an actual lesson, read its source-ordered sections, reveal vocabulary, practice one character, and save work locally. Availability and partial content have explicit text labels.

FIRST VIEWPORT: A compact teal product header precedes the study heading. One current-lesson panel gives its Chinese title, source-supplied pinyin when present, and the primary study action. Compact lesson rows follow. Mobile navigation stays within thumb reach; desktop gains a clear left navigation rail.

FORM: Bilingual exhibition labels, grounded candidate 6, seed 408ac87a, chosen by the owner. Signature interaction: vocabulary opens with the Hanzi/pinyin baseline preserved, then leads directly to one-character practice. State changes are brief and reduced-motion aware.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

The chosen preview is `.impeccable/mocks/decision/assigned.html`. This is a code-first build. The initial current lesson is derived from actual local progress or the first mounted lesson; no progress is fabricated.

## Required implementation rules

Owner-approved policy added on 2026-10-14; the component and icon migrations are
pending. Follow [DESIGN.md](../DESIGN.md#required-component-foundation) as the
authoritative implementation contract.

- Use themed shadcn/ui primitives under `components/ui/` for shared controls,
  fields, alerts, overlays, surfaces, status labels, and loading/empty states.
  Consolidate repeated feature-level markup and manually styled action links.
- Use Lucide React for all interface icons, following the mapping in DESIGN.md.
  Replace the current custom paths and preserve accessible control labels.
- Keep the ink, paper and cinnabar palette, flat surfaces, generous Hanzi, printed
  pinyin, touch targets, focus visibility, and reduced motion behavior.
- Compose the product-specific reader, vocabulary rows, writing canvas, and phone
  navigation around shared primitives. Preserve canonical source order/content,
  local records, offline behavior, and explicit review enrollment.
- Complete the current critique in one implementation pass: shared foundations
  and icons, tablet overflow, phone writing layout, metadata reduction, navigation
  location feedback, color/contrast corrections, and smaller consistency issues.
  Establish tokens, buttons, fields and alerts first; overlays/surfaces and
  feature layouts follow. Component adoption alone is not acceptance.
