---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: ["app/lessons/page.tsx","app/writing/page.tsx","app/study/page.tsx","app/downloads/page.tsx"]
---

# Learning application

Visitor mode: Operate. Personal phone study; English controls and canonical Chinese content.

## Direction contract

THESIS: Reading and practicing remain one connected task. A source-backed current lesson leads; a gamified metric grid does not organize the app.

OWN-WORLD: Deep teal shell, cool white reading surfaces, mint selection, bilingual sans typography, 14px primary panels, precise Hanzi/pinyin alignment. Standard buttons and bottom navigation carry every task.

STORY: Start or resume an actual lesson, read its source-ordered sections, reveal vocabulary, practice one character, and save work locally. Availability and partial content have explicit text labels.

FIRST VIEWPORT: A compact teal product header precedes the study heading. One current-lesson panel gives its Chinese title, source-supplied pinyin when present, and the primary study action. Compact lesson rows follow. Mobile navigation stays within thumb reach; desktop gains a clear left navigation rail.

FORM: Bilingual exhibition labels, grounded candidate 6, seed 408ac87a, chosen by the owner. Signature interaction: vocabulary opens with the Hanzi/pinyin baseline preserved, then leads directly to one-character practice. State changes are brief and reduced-motion aware.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

The chosen preview is `.impeccable/mocks/decision/assigned.html`. This is a code-first build. The initial current lesson is derived from actual local progress or the first mounted lesson; no progress is fabricated.

## Required implementation rules

Owner-approved policy added on 2026-10-14; the component and icon migrations are
pending. Follow [DESIGN.md](../../DESIGN.md#required-component-foundation) as the
authoritative implementation contract.

- Use themed shadcn/ui primitives under `components/ui/` for shared controls,
  fields, alerts, overlays, surfaces, status labels, and loading/empty states.
  Consolidate repeated feature-level markup and manually styled action links.
- Use Lucide React for all interface icons, following the mapping in DESIGN.md.
  Replace the current custom paths and preserve accessible control labels.
- Keep the deep teal/mint palette, flat white surfaces, generous Hanzi, printed
  pinyin, touch targets, focus visibility, and reduced motion behavior.
- Compose the product-specific reader, vocabulary rows, writing canvas, and phone
  navigation around shared primitives. Preserve canonical source order/content,
  local records, offline behavior, and explicit review enrollment.
- Complete the current critique in one implementation pass: shared foundations
  and icons, tablet overflow, phone writing layout, metadata reduction, navigation
  location feedback, color/contrast corrections, and smaller consistency issues.
  Establish tokens, buttons, fields and alerts first; overlays/surfaces and
  feature layouts follow. Component adoption alone is not acceptance.

## Remediation contract — 2026-10-15

Desktop global navigation stays in a viewport-bounded sticky rail. Home explores
the next available lessons relative to the saved current lesson, filling from
nearby preceding lessons at the end. Review distinguishes enrollment from
scheduled availability and storage failure. Writing carries a validated
contextual return to the search, lesson section/view, or Express route; its
server snapshot and first client render match before reading browser context.
Search restores submitted filters, selected entry, row focus and list position
from its URL and optional numeric scroll memory. Restore previews effective
additions/replacements before confirmation and invalidates superseded reads.
