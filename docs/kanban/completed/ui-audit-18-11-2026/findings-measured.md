# Measured findings (orchestrator), production build @ 127.0.0.1:3112, Chromium

Evidence: scratchpad/sweep.json (13 routes x {390,1280} x {light,dark}), states.log, shots/, pairs/, tokens.py.

## M1 [P1] Dark theme: the 3px pressable bottom edge vanishes (flat tactile language)
- base.css dark tokens: control-edge #0a0908 vs surface #1d1c19 = 1.17:1 (vs ground #141311 1.07:1); accent-edge 1.36; danger-edge 1.23; success-edge 1.29; area-lessons-edge 1.04 (vs light 5.96 / 3.05 / 3.29 / 3.37 / 7.24).
- Rendered: 299 buttons + 38 ListCards (home, lessons) carry a 3px edge of rgb(10,9,8) on rgb(29,28,25) in dark (1.17:1); the same elements in light are 5.96:1.
- Visual: dark chips, chapter tiles, sound tiles, ListCards read as outlined boxes with a blurry black underline, not raised. Contradicts DESIGN.md 262/272/609/610 ("tactile V2 ... 3px darker bottom edge").
- Evidence: pairs/m-_lessons.png, pairs/s-d-review-deck.png, pairs/s-m-vocab-sheet.png, pairs/s-m-reader-view.png.
- Fix direction: in dark the edge must go lighter than the face (or use a lit top edge), not darker; derive per-surface tokens.

## M2 [P1] Dark theme: selected state inverts and loses emphasis in segmented controls / quiz chips
- Light: selected thumb = white (surface) on muted track = highest emphasis. Dark: thumb = #1d1c19 on track #26241f (1.09:1), darker than its unselected siblings.
- Quiz chips (.quiz-chip[aria-pressed=true], quiz.css:138): light rgb(255,255,255) on night panel; dark rgb(29,28,25) (near black) on #1e2538 night panel, so "1" and "Medium" read as pressed-in holes. Same for Settings segmented (Paged/Light/Dark), reader View popover, Deck dialog tabs.
- Evidence: pairs/m-_quiz.png, pairs/s-m-reader-view.png, pairs/d-_settings.png.
- DESIGN.md 1041-1047: selected label is primary at weight 650; the thumb carries a 2px edge. In dark the thumb and its edge are indistinguishable from the track, so selection rests on label colour alone.

## M3 [P2] Quiz mode tile art loses its paper in dark
- Flash-cards illustration: white fanned cards (light) become near-black on near-black (pairs/m-_quiz.png). Illustrations are palette literals per DESIGN.md but the resting art must read on both grounds.

## M4 [P2] Mobile bottom sheet top corners are 0px
- Measured: [data-slot=sheet-content] borderTopLeftRadius 0px at 390px (mobile vocab sheet). DESIGN.md 596/599: surfaces (sheets, dialogs) take 16px. Desktop dialog is rounded (pairs/s-d-review-deck.png). Verify: bottom sheet may intentionally square its top edge; if so the spec is silent.

## M5 [P2] Floating Ge-chan fun-fact note covers page content on first mobile viewport (home)
- At 390x844 the note covers the "Explore lessons" heading and "View all" link (pairs/m-home screenshot). DESIGN.md 763 says it docks to the bottom edge so it never crosses what is being read. It is transient (about 24s) but it lands on the first paint.

## M6 [P3] Warm vs cool temperature split in dark
- Ground #141311 / surface #1d1c19 are warm olive-black; header, night panels, nav backing (#1e2538 / #1f2a44 / green) are cool indigo. Panels read as cold islands on a warm ground (pairs/d-home.png). Documented as "retinted for night study" but the Deck dialog and sheets look brownish next to the indigo header.

## M7 [P3] Mobile search tab strip clips with no scroll cue
- /vocabulary?q=你 at 390px: tabs "All / Vocabulary / Gramm|" clip at the filter button; no fade or affordance (pairs/m-_vocabulary_q_.png).

## Confirmed clean (measured)
- No horizontal overflow on any of 13 routes x 2 sizes x 2 themes.
- data-theme matches the stored preference on all pages (no flash/mismatch).
- Overlay tokens: sheet overlay rgba(20,28,46,.44) light / rgba(10,12,20,.70) dark, so bg-black/50 in dialog.tsx:42 / sheet.tsx:38 is overridden in CSS (verify by agent report); dark sheets carry the documented inset 1px highlight rgba(255,255,255,.04).
- Role radii: buttons 12px, ListCards 16px, cards 16px, night panels 16px, tabs/badges 8px; no stray radii in sampled roles. Only 999px buttons are the theme switch (documented exception).
- Undersized targets: only segmented controls (30-40px inside a 44px hit area, documented), Switch track 42x24 (row is 44px), header search input 37px at desktop (compact, documented 40px; measured 37 - verify).

## Documentation self-contradictions (DOC findings)
- D1: DESIGN.md 751 "Cards never take the pressable bottom edge ... ListCard ... no border" vs 262/582/610/1234 (clickable cards carry control-border + 3px control-edge). Shipped code follows 610.
- D2: 588 "area-coded top rule / icon cell" vs 329/610 "never a top accent rule".
- D3: 309 "Word rows take no hover tint" vs 751 "a card that is a link shows vocabulary-hover tint".
- D4: 1040/1041-1047 (segmented uses a sliding surface thumb) vs 1036-1038 (selection = filled primary indicator) is reconciled by "round two" but the 1036 bullet still reads as live.
- D5: Dark-theme spec (293, 1111) lists token hexes but says nothing about how the 3px edge stays visible, so M1 is a spec gap, not only a code defect.

## Non-spec component UX observations (orchestrator, from rendered pairs)
- N1 [P2] Review empty state says the same thing three times at 390px (hero "Nothing to review yet... add a chapter from Deck", helper "Review fills itself from quiz misses...", empty state "No review cards yet. Review fills itself as you study..."). pairs/m-_review.png. Three explanations before one action; the only action ("Deck") is a secondary button in the hero.
- N2 [P2] A permanent "Device pronunciation · Unavailable / Voice setup" row sits at the top of Home, Lessons and Review whenever no voice exists. It cannot be dismissed, repeats on every screen and pushes primary content down on the first phone viewport. pairs/m-_lessons.png, m-_review.png.
- N3 [P3] Desktop header "L1 · 你好" Today strip item shows a bare lesson code with a book icon and no label, so a first-time learner cannot tell it resumes the lesson (pairs/d-_settings.png).
- N4 [P3] Vocabulary search results mix two card languages on one screen: flat white list sheet for words, outlined raised cards for grammar (pairs/m-_vocabulary_q_.png). Documented, but the two look unrelated to a learner.
- N5 [P3] Home floating note and bottom nav compete for the same 100px: note, nav and mascot overlap content (pairs/m-home).
Process note: repo working tree shows an unexplained `.gitignore` edit (adds skills-lock.json); not made by this audit.
