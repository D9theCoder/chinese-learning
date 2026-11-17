# Card Surface Inventory (Stage A10)

Scope: every card-like surface container across `app/` and `components/`, excluding `components/express/world/**` (handled separately under Express world design per `docs/kanban/ongoing/express-revamp-04-world-design.md` §6a).

Each surface is classified as **navigates/acts** (the card itself is a link/button or acts as the primary row tap target) or **static** (passive paper panel, stage frame, sheet, popover, or grouped setting container holding child controls).

## Reference screens (implemented in Stage A10)

| Screen / Component | File | Selector / Primitive | Classification | Notes |
| --- | --- | --- | --- | --- |
| Home hero (`Your study space`) | `components/home/StudyHome.tsx` | `NightPanel.study-hero` | **static** | Indigo cover panel with interactive `InkLayers` calligraphy hover/tap flourish and CTA `Button`s inside; card itself does not navigate. |
| Home `Explore lessons` rows (3) | `components/home/StudyHome.tsx`, `components/lessons/LessonCatalog.tsx`, `components/lessons/LessonRow.tsx` | `LessonEntry` (`ListCard` / `[data-slot="list-card"]`) + `LessonRow` | **navigates/acts** | `LessonRow` (`<Link>`) navigates to `/lessons/{n}`; trailing `SoundButton` speaks the title. Receives Lessons accent, raised 3px edge, press-down, and paper corner grid. |
| Home hub tiles (`Review`, `Quiz`, `Flagged material`) | `components/home/StudyHome.tsx`, `components/ui/hub-tile.tsx` | `HubTile` (`.hub-tile`) | **navigates/acts** | Entire tile is a `<Link>` with `InkLayers` flood/carve interaction. Receives per-area accent (`review`, `quiz`, `saved`), raised 3px edge, press-down, and subtle paper corner grid. |
| Home backup reminder banner | `components/settings/BackupStatus.tsx` | `section.rounded-(--radius).border.bg-surface` | **static** | Notice card holding Export link button and "Remind me in a week" button; remains flat. |
| Lessons catalog hero | `components/lessons/LessonsHero.tsx` | `NightPanel` | **static** | Indigo cover panel holding started/studied counts and Continue/Start CTA; stays flat cover. |
| Lessons catalog rows (L1–L15) | `components/lessons/LessonCatalog.tsx`, `components/lessons/LessonRow.tsx` | `LessonEntry` (`ListCard` / `[data-slot="list-card"]`) + `LessonRow` | **navigates/acts** | `LessonRow` navigates to `/lessons/{n}`; trailing `SoundButton` plays title. Receives Lessons grid-green accent, 1px `control-border`, 3px edge, press-down, and paper corner grid. |
| Lessons `Language points` appendix row | `app/lessons/page.tsx`, `components/lessons/LessonRow.tsx` | `LessonEntry` (`ListCard` / `[data-slot="list-card"]`) + `LessonRow` | **navigates/acts** | Navigates to `/appendices/{id}`; shares `ListCard` / `LessonEntry` treatment. |
| Quiz resume banner | `components/quiz/QuizSetup.tsx` | `section.quiz-resume` (`bg-card rounded-(--radius)`) | **static** | Shown when an unfinished quiz exists; holds Continue and Discard buttons. Stays flat. |
| Quiz mode cards (7 modes) | `components/quiz/QuizSetup.tsx`, `components/quiz/quiz.css` | `.quiz-modes .quiz-mode[data-slot="button"]` | **navigates/acts** | `<Button aria-pressed>` selects game mode and updates loadout. Receives 1px `control-border`, 3px edge, press-down, Quiz indigo accent, and paper corner detail (`aria-pressed="true"` keeps night cover fill with darker `--night-deep` 3px edge). |
| Quiz `Recent runs` score tickets | `components/quiz/QuizSetup.tsx`, `components/quiz/quiz.css` | `.quiz-shelf .quiz-ticket[data-slot="button"]` | **navigates/acts** | `<Button>` loads that run's game and options into the loadout. Receives 1px `control-border`, 3px edge, press-down, Quiz indigo accent, and paper corner detail. |
| Quiz loadout panel | `components/quiz/QuizSetup.tsx`, `components/quiz/quiz.css` | `NightPanel.quiz-loadout` | **static** | Indigo cover panel holding chapter chips, segmented rows, help `Bubble`, and Start button. |

## Shared UI primitives (`components/ui/`)

| Component | File | Selector / Slot | Classification | Notes |
| --- | --- | --- | --- | --- |
| `Card` | `components/ui/card.tsx`, `app/styles/base.css` | `[data-slot="card"]` | **static** | Base paper sheet primitive (`var(--surface)`, `--radius`). No pressable edge on the wrapper itself. |
| `ListCard` | `components/ui/list-card.tsx`, `app/styles/ui.css` | `[data-slot="list-card"]` | **navigates/acts** | Navigable row-card container supporting `area` accent token and raised 3px pressable treatment when its primary row link is pressed. |
| `HubTile` | `components/ui/hub-tile.tsx`, `app/styles/ui.css` | `.hub-tile` | **navigates/acts** | Navigable `<Link>` door tile (default paper or `featured` night cover) supporting `area` accent token, raised 3px pressable edge, and press-down. |
| `NightPanel` | `components/ui/night-panel.tsx`, `app/styles/ui.css` | `[data-slot="night-panel"]` / `.night-panel` | **static** | Indigo copybook cover with 6px inset frame (acts as **navigates/acts** only when rendered via `HubTile featured` with `as={Link}`). |

## Out-of-scope screens (inventoried only; no rollout in Stage A10)

| Area / Screen | File | Selector / Primitive | Classification | Notes |
| --- | --- | --- | --- | --- |
| Mobile hubs (`/learn`, `/practice`) | `components/layout/StudyHub.tsx` | `Card` (container) / `HubRow` (`<Link>` rows) | `Card`: **static** · `HubRow`: **navigates/acts** | Rows inside flat `Card` currently use `active:[transform:scale(0.98)]`. |
| Lesson reader sections | `components/source/LessonSectionShell.tsx` | `section.lesson-section[data-layout="full"]` (`bg-card rounded-(--radius)`) | **static** | Reading sections in full-page layout (`paged` is transparent). |
| Lesson reader minimap (desktop & mobile) | `components/lessons/lessons.css`, `components/lessons/LessonMinimap.tsx` | `.lesson-map`, popover content / `.lesson-map-link` tiles | Container: **static** · `.lesson-map-link`: **navigates/acts** | Sticky section index panel and section jump tiles. |
| Phonetics display tiles & practice cards | `components/lessons/lessons.css` | `.phonetics-content .source-list > li`, `.contrast-word`, `.exercise-card` | **static** | Flat `1px solid var(--control-border)` display tiles (`Initials`/`Finals` inside use pressable `ChoiceTile`). |
| Vocabulary section & sheet | `components/source/WordListCard.tsx`, `components/source/VocabularyList.tsx` | `WordListCard` (`Card`), `[data-slot="sheet-content"]` | **static** | `vocab-row` buttons inside `WordListCard` act to open detail sheet. |
| Scored textbook exercises | `components/exercises/ScoredExercise.tsx` | `Card` (missed recap & prompt frame) | **static** | Holds inputs and pressable `ChoiceTile`s. |
| Appendix detail page | `app/appendices/[appendixId]/page.tsx` | `Card` | **static** | Canonical appendix text container. |
| Quiz play stage & cards | `components/quiz/quiz-classes.ts` | `.quiz-stage`, `.quiz-question-card`, `.quiz-feedback-card`, `.quiz-results-card`, `.quiz-answer-tray` | **static** | Night stage and `--quiz-paper` question/feedback/result cards (child `.quiz-choice` / `.quiz-rate` / flashcards flip button act). |
| Search & Vocabulary dock | `components/vocabulary/vocabulary.css` | `.vocabulary-dock` | **static** | Sticky word detail card on desktop `/vocabulary`. |
| Search grammar & sentence result cards | `components/vocabulary/vocabulary.css` | `.search-result` | **navigates/acts** | Paper card whose `.search-result-main` `<Link>` navigates to the textbook occurrence (paired with optional `SoundButton`). |
| Study progress character chips | `components/progress/StudyProgress.tsx` | `data-[state=neutral]:bg-card` (`Button`) | **navigates/acts** | Toggleable mastery chips. |
| Review hero, card panel & deck sheet | `components/review/ReviewHero.tsx`, `ReviewCardPanel.tsx`, `review.css` | `NightPanel`, `Card.review-card`, `.deck-sheet` | **static** | Flashcard container and housekeeping sheet. |
| Writing goal, stroke canvas & picker | `components/writing/PracticeGoal.tsx`, `StrokePractice.tsx`, `CharacterPicker.tsx` | `NightPanel` (**static**), canvas container (**navigates/acts**), picker popover (**static**) | Mixed | Writing canvas uses `--radius-cell` (`0px`) and `writing-border`; `PracticeGoal` and picker popover are static. |
| Settings groups & PWA install card | `components/ui/setting-row.tsx`, `app/styles/ui.css`, `components/offline/InstallApp.tsx` | `.setting-group`, `Card` (`InstallApp`) | **static** | Grouped preference rows and install notice. |
| Express Learn legacy hub, menus & cards | `components/express/ExpressPage.tsx`, `express-shared.tsx`, `GrammarDetail.tsx`, `StepEngine.tsx`, `FlaggedMaterial.tsx`, `CollectionPractice.tsx`, `express.css` | `HubTile`, `ExpressMenu` + `MenuRow`, `Card`, `.fun-fact-note` | `HubTile`, `MenuRow`, `.fun-fact-toggle`: **navigates/acts** · `Card` panels: **static** | Legacy Express runner & cards (Stage C replaces hub/runner; world directory excluded here). |
| Overlays, alerts & Tutor | `components/ui/alert.tsx`, `base.css`, `components/ui/bubble.tsx`, `components/tutor/TutorPanel.tsx`, `TutorComposer.tsx`, `layout.css` | `[data-slot="popover-content"]`, `[data-slot="select-content"]`, `[data-slot="dialog-content"]`, `.bubble-content`, `Alert`, `.tutor-panel`, `.tutor-field`, `.bottom-nav` | **static** | Floating surfaces (`border: 1px solid var(--border)`), modal dialogs, alert wells, tutor drawer, and bottom nav shell. |
