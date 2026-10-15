---
target: whole codebase desktop and mobile cumbersome design
total_score: 26
max_score: 40
na_heuristics:
p0_count: 0
p1_count: 1
target_identity: "file:/home/kevin/coding/chinese-learning/components/layout/AppShell.tsx"
target_fingerprint: "sha256:8222690406b7a1ca1720aabca1cf8efc52edafbdac0a72bc044527205b7b9c8b"
target_path: /home/kevin/coding/chinese-learning/components/layout/AppShell.tsx
timestamp: 2026-10-15T01-29-52Z
slug: components-layout-appshell-tsx
---
Method: dual-agent (A: /root/design_assessment · B: /root/evidence_assessment)

# Desktop and mobile learning-flow critique

Reviewed the application at commit d1af97d. The design is coherent, but several study journeys require too much setup, scrolling, or reconstruction of context. The biggest opportunity is to make learning material appear sooner and preserve the learner's place when moving between reading and writing.

## Design specificity and overall impression

The Hanzi/pinyin hierarchy, restrained teal/mint palette, source-aware detail sheets, and handwriting tools feel tailored to Chinese textbook study. The weakness is the surrounding flow: hub → list → another list → controls and notices → material. Preserve the established identity and canonical content; simplify the route to the actual task.

## Design health: 26/40 — Acceptable

Scores are heuristic judgments, not a compliance certification. All ten heuristics apply.

| Heuristic | Score /4 | Main evidence |
|---|---:|---|
| Visibility of system status | 3 | Clear saved states and due counts; little upcoming-review context |
| Match with the real world | 3 | Useful bilingual hierarchy; source-schema labels still leak into reading |
| User control and freedom | 2 | Search state disappears after a writing detour |
| Consistency and standards | 3 | Shared controls are coherent; return behavior differs between flows |
| Error prevention | 3 | Explicit enrollment and restore confirmation; no replacement preview |
| Recognition rather than recall | 2 | Learners must reconstruct their previous search |
| Flexibility and efficiency | 2 | Useful map/picker, but long indexes and repeated navigation gates |
| Aesthetic and minimalist design | 2 | Setup and repeated status information crowd learning content |
| Error recovery | 3 | Clear invalid-restore feedback and retry guidance in inspected states |
| Help and documentation | 3 | Contextual guidance exists, but is often repeated before content |
| **Total** | **26/40** | **Good foundations; meaningful journey friction remains** |

## What's working

- Hanzi, printed pinyin, and English remain distinguishable and readable. No document-level horizontal overflow was measured in B's 36 verified route/viewport combinations.
- The compact section map and character picker are useful task tools. Preserve the requested right desktop map and circular mobile entry point.
- Review enrollment, studied marks, flags, and restore cancellation leave control with the learner. The inspected invalid-backup state retained data and explained the failure.

## Priority issues

### 1. P1 — Returning from handwriting destroys the search context

Confirmed at 1440px and 390px: search for 你 → open its detail sheet → open character practice → browser Back. The search input and results are empty, and the selected word is lost. A short practice detour makes the learner repeat their work.

`components/vocabulary/SearchPage.tsx:40` stores query, scopes, results, and revision only in component state. `components/writing/WritingPage.tsx:169` supplies no contextual return action.

Fix: persist query/scopes in the URL, restore results and scroll position, and carry a safe contextual return destination into writing. Returning should reopen the same word or result list. Suggested command: `$impeccable harden`.

Evidence: `/tmp/chinese-critique-A/desktop-search-results.png`, `desktop-search-return.png`, and corresponding mobile captures.

### 2. P2 — The first phone screen often contains no actual learning item

At 390×844, Chapter 15's first word starts at document y=972px; at 320px wide, y=1074px. Essential Sentences' first sentence card starts at y=877px and y=1000px respectively. The phone navigation starts around y=775px at the 390px viewport. Even desktop Chapter 15 places its first word near y=795px.

Headings, chapter selection, search, pronunciation guidance, flags, legends, and attribution all precede the material. Headless Chromium had no Mandarin voice, so these measurements include the unavailable-pronunciation state; they do not establish what every device displays.

Fix: compact the chapter identity; disclose secondary search/filter tools; retain brief visible provenance and pronunciation availability while moving expanded explanations/recheck instructions into disclosure. Make at least the first useful word or sentence visible before the phone navigation. Suggested commands: `$impeccable distill`, `$impeccable layout`.

Source: `components/express/ExpressPage.tsx:194`, `components/express/Pronunciation.tsx:23`, `components/lessons/LessonReader.tsx:435`. Evidence: `/tmp/chinese-critique-A/mobile-chapter15.png`, `mobile-topic-entries.png`, `measurements.json`.

### 3. P2 — Desktop task navigation disappears on long pages

At 1440px, scrolling Lesson 15 to 2200px leaves an empty left rail. The reading preferences and right section map remain available, but Home, Lessons, Express, Writing, and Review have scrolled away. Desktop task switching requires a return to the top; phones retain their bottom navigation.

Fix: keep the desktop rail or a compact task switcher available, with bounded scrolling for short windows. Preserve the right section minimap. Suggested command: `$impeccable adapt`.

Source: `app/globals.css:1907`, `components/layout/AppShell.tsx:66`. Evidence: `/tmp/chinese-critique-A/desktop-lesson15-scrolled.png`.

### 4. P2 — Later chapters and familiar collections take too much scanning

The phone Word list index is 3424px tall. Chapter 15 requires scanning fourteen earlier entries; the convenient Chapter selector is available only after opening a chapter. Home always repeats Lessons 1–3 in Explore, independently of the current lesson. The HSK journey also passes through a level picker despite only one published level.

Fix: add a chapter jump/search to the index, offer current/recent destinations before the canonical ordered list, and provide a direct HSK 1 shortcut while keeping the requested future-level view. Suggested command: `$impeccable shape`.

Source: `components/express/ExpressPage.tsx:104`, `components/express/ExpressPage.tsx:118`, `components/home/StudyHome.tsx:62`. Evidence: `/tmp/chinese-critique-A/mobile-words.png`, `mobile-topics.png`, `surfaces.json`.

## Other friction

- **P2:** Repeated “Writing not finished” badges give every unread word a second visual row. Retain writing status, but make neutral status quieter in vocabulary-reading views. `components/vocabulary/VocabularyList.tsx:150`.
- **P2:** Review uses the same “No vocabulary cards are due” and enrollment guidance when no cards were enrolled and when enrolled cards simply are not due. Distinguish these states and show what comes next. `components/review/ReviewPage.tsx:151`.
- **P2:** Grammar detail places Mark studied before the explanation. Place completion after reading or in a quiet footer. `components/express/ExpressPage.tsx:274`.
- **P2:** Learning-facing rendering still exposes labels such as “Title zh” and raw canonical IDs. Use readable source locations and task labels; keep raw metadata available in Source details and Original source. `components/lessons/SourceContent.tsx`, `components/vocabulary/VocabularyList.tsx:227`.
- **P3:** “Show source meanings” also hides app-authored English aids. Rename it to describe what it controls while retaining provenance labels. `components/settings/SettingsPage.tsx:94`.
- **P3:** Both source-search All tabs measure about 35×44px on phones, narrower than the project's 44px target. This is a local sizing inconsistency, not an established WCAG failure. `components/vocabulary/SearchPage.tsx:135`, `app/globals.css:1050`.
- **P3:** Restore warns about replacement but offers no record-count or matching-ID preview. A concise preview would make the existing confirmation more informative. `components/settings/SettingsPage.tsx:147`.

## Cognitive load, emotional journey, and personas

Four of eight checks fail on the affected collection/return journeys: single focus, hierarchy, working-memory support, and progressive disclosure. Chunking, grouping, sequential actions, and basic choice grouping work. The three-branch Express hub and four review ratings are reasonable; a fifteen-item chapter index is a scanning problem, not proof of fifteen simultaneous decisions.

Arrival feels calm. Exploration becomes administrative before reaching material. Handwriting is the strongest task moment; returning to an empty search is the sharpest frustration. The review ending also lacks a reassuring next step for learners with scheduled cards.

- **Returning learner:** loses search context, repeatedly scans earlier chapters, and loses desktop task switching during long reading.
- **First-time Express learner:** opens Essential Sentences and initially sees tools and notices instead of a sentence.
- **Learner with limited viewport space:** repeated neutral statuses and expanded setup consume scarce room; the measured delay worsens at 320px. No screen-reader or magnification certification is implied.

Questions worth keeping central: Can opening a collection show one useful thing immediately? Can a study session remember its return route as reliably as its completion? What should Home offer a learner already studying Chapter 15?

## Detector evidence and review scope

The static scan of app/ and components/ reported zero primary findings and 17 advisories: 16 font-size advisories and one radius advisory, all in app/globals.css. Examples at lines 131 and 567 are documented exceptions, so the advisories must not be counted as seventeen usability defects. Raw results and rule locations: `/tmp/chinese-critique-B/detector.json` and `detector-summary.json`.

Browser detector injection succeeded on five representative pages, each reporting no anti-patterns. This does not contradict the journey findings: the detector does not judge task continuity, page setup cost, or route efficiency. Only headless inspection was available; there is no live user-visible Human overlay.

Coverage includes Home, Lessons, Lessons 1/15 with Learning/Original source/optional practice/map; Express chapter index/word lists/grammar lists and detail/HSK collections and sentences; source search/results/detail; writing and picker; empty and enrolled/revealed Review; Settings and invalid restore; appendix, offline, and missing-page states. Desktop1440, phone390, and targeted320/820 checks were used. No unexpected app exceptions were observed in the verified B pass. Physical devices, Safari, actual speech, full handwriting quizzes, valid backup merges, and exhaustive assistive-technology acceptance were not tested.

No interface, corpus, or design-system changes were made. This report is a critique, not an implementation.
